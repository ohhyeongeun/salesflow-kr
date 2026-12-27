"""HTML executive dashboard rendering tests."""

from salesflow.html_report import render_sales_dashboard, write_sales_dashboard


def test_render_sales_dashboard_escapes_and_sets_csp():
    html = render_sales_dashboard(
        monthly={"2026-01": 150_000.0, "2026-02": 80_000.0},
        by_category={"<script>alert(1)</script>": 230_000.0},
        by_region={"서울": 230_000.0},
        title="테스트 <리포트>",
    )
    assert "Content-Security-Policy" in html
    assert "default-src 'none'; style-src 'unsafe-inline'" in html
    assert "<script>" not in html
    assert "&lt;script&gt;alert(1)&lt;/script&gt;" in html
    assert "테스트 &lt;리포트&gt;" in html
    assert "230,000원" in html


def test_render_sales_dashboard_handles_empty_data():
    html = render_sales_dashboard({}, {}, {})
    assert "0원" in html
    assert "0개월" in html


def test_write_sales_dashboard_creates_file(tmp_path):
    output = tmp_path / "nested" / "dashboard.html"
    result = write_sales_dashboard(
        monthly={"2026-01": 100_000.0},
        by_category={"전자": 100_000.0},
        by_region={"서울": 100_000.0},
        output=output,
    )
    assert result == output
    assert output.read_text(encoding="utf-8").startswith("<!doctype html>")
