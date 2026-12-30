import csv
import io
import json
import os

from playwright.sync_api import sync_playwright

fixture = (
    "invoice_id,buyer_id,issued,due,amount_krw,paid\n"
    "000123,사업체-한글,2025-01-01,2025-01-05,1000,2025-01-12\n"
    "000124,사업체-한글,2025-01-01,2025-01-05,2000,\n"
)


def getdl(page, selector):
    with page.expect_download() as d:
        page.locator(selector).click()
    dl = d.value
    return dl.suggested_filename, dl.path().read_bytes()


with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=os.getenv("CHROMIUM_EXECUTABLE"),
        args=["--no-sandbox", "--disable-gpu", "--no-zygote"],
    )
    for w, h in [(1440, 1000), (390, 844), (320, 740)]:
        page = browser.new_page(viewport={"width": w, "height": h}, accept_downloads=True)
        errors = []
        requests = []
        page.on("pageerror", lambda e, errors=errors: errors.append(str(e)))
        page.on("request", lambda r, requests=requests: requests.append(r.url))
        page.goto("http://127.0.0.1:8765/apps/invoice-risk-desk/")
        page.locator("#asof").fill("2025-01-10")
        page.locator("#file").set_input_files(
            {"name": "fixture-private.csv", "mimeType": "text/csv", "buffer": fixture.encode()}
        )
        page.locator("#results").wait_for(state="visible")
        assert "3,000원" in page.locator("#kpis").inner_text()
        assert "2025-01-10" in page.locator("#applied").inner_text()
        name, raw = getdl(page, "#export-all")
        assert name == "invoice-aging-user_csv-2025-01-10-all.csv" and raw.startswith(
            b"\xef\xbb\xbf"
        )
        rows = list(csv.DictReader(io.StringIO(raw.decode("utf-8-sig"))))
        assert {r["invoice_id"] for r in rows} == {"000123", "000124"} and {
            r["buyer_id"] for r in rows
        } == {"사업체-한글"}
        page.locator("#asof").fill("2025-01-20")
        page.locator("#fp").fill("20000")
        assert page.locator("#stale").is_visible()
        assert all(
            page.locator(i).is_disabled() for i in ["#export", "#export-all", "#export-audit"]
        )
        page.locator("#buyer-filter").fill("한글")
        assert page.locator("#export").is_disabled()
        page.locator("#run").click()
        assert (
            "2,000원" in page.locator("#kpis").inner_text()
            and "50.0%" in page.locator("#applied").inner_text()
        )
        name, raw = getdl(page, "#export-audit")
        audit = json.loads(raw)
        assert (
            audit["source_kind"] == "user_csv"
            and audit["as_of"] == "2025-01-20"
            and audit["threshold"] == 0.5
            and audit["filtered_rows"] == 1
            and audit["unpaid_amount_krw"] == 2000
            and "fixture-private" not in raw.decode()
        )
        name, raw = getdl(page, "#export")
        assert (
            name == "invoice-aging-user_csv-2025-01-20-filtered.csv"
            and b"000124" in raw
            and b"000123" not in raw
        )
        page.locator("#queue-mode").select_option("late6")
        assert "1건" in page.locator("#row-caption").inner_text()
        page.locator("#queue-mode").select_option("signal")
        assert "필터 0건" in page.locator("#row-caption").inner_text()
        page.locator("#demo").click()
        assert "가상 예제" in page.locator("#applied").inner_text()
        name, raw = getdl(page, "#export-audit")
        assert json.loads(raw)["source_kind"] == "synthetic_demo" and "synthetic_demo" in name
        page.locator("#file").set_input_files(
            {"name": "invalid.csv", "mimeType": "text/csv", "buffer": b"invalid"}
        )
        page.locator("#error").wait_for(state="visible")
        assert page.locator("#results").is_hidden() and page.locator("#export-audit").is_disabled()
        page.locator("#clear").click()
        assert page.locator("#error").inner_text() == ""
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert not errors, errors
        assert all(r.startswith("http://127.0.0.1:8765/") for r in requests), requests
        print(w, "PASS", "requests", len(requests))
        page.close()
    browser.close()
