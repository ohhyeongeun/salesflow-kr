//! High-speed zero-dependency Rust streaming CSV sales aggregator for `salesflow-kr`.
//! Computes monthly revenue, category breakdown, and regional totals at native speed.

use std::collections::BTreeMap;
use std::env;
use std::fs::File;
use std::io::{BufRead, BufReader};
use std::time::Instant;

#[derive(Default, Debug)]
pub struct SalesSummary {
    pub rows: usize,
    pub total_revenue: f64,
    pub monthly: BTreeMap<String, f64>,
    pub by_category: BTreeMap<String, f64>,
    pub by_region: BTreeMap<String, f64>,
}

struct CsvLineState {
    field: String,
    in_quotes: bool,
    field_started_quoted: bool,
    after_closing_quote: bool,
}

impl CsvLineState {
    fn new() -> Self {
        Self {
            field: String::new(),
            in_quotes: false,
            field_started_quoted: false,
            after_closing_quote: false,
        }
    }

    fn reset(&mut self) {
        self.field.clear();
        self.in_quotes = false;
        self.field_started_quoted = false;
        self.after_closing_quote = false;
    }
}

fn parse_csv_line_chunk(
    trimmed: &str,
    line_no: usize,
    fields: &mut Vec<String>,
    state: &mut CsvLineState,
) -> Result<(), String> {
    let mut chars = trimmed.chars().peekable();
    while let Some(ch) = chars.next() {
        if state.in_quotes {
            if ch == '"' {
                if chars.peek() == Some(&'"') {
                    chars.next();
                    state.field.push('"');
                } else {
                    state.in_quotes = false;
                    state.after_closing_quote = true;
                }
            } else {
                state.field.push(ch);
            }
        } else if ch == ',' {
            fields.push(std::mem::take(&mut state.field));
            state.field_started_quoted = false;
            state.after_closing_quote = false;
        } else if ch == '"' {
            if state.field_started_quoted || state.after_closing_quote || !state.field.is_empty() {
                return Err(format!("line {}: unexpected quote in CSV field", line_no));
            }
            state.in_quotes = true;
            state.field_started_quoted = true;
        } else if state.after_closing_quote {
            if !ch.is_ascii_whitespace() {
                return Err(format!(
                    "line {}: unexpected character '{}' after closing quote",
                    line_no, ch
                ));
            }
        } else {
            state.field.push(ch);
        }
    }
    Ok(())
}

/// Reads one logical RFC 4180 CSV record into `fields`, handling quoted commas,
/// escaped double quotes (`""`), and embedded newlines (`\n` / `\r\n`).
/// Returns `Ok(false)` at EOF, and skips empty unquoted blank lines.
fn read_csv_record<R: BufRead>(
    reader: &mut R,
    line_buf: &mut String,
    fields: &mut Vec<String>,
    record_line: &mut usize,
) -> Result<bool, String> {
    let mut state = CsvLineState::new();

    loop {
        line_buf.clear();
        let bytes_read = reader
            .read_line(line_buf)
            .map_err(|e| format!("I/O error at line {}: {}", *record_line + 1, e))?;
        if bytes_read == 0 {
            return Ok(false);
        }
        *record_line += 1;
        let line_no = *record_line;
        if strip_line_ending(line_buf).is_empty() {
            continue;
        }

        fields.clear();
        state.reset();
        parse_csv_line_chunk(strip_line_ending(line_buf), line_no, fields, &mut state)?;

        while state.in_quotes {
            if line_buf.ends_with("\r\n") {
                state.field.push_str("\r\n");
            } else if line_buf.ends_with('\n') {
                state.field.push('\n');
            }
            line_buf.clear();
            let more = reader
                .read_line(line_buf)
                .map_err(|e| format!("I/O error at line {}: {}", *record_line + 1, e))?;
            if more == 0 {
                return Err(format!(
                    "line {}: unterminated quoted field in CSV",
                    line_no
                ));
            }
            *record_line += 1;
            let next_line_no = *record_line;
            parse_csv_line_chunk(
                strip_line_ending(line_buf),
                next_line_no,
                fields,
                &mut state,
            )?;
        }

        fields.push(std::mem::take(&mut state.field));
        return Ok(true);
    }
}

fn strip_line_ending(s: &str) -> &str {
    let s = s.strip_suffix('\n').unwrap_or(s);
    s.strip_suffix('\r').unwrap_or(s)
}

fn is_leap_year(year: u32) -> bool {
    (year % 4 == 0 && year % 100 != 0) || year % 400 == 0
}

