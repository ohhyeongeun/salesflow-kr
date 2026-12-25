"""DB가 필요 없는 테스트."""

from datetime import date

import pandas as pd
import pytest

from salesflow import SalesflowError, sample
from salesflow.analysis import analyze, reconcile
from salesflow.cli import main
from salesflow.data import read_csv_dir, validate, write_csv_dir


def raw(**changes):
    """손으로 검산할 수 있는 작은 데이터."""
    tables = {
        "customers": pd.DataFrame(
            {
                "customer_id": [1, 2, 3],
                "name": ["가", "나", "다"],
                "city": ["서울", "부산", "서울"],
                "joined_at": ["2024-01-01"] * 3,
            }
        ),
        "products": pd.DataFrame(
            {
                "product_id": [1, 2],
                "product_name": ["책", "차"],
                "category": ["도서", "식품"],
                "price": [100, 50],
            }
        ),
        "orders": pd.DataFrame(
            {
                "order_id": [1, 2, 3],
                "customer_id": [1, 1, 2],
                "order_date": ["2025-01-01", "2025-03-31", "2025-03-31"],
            }
        ),
        "order_items": pd.DataFrame(
            {
                "order_item_id": [1, 2, 3, 4],
                "order_id": [1, 1, 2, 3],
                "product_id": [1, 2, 1, 2],
                "quantity": [2, 1, 1, 3],
            }
        ),
    }
    for path, values in changes.items():
        table, column = path.split("__")
        tables[table][column] = values
    return tables


def test_totals_by_hand():
    a = analyze(validate(raw()))
    assert a.kpis == {
        "revenue": 500, "orders": 3, "avg_order_value": 500 / 3, "buyers": 2, "inactive": 1,
    }
    assert a.customers[["name", "orders", "revenue"]].values.tolist() == [
        ["가", 2, 350], ["나", 1, 150],
    ]
    assert a.categories[["category", "quantity", "revenue"]].values.tolist() == [
        ["도서", 3, 300], ["식품", 4, 200],
    ]


def test_month_without_orders_is_zero():
    a = analyze(validate(raw()))
    assert a.monthly["revenue"].tolist() == [250, 0, 250]
    assert a.monthly["complete"].all()
    assert len(a.category_by_month) == 3


def test_partial_month_is_not_compared():
    a = analyze(validate(raw()), date(2025, 1, 1), date(2025, 3, 31))
    assert a.monthly["complete"].tolist() == [True, True, True]
    a = analyze(validate(raw()), date(2025, 1, 1), date(2025, 4, 10))
    assert a.monthly["complete"].tolist() == [True, True, True, False]
    assert not any("2025-04" in line for line in a.insights)


def test_weekday_uses_calendar_days():
    a = analyze(validate(raw()), date(2025, 3, 24), date(2025, 4, 6))  # 월요일 2번
    assert a.weekdays["days"].tolist() == [2] * 7
    assert a.weekdays["avg_daily_revenue"].tolist() == [125, 0, 0, 0, 0, 0, 0]


def test_period_is_inclusive_and_validated():
    tables = validate(raw())
    assert analyze(tables, date(2025, 3, 31), date(2025, 3, 31)).kpis["orders"] == 2
    with pytest.raises(SalesflowError, match="분석할 주문"):
        analyze(tables, date(2030, 1, 1))
    with pytest.raises(SalesflowError, match="시작일"):
        analyze(tables, date(2025, 2, 1), date(2025, 1, 1))


@pytest.mark.parametrize(
    ("change", "message"),
    [
        ({"orders__order_id": [1, 1, 3]}, "중복"),
        ({"orders__customer_id": [1, 1, 99]}, "customers에 없는"),
        ({"order_items__quantity": [0, 1, 1, 1]}, "0 이하"),
        ({"order_items__quantity": ["1.5", 1, 1, 1]}, "형식"),
        ({"products__price": [-1, 5]}, "음수"),
        ({"products__price": ["inf", 5]}, "형식"),
        ({"orders__order_date": ["어제", "2025-01-01", "2025-01-01"]}, "order_date"),
        ({"customers__name": ["", "나", "다"]}, "customers.name"),
    ],
)
def test_bad_data_is_rejected(change, message):
    with pytest.raises(SalesflowError, match=message):
        validate(raw(**change))


def test_zero_price_does_not_crash(tmp_path):
    a = analyze(validate(raw(products__price=[0, 0])))
    assert a.kpis["revenue"] == 0
    from salesflow.report import write_report

    write_report(a, tmp_path, source="테스트")


def test_reconcile_detects_difference():
    a = analyze(validate(raw()))
    reconcile(a, a.customers, a.categories)
    wrong = a.customers.assign(revenue=a.customers["revenue"] + 1)
    with pytest.raises(SalesflowError, match="고객별"):
        reconcile(a, wrong, a.categories)


def test_sample_is_reproducible():
    first, second = sample.generate(), sample.generate()
    pd.testing.assert_frame_equal(first.order_items, second.order_items)
    assert analyze(first).kpis["inactive"] >= sample.NEVER_ORDERED


def test_csv_round_trip_and_cp949(tmp_path):
    tables = validate(raw())
    write_csv_dir(tables, tmp_path)
    path = tmp_path / "customers.csv"
    path.write_text(path.read_text("utf-8-sig"), encoding="cp949")
    loaded = read_csv_dir(tmp_path)
    assert loaded.customers["name"].tolist() == ["가", "나", "다"]
    assert analyze(loaded).kpis == analyze(tables).kpis


def test_demo_writes_files_without_missing_glyphs(tmp_path, recwarn):
    assert main(["demo", "-o", str(tmp_path)]) == 0
    assert (tmp_path / "report.pdf").read_bytes().startswith(b"%PDF")
    assert len(list(tmp_path.glob("*.png"))) == 2
    assert len(list(tmp_path.glob("*.csv"))) == 5
    assert not [w for w in recwarn if "Glyph" in str(w.message)]


def test_errors_are_readable(tmp_path, capsys):
    assert main(["report", "--csv", str(tmp_path)]) == 1
    assert "CSV 파일이 없습니다" in capsys.readouterr().err


def test_sample_csv_does_not_overwrite(tmp_path):
    assert main(["sample-csv", str(tmp_path)]) == 0
    assert main(["sample-csv", str(tmp_path)]) == 1


@pytest.mark.parametrize(
    ("value", "text"),
    [(0, "0"), (9999, "9,999"), (25000, "2.5만"), (200000, "20만"), (10_320_000, "1,032만"),
     (125_000_000, "1.25억"), (10_000_000_000, "100억")],
)
def test_short_amounts(value, text):
    from salesflow.report import won

    assert won(value) == text
