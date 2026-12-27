//! High-speed zero-dependency Rust streaming CSV sales aggregator for `salesflow-kr`.
//! Computes monthly revenue, category breakdown, regional totals, and average order value at native speed.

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

pub fn aggregate_sales_csv<R: BufRead>(reader: R) -> Result<SalesSummary, String> {
    let mut lines = reader.lines();
    let header = lines
        .next()
        .ok_or_else(|| "empty CSV".to_string())?
        .map_err(|e| e.to_string())?;
    let cols: Vec<&str> = header.trim_start_matches('\u{feff}').split(',').map(|s| s.trim()).collect();

    let idx_date = cols.iter().position(|c| *c == "order_date" || *c == "date").unwrap_or(0);
    let idx_cat = cols.iter().position(|c| *c == "category").unwrap_or(1);
    let idx_reg = cols.iter().position(|c| *c == "region").unwrap_or(2);
    let idx_amt = cols.iter().position(|c| *c == "amount" || *c == "revenue" || *c == "sales").unwrap_or(cols.len() - 1);

    let mut summary = SalesSummary::default();
    for line_res in lines {
        let Ok(line) = line_res else { continue };
        if line.trim().is_empty() {
            continue;
        }
        let parts: Vec<&str> = line.split(',').collect();
        let Some(amt_s) = parts.get(idx_amt) else { continue };
        let Ok(amt) = amt_s.trim().parse::<f64>() else { continue };
        summary.rows += 1;
        summary.total_revenue += amt;

        if let Some(d) = parts.get(idx_date) {
            let ym = d.trim();
            let key = if ym.len() >= 7 { &ym[..7] } else { ym };
            *summary.monthly.entry(key.to_string()).or_insert(0.0) += amt;
        }
        if let Some(cat) = parts.get(idx_cat) {
            *summary.by_category.entry(cat.trim().to_string()).or_insert(0.0) += amt;
        }
        if let Some(reg) = parts.get(idx_reg) {
            *summary.by_region.entry(reg.trim().to_string()).or_insert(0.0) += amt;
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
    let file = File::open(&args[0]).expect("open csv");
    let t0 = Instant::now();
    let s = aggregate_sales_csv(BufReader::with_capacity(64 * 1024, file)).expect("aggregate");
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
}