fn days_in_month(year: u32, month: u32) -> u32 {
    match month {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        2 => {
            if is_leap_year(year) {
                29
            } else {
                28
            }
        }
        _ => 0,
    }
}

/// Validates `YYYY-MM-DD` (strict ASCII digits and calendar date) before slicing `&s[..7]`.
/// Also rejects multibyte UTF-8 strings (e.g., `날짜미정`) cleanly without panicking.
fn parse_year_month(raw: &str, line_no: usize) -> Result<&str, String> {
    let s = raw.trim();
    let b = s.as_bytes();
    let valid_shape = b.len() == 10
        && b[0..4].iter().all(u8::is_ascii_digit)
        && b[4] == b'-'
        && b[5..7].iter().all(u8::is_ascii_digit)
        && b[7] == b'-'
        && b[8..10].iter().all(u8::is_ascii_digit);

    if !valid_shape {
        return Err(format!(
            "line {}: invalid order_date '{}' (expected YYYY-MM-DD)",
            line_no, s
        ));
    }

    let year: u32 = s[0..4]
        .parse()
        .map_err(|_| format!("line {}: invalid year in order_date '{}'", line_no, s))?;
    let month: u32 = s[5..7]
        .parse()
        .map_err(|_| format!("line {}: invalid month in order_date '{}'", line_no, s))?;
    let day: u32 = s[8..10]
        .parse()
        .map_err(|_| format!("line {}: invalid day in order_date '{}'", line_no, s))?;

    let max_day = days_in_month(year, month);
    if max_day == 0 || day < 1 || day > max_day {
        return Err(format!(
            "line {}: invalid calendar date '{}' in order_date",
            line_no, s
        ));
    }

    // Safe: bytes 0..7 are verified ASCII digits and '-'.
    Ok(&s[..7])
}

pub fn aggregate_sales_csv<R: BufRead>(mut reader: R) -> Result<SalesSummary, String> {
    let mut line_buf = String::new();
    let mut fields: Vec<String> = Vec::new();
    let mut line_no = 0usize;

    let has_header = read_csv_record(&mut reader, &mut line_buf, &mut fields, &mut line_no)?;
    if !has_header {
        return Err("empty CSV".to_string());
    }

    if let Some(first) = fields.first_mut() {
        if let Some(stripped) = first.strip_prefix('\u{feff}') {
            *first = stripped.to_string();
        }
    }

    let cols: Vec<&str> = fields.iter().map(|s| s.trim()).collect();
    let idx_amt = cols
        .iter()
        .position(|c| *c == "amount" || *c == "revenue" || *c == "sales")
        .ok_or_else(|| {
            format!(
                "missing required revenue column (expected one of: amount, revenue, sales); found headers: {}",
                cols.join(", ")
            )
        })?;
    let idx_date = cols.iter().position(|c| *c == "order_date" || *c == "date");
    let idx_cat = cols.iter().position(|c| *c == "category");
    let idx_reg = cols.iter().position(|c| *c == "region");

    let mut summary = SalesSummary::default();
    while read_csv_record(&mut reader, &mut line_buf, &mut fields, &mut line_no)? {
        let row_line = line_no;
        let amt_s = fields.get(idx_amt).map(|s| s.trim()).ok_or_else(|| {
            format!(
                "line {}: missing revenue column at index {} (row has {} fields)",
                row_line,
                idx_amt,
                fields.len()
            )
        })?;
        let amt = amt_s
            .parse::<f64>()
            .map_err(|_| format!("line {}: invalid numeric amount '{}'", row_line, amt_s))?;
        if !amt.is_finite() {
            return Err(format!(
                "line {}: non-finite amount '{}' is not allowed",
                row_line, amt_s
            ));
        }

        // Validate date before updating any aggregates so errors never leave partial totals.
        let month_key = if let Some(idx) = idx_date {
            let raw_date = fields.get(idx).map(|s| s.as_str()).ok_or_else(|| {
                format!(
                    "line {}: missing order_date column at index {}",
                    row_line, idx
                )
            })?;
            Some(parse_year_month(raw_date, row_line)?)
        } else {
            None
        };

        let next_total = summary.total_revenue + amt;
        if !next_total.is_finite() {
            return Err(format!(
                "line {}: total revenue overflowed while adding '{}'",
                row_line, amt_s
            ));
        }

        summary.rows += 1;
        summary.total_revenue = next_total;

        if let Some(key) = month_key {
            *summary.monthly.entry(key.to_string()).or_insert(0.0) += amt;
        }
        if let Some(idx) = idx_cat {
            if let Some(cat) = fields.get(idx) {
                *summary.by_category.entry(cat.trim().to_string()).or_insert(0.0) += amt;
            }
        }
        if let Some(idx) = idx_reg {
            if let Some(reg) = fields.get(idx) {
                *summary.by_region.entry(reg.trim().to_string()).or_insert(0.0) += amt;
            }
        }
    }
    Ok(summary)
}

