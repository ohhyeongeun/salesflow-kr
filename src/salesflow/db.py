"""psycopg2 연결, 트랜잭션, CRUD, 적재와 추출."""

from __future__ import annotations

import os
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import date
from importlib.resources import files

import pandas as pd
import psycopg2
from psycopg2 import errors, sql
from psycopg2.extras import execute_values

from . import SalesflowError
from .data import COLUMNS, Tables, validate

SQL_DIR = files("salesflow") / "sql"


@contextmanager
def transaction(*, readonly: bool = False) -> Iterator[psycopg2.extensions.cursor]:
    """성공하면 commit, 오류가 나면 rollback하고 항상 연결을 닫습니다.

    접속 정보는 DATABASE_URL 또는 libpq 표준 변수(PGHOST, PGUSER, ...)에서 읽습니다.
    """
    try:
        connection = psycopg2.connect(
            os.environ.get("DATABASE_URL", ""),
            connect_timeout=10,
            application_name="salesflow",
        )
    except psycopg2.Error as error:
        raise SalesflowError(f"PostgreSQL에 연결할 수 없습니다: {error}".strip()) from error
    except UnicodeDecodeError as error:
        # 한국어 Windows의 서버 메시지는 UTF-8이 아니어서 psycopg2가 해석하지 못합니다.
        raise SalesflowError(
            "PostgreSQL에 연결할 수 없습니다. 주소, 포트, 계정, 비밀번호를 확인하세요."
        ) from error
    try:
        if readonly:
            # 여러 SELECT가 모두 같은 시점의 데이터를 보도록 합니다.
            connection.set_session(isolation_level="REPEATABLE READ", readonly=True)
        with connection.cursor() as cursor:
            yield cursor
        connection.commit()
    except errors.UndefinedTable as error:
        connection.rollback()
        raise SalesflowError("테이블이 없습니다. 먼저 `salesflow db init`을 실행하세요.") from error
    except psycopg2.Error as error:
        connection.rollback()
        raise SalesflowError(f"SQL 실행 실패: {error}".strip()) from error
    except BaseException:
        connection.rollback()
        raise
    finally:
        connection.close()


def init_schema(cursor) -> None:
    cursor.execute((SQL_DIR / "schema.sql").read_text(encoding="utf-8"))


def counts(cursor) -> dict[str, int]:
    result = {}
    for table in COLUMNS:
        cursor.execute(sql.SQL("SELECT COUNT(*) FROM {}").format(_name(table)))
        result[table] = cursor.fetchone()[0]
    return result


def load(cursor, tables: Tables, *, replace: bool = False) -> None:
    """검증된 데이터를 적재합니다. 기존 데이터는 replace일 때만 지웁니다."""
    names = sql.SQL(", ").join(_name(t) for t in COLUMNS)
    cursor.execute(sql.SQL("LOCK TABLE {} IN ACCESS EXCLUSIVE MODE").format(names))
    if replace:
        cursor.execute(sql.SQL("TRUNCATE {}").format(names))
    elif any(counts(cursor).values()):
        raise SalesflowError(
            "이미 데이터가 있어 중단했습니다. 기존 데이터를 모두 지우고 교체하려면 "
            "--replace를 붙이세요."
        )
    for table, columns in COLUMNS.items():
        frame = getattr(tables, table)
        rows = [
            tuple(v.date() if isinstance(v, pd.Timestamp) else v for v in row)
            for row in frame.astype(object).itertuples(index=False, name=None)
        ]
        if not rows:
            continue
        statement = sql.SQL("INSERT INTO {} ({}) VALUES %s").format(
            _name(table), sql.SQL(", ").join(map(sql.Identifier, columns))
        )
        execute_values(cursor, statement, rows, page_size=1000)
        # ID를 직접 넣었으므로 다음 INSERT가 충돌하지 않도록 시퀀스를 맞춥니다.
        cursor.execute(
            sql.SQL("SELECT setval(pg_get_serial_sequence(%s, %s), MAX({})) FROM {}").format(
                sql.Identifier(columns[0]), _name(table)
            ),
            (f"salesflow.{table}", columns[0]),
        )


def extract(cursor) -> Tables:
    raw = {}
    for table, columns in COLUMNS.items():
        cursor.execute(
            sql.SQL("SELECT {} FROM {} ORDER BY 1").format(
                sql.SQL(", ").join(map(sql.Identifier, columns)), _name(table)
            )
        )
        raw[table] = pd.DataFrame(cursor.fetchall(), columns=columns)
    return validate(raw)


def query_names() -> list[str]:
    names = [p.name for p in (SQL_DIR / "queries").iterdir()]
    return sorted(n.removesuffix(".sql") for n in names if n.endswith(".sql"))


def run_query(
    cursor, name: str, start: date | None = None, end: date | None = None
) -> pd.DataFrame:
    """미리 준비된 분석 SQL을 실행합니다. 값은 항상 파라미터 바인딩으로 넘깁니다."""
    if name not in query_names():
        raise SalesflowError(f"알 수 없는 쿼리: {name}")
    text = (SQL_DIR / "queries" / f"{name}.sql").read_text(encoding="utf-8")
    cursor.execute(text, {"start": start, "end": end})
    return pd.DataFrame(cursor.fetchall(), columns=[c.name for c in cursor.description])


def select_customers(cursor, city: str | None = None) -> pd.DataFrame:
    cursor.execute(
        "SELECT customer_id, name, city, joined_at FROM salesflow.customers "
        "WHERE %(city)s::text IS NULL OR city = %(city)s ORDER BY customer_id",
        {"city": city},
    )
    return pd.DataFrame(cursor.fetchall(), columns=COLUMNS["customers"])


def insert_customer(cursor, name: str, city: str) -> int:
    name, city = name.strip(), city.strip()
    if not name or not city:
        raise SalesflowError("이름과 도시는 비워 둘 수 없습니다.")
    cursor.execute(
        "INSERT INTO salesflow.customers (name, city) VALUES (%s, %s) RETURNING customer_id",
        (name, city),
    )
    return cursor.fetchone()[0]


def update_city(cursor, customer_id: int, city: str) -> None:
    if not city.strip():
        raise SalesflowError("도시는 비워 둘 수 없습니다.")
    cursor.execute(
        "UPDATE salesflow.customers SET city = %s WHERE customer_id = %s",
        (city.strip(), customer_id),
    )
    _require_one(cursor, customer_id)


def delete_customer(cursor, customer_id: int) -> None:
    try:
        cursor.execute("DELETE FROM salesflow.customers WHERE customer_id = %s", (customer_id,))
    except errors.ForeignKeyViolation as error:
        raise SalesflowError(
            f"고객 {customer_id}은(는) 주문 기록이 있어 삭제할 수 없습니다."
        ) from error
    _require_one(cursor, customer_id)


def _require_one(cursor, customer_id: int) -> None:
    if cursor.rowcount != 1:
        raise SalesflowError(f"고객을 찾을 수 없습니다: {customer_id}")


def _name(table: str) -> sql.Identifier:
    return sql.Identifier("salesflow", table)
