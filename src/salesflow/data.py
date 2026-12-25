"""네 테이블의 구조 정의, 검증, CSV 입출력."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import pandas as pd

from . import SalesflowError

# FK가 가리키는 테이블이 먼저 오도록 정렬되어 있습니다(INSERT 순서).
COLUMNS: dict[str, list[str]] = {
    "customers": ["customer_id", "name", "city", "joined_at"],
    "products": ["product_id", "product_name", "category", "price"],
    "orders": ["order_id", "customer_id", "order_date"],
    "order_items": ["order_item_id", "order_id", "product_id", "quantity"],
}
INTEGERS = {"customer_id", "product_id", "order_id", "order_item_id", "quantity"}
DATES = {"joined_at", "order_date"}
FOREIGN_KEYS = [
    ("orders", "customer_id", "customers"),
    ("order_items", "order_id", "orders"),
    ("order_items", "product_id", "products"),
]


@dataclass(frozen=True)
class Tables:
    customers: pd.DataFrame
    products: pd.DataFrame
    orders: pd.DataFrame
    order_items: pd.DataFrame


def _convert(series: pd.Series, column: str) -> pd.Series:
    """변환할 수 없는 값은 결측치로 바꿉니다. 결측치는 validate가 보고합니다."""
    if column in DATES:
        return pd.to_datetime(series, errors="coerce", format="ISO8601").dt.normalize()
    if column in INTEGERS or column == "price":
        numbers = pd.to_numeric(series, errors="coerce").astype("float64")
        numbers = numbers.where(numbers.abs() != float("inf"))
        if column in INTEGERS:
            return numbers.where(numbers % 1 == 0).astype("Int64")
        return numbers
    text = series.astype("string").str.strip()
    return text.mask(text == "")


def validate(raw: dict[str, pd.DataFrame]) -> Tables:
    """타입을 맞추고 PK/FK/CHECK 조건을 검사합니다. 문제는 한 번에 모아서 알립니다."""
    problems: list[str] = []
    clean: dict[str, pd.DataFrame] = {}
    for table, columns in COLUMNS.items():
        frame = raw[table]
        missing = [c for c in columns if c not in frame.columns]
        if missing:
            problems.append(f"{table}: 컬럼 없음 - {', '.join(missing)}")
            continue
        frame = pd.DataFrame({c: _convert(frame[c], c) for c in columns}).reset_index(drop=True)
        for column in columns:
            bad = frame.index[frame[column].isna()]
            if len(bad):
                problems.append(
                    f"{table}.{column}: 비었거나 형식이 잘못된 값 {len(bad)}건 "
                    f"(첫 데이터 행: {bad[0] + 1})"
                )
        key = columns[0]
        duplicated = frame[key].dropna()
        duplicated = duplicated[duplicated.duplicated()]
        if len(duplicated):
            problems.append(f"{table}.{key}: 중복된 값 (예: {duplicated.iloc[0]})")
        clean[table] = frame

    if len(clean) == len(COLUMNS):
        for table, column, parent in FOREIGN_KEYS:
            values = clean[table][column].dropna()
            orphans = values[~values.isin(clean[parent][column])]
            if len(orphans):
                problems.append(
                    f"{table}.{column}: {parent}에 없는 값 {len(orphans)}건 "
                    f"(예: {orphans.iloc[0]})"
                )
        if (clean["products"]["price"] < 0).any():
            problems.append("products.price: 음수 가격이 있습니다")
        if (clean["order_items"]["quantity"] <= 0).fillna(False).any():
            problems.append("order_items.quantity: 0 이하인 수량이 있습니다")

    if problems:
        raise SalesflowError("데이터 검증 실패\n  - " + "\n  - ".join(problems))
    for frame in clean.values():
        for column in INTEGERS & set(frame.columns):
            frame[column] = frame[column].astype("int64")
    return Tables(**clean)


def read_csv_dir(directory: Path) -> Tables:
    raw = {}
    for table in COLUMNS:
        path = directory / f"{table}.csv"
        if not path.is_file():
            raise SalesflowError(f"CSV 파일이 없습니다: {path}")
        for encoding in ("utf-8-sig", "cp949"):  # 한국어 Excel은 cp949로 저장하기도 합니다.
            try:
                raw[table] = pd.read_csv(
                    path, dtype=str, encoding=encoding, keep_default_na=False
                )
                break
            except UnicodeDecodeError:
                continue
            except (pd.errors.ParserError, pd.errors.EmptyDataError) as error:
                raise SalesflowError(f"CSV를 읽을 수 없습니다: {path} ({error})") from error
        else:
            raise SalesflowError(f"UTF-8 또는 CP949 인코딩이 아닙니다: {path}")
    return validate(raw)


def write_csv_dir(tables: Tables, directory: Path) -> None:
    directory.mkdir(parents=True, exist_ok=True)
    for table in COLUMNS:
        getattr(tables, table).to_csv(
            directory / f"{table}.csv", index=False, encoding="utf-8-sig", date_format="%Y-%m-%d"
        )
