"""실제 PostgreSQL 테스트. 기존 데이터를 지우므로 테스트 전용 DB에서만 실행하세요.

SALESFLOW_TEST_DATABASE_URL이 있을 때만 실행됩니다.
"""

import os
from datetime import date

import pytest

from salesflow import SalesflowError, db, sample
from salesflow.analysis import analyze, reconcile
from salesflow.cli import main

URL = os.environ.get("SALESFLOW_TEST_DATABASE_URL")
pytestmark = pytest.mark.skipif(not URL, reason="SALESFLOW_TEST_DATABASE_URL 없음")


@pytest.fixture(autouse=True)
def seeded(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", URL)
    with db.transaction() as cursor:
        cursor.execute("DROP SCHEMA IF EXISTS salesflow CASCADE")
        db.init_schema(cursor)
        db.load(cursor, sample.generate())


@pytest.mark.parametrize("period", [(None, None), (date(2025, 3, 5), date(2025, 6, 20))])
def test_sql_and_pandas_agree(period):
    with db.transaction(readonly=True) as cursor:
        a = analyze(db.extract(cursor), *period)
        customers, categories, monthly, above, inactive = (
            db.run_query(cursor, name, *period)
            for name in (
                "customer-revenue", "category-revenue", "monthly-revenue",
                "above-average-customers", "inactive-customers",
            )
        )
    reconcile(a, customers, categories)
    assert [float(v) for v in monthly["revenue"]] == a.monthly["revenue"].tolist()
    mean = a.customers["revenue"].mean()
    expected = a.customers.loc[a.customers["revenue"] > mean, "customer_id"].tolist()
    assert above["customer_id"].tolist() == expected
    assert len(inactive) == a.kpis["inactive"]


def test_load_refuses_to_overwrite():
    assert main(["db", "seed"]) == 1
    assert main(["db", "seed", "--replace"]) == 0


def test_crud_and_sequence(capsys):
    assert main(["customer", "add", "x'); DROP TABLE salesflow.orders; --", "제주"]) == 0
    with db.transaction() as cursor:
        found = db.select_customers(cursor, "제주")
        assert found["customer_id"].tolist() == [sample.CUSTOMERS + 1]
        assert db.counts(cursor)["orders"] == sample.ORDERS
        db.update_city(cursor, sample.CUSTOMERS + 1, "세종")
        db.delete_customer(cursor, sample.CUSTOMERS + 1)
    assert main(["customer", "delete", "1"]) == 1
    assert "주문 기록" in capsys.readouterr().err
    assert main(["customer", "set-city", "9999", "서울"]) == 1


def test_error_rolls_back():
    with pytest.raises(SalesflowError), db.transaction() as cursor:
        db.insert_customer(cursor, "임시", "서울")
        cursor.execute("INSERT INTO salesflow.order_items VALUES (DEFAULT, 1, 1, 0)")
    with db.transaction(readonly=True) as cursor:
        assert db.counts(cursor)["customers"] == sample.CUSTOMERS


def test_cli_report_and_missing_schema(tmp_path, capsys):
    assert main(["report", "-o", str(tmp_path)]) == 0
    assert "일치" in capsys.readouterr().out
    assert main(["query", "monthly-revenue", "--from", "2025-12-01"]) == 0
    with db.transaction() as cursor:
        cursor.execute("DROP SCHEMA salesflow CASCADE")
    assert main(["db", "status"]) == 1
    assert "db init" in capsys.readouterr().err


def test_connection_failure_is_readable(monkeypatch, capsys):
    monkeypatch.setenv("DATABASE_URL", "postgresql://nobody@127.0.0.1:1/none")
    assert main(["db", "status"]) == 1
    assert "연결할 수 없습니다" in capsys.readouterr().err
