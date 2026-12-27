"""Zero-JS CSP-hardened Korean Executive Sales HTML Dashboard for salesflow-kr."""

from __future__ import annotations

from collections.abc import Mapping
from html import escape
from pathlib import Path

_CSS = (
    ":root{--bg:#f4f7fb;--sf:#fff;--soft:#eef3fa;--ink:#111827;--mute:#5b6b88;"
    "--line:#d8e1ef;--acc:#2563eb;--acc2:#06b6d4}"
    "@media(prefers-color-scheme:dark){:root{--bg:#0b1020;--sf:#121a2e;--soft:#192440;"
    "--ink:#e8eefc;--mute:#94a3c4;--line:#253456;--acc:#4f8cff;--acc2:#22d3ee}}"
    "*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);"
    "font:14px/1.55 system-ui,'Noto Sans KR',sans-serif}"
    "main{max-width:1080px;margin:0 auto;padding:28px 20px 64px}"
    ".hero,.card{background:var(--sf);border:1px solid var(--line);"
    "border-radius:14px;padding:18px 22px;margin-bottom:16px}"
    "h1{margin:0;font-size:22px}h2{margin:0 0 12px;font-size:16px}"
    ".kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));"
    "gap:10px;margin-top:14px}"
    ".kpi{background:var(--soft);border:1px solid var(--line);"
    "border-radius:10px;padding:10px 14px}"
    ".kpi span{display:block;font-size:12px;color:var(--mute)}"
    ".kpi b{font-size:20px;font-variant-numeric:tabular-nums}"
    ".grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}"
    "@media(max-width:860px){.grid{grid-template-columns:1fr}}"
    "table{width:100%;border-collapse:collapse;font-size:13.5px}"
    "th,td{padding:8px 10px;border-bottom:1px solid var(--line);text-align:left}"
    "th{color:var(--mute);font-size:12px}"
    ".mono{font-family:ui-monospace,Consolas,monospace;font-size:12.5px}"
    ".num{text-align:right}"
    ".bar{display:inline-block;height:10px;border-radius:999px;"
    "background:linear-gradient(90deg,var(--acc),var(--acc2))}"
    ".bar.b2{background:linear-gradient(90deg,#10b981,#06b6d4)}"
)


def render_sales_dashboard(
    monthly: Mapping[str, float],
    by_category: Mapping[str, float],
    by_region: Mapping[str, float],
    title: str = "SalesFlow KR — 매출 분석 인터랙티브 리포트",
) -> str:
    total_rev = sum(monthly.values()) or sum(by_category.values())
    max_m = max(monthly.values(), default=1.0) or 1.0
    max_c = max(by_category.values(), default=1.0) or 1.0

    month_rows = "".join(
        f"<tr><td class='mono'>{escape(m)}</td>"
        f"<td><span class='bar' style='width:{v / max_m * 180:.0f}px'></span></td>"
        f"<td class='mono num'>{v:,.0f}원</td></tr>"
        for m, v in sorted(monthly.items())
    )
    cat_rows = "".join(
        f"<tr><td><b>{escape(c)}</b></td>"
        f"<td><span class='bar b2' style='width:{v / max_c * 160:.0f}px'></span></td>"
        f"<td class='mono num'>{v:,.0f}원 "
        f"({(v / total_rev * 100) if total_rev else 0:.1f}%)</td></tr>"
        for c, v in sorted(by_category.items(), key=lambda kv: -kv[1])
    )
    reg_rows = "".join(
        f"<tr><td>{escape(r)}</td><td class='mono num'>{v:,.0f}원</td>"
        f"<td class='mono num'>{(v / total_rev * 100) if total_rev else 0:.1f}%</td></tr>"
        for r, v in sorted(by_region.items(), key=lambda kv: -kv[1])
    )

    csp = "default-src 'none'; style-src 'unsafe-inline'"
    return (
        "<!doctype html><html lang='ko'><head><meta charset='utf-8'>"
        "<meta name='viewport' content='width=device-width,initial-scale=1'>"
        f"<meta http-equiv='Content-Security-Policy' content=\"{csp}\">"
        f"<title>{escape(title)}</title><style>{_CSS}</style></head><body><main>"
        f"<header class='hero'><h1>{escape(title)}</h1>"
        "<div class='kpis'>"
        f"<div class='kpi'><span>총 매출액</span><b>{total_rev:,.0f}원</b></div>"
        f"<div class='kpi'><span>집계 기간</span><b>{len(monthly)}개월</b></div>"
        f"<div class='kpi'><span>카테고리 수</span><b>{len(by_category)}개</b></div>"
        f"<div class='kpi'><span>지역 수</span><b>{len(by_region)}개</b></div>"
        "</div></header>"
        "<section class='card'><h2>월별 매출 추이</h2>"
        "<table><thead><tr><th>월</th><th>추이</th><th class='num'>매출액</th></tr></thead>"
        f"<tbody>{month_rows}</tbody></table></section>"
        "<section class='grid'>"
        "<div class='card'><h2>카테고리별 매출</h2>"
        "<table><thead><tr><th>카테고리</th><th>비중</th>"
        "<th class='num'>매출액</th></tr></thead>"
        f"<tbody>{cat_rows}</tbody></table></div>"
        "<div class='card'><h2>지역별 매출</h2>"
        "<table><thead><tr><th>지역</th><th class='num'>매출액</th>"
        "<th class='num'>비중</th></tr></thead>"
        f"<tbody>{reg_rows}</tbody></table></div>"
        "</section></main></body></html>"
    )


def write_sales_dashboard(
    monthly: Mapping[str, float],
    by_category: Mapping[str, float],
    by_region: Mapping[str, float],
    output: str | Path,
) -> Path:
    path = Path(output)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(render_sales_dashboard(monthly, by_category, by_region), encoding="utf-8")
    return path