fn main() {
    let args: Vec<String> = env::args().skip(1).collect();
    if args.is_empty() {
        eprintln!("Usage: salesflow-rs <sales.csv>");
        std::process::exit(1);
    }
    let file = match File::open(&args[0]) {
        Ok(f) => f,
        Err(e) => {
            eprintln!("salesflow-rs: failed to open '{}': {}", args[0], e);
            std::process::exit(1);
        }
    };
    let t0 = Instant::now();
    let s = match aggregate_sales_csv(BufReader::with_capacity(64 * 1024, file)) {
        Ok(summary) => summary,
        Err(e) => {
            eprintln!("salesflow-rs: {}", e);
            std::process::exit(1);
        }
    };
    let dt = t0.elapsed().as_secs_f64();
    println!(
        "salesflow-rs: aggregated {} rows in {:.4}s ({:.0} rows/s) | total_revenue={:.0} | months={} categories={} regions={}",
        s.rows,
        dt,
        s.rows as f64 / dt.max(1e-6),
        s.total_revenue,
        s.monthly.len(),
        s.by_category.len(),
        s.by_region.len()
    );
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Cursor;

    #[test]
    fn test_aggregate_sales_csv() {
        let csv = "order_date,category,region,amount\n\
                   2026-01-05,전자,서울,120000\n\
                   2026-01-12,식품,부산,30000\n\
                   2026-02-01,전자,서울,80000\n";
        let s = aggregate_sales_csv(Cursor::new(csv)).unwrap();
        assert_eq!(s.rows, 3);
        assert!((s.total_revenue - 230_000.0).abs() < 1e-6);
        assert!((s.monthly["2026-01"] - 150_000.0).abs() < 1e-6);
        assert!((s.by_category["전자"] - 200_000.0).abs() < 1e-6);
    }

    #[test]
    fn test_quoted_csv_fields_and_escaped_quotes() {
        let csv = "\"order_date\",\"category\",\"region\",\"amount\"\n\
                   2026-01-05,\"전자,가전\",\"서울\",120000\n\
                   2026-01-06,\"패션 \"\"프리미엄\"\"\",\"부산\n해운대\",50000\n";
        let s = aggregate_sales_csv(Cursor::new(csv)).unwrap();
        assert_eq!(s.rows, 2);
        assert!((s.total_revenue - 170_000.0).abs() < 1e-6);
        assert!((s.by_category["전자,가전"] - 120_000.0).abs() < 1e-6);
        assert!((s.by_category["패션 \"프리미엄\""] - 50_000.0).abs() < 1e-6);
        assert!((s.by_region["부산\n해운대"] - 50_000.0).abs() < 1e-6);
    }

    #[test]
    fn test_missing_revenue_column_is_rejected() {
        let csv = "order_date,category,region,quantity\n\
                   2026-01-05,전자,서울,3\n";
        let err = aggregate_sales_csv(Cursor::new(csv)).unwrap_err();
        assert!(err.contains("missing required revenue column"));
    }

    #[test]
    fn test_non_finite_amounts_are_rejected() {
        for bad in ["NaN", "inf", "-inf", "Infinity"] {
            let csv = format!(
                "order_date,category,region,amount\n\
                 2026-01-05,전자,서울,10000\n\
                 2026-01-06,식품,부산,{bad}\n"
            );
            let err = aggregate_sales_csv(Cursor::new(csv)).unwrap_err();
            assert!(
                err.contains("non-finite"),
                "expected non-finite error for {bad}, got: {err}"
            );
        }
    }

    #[test]
    fn test_multibyte_and_invalid_dates_are_rejected_without_panic() {
        for bad_date in ["날짜미정", "2026-13-01", "2026-02-30", "invalid", ""] {
            let csv = format!(
                "order_date,category,region,amount\n\
                 {bad_date},전자,서울,10000\n"
            );
            let err = aggregate_sales_csv(Cursor::new(csv)).unwrap_err();
            assert!(
                err.contains("order_date"),
                "expected order_date error for '{bad_date}', got: {err}"
            );
        }
    }
}
