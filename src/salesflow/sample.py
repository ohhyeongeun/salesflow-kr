"""가상의 샘플 데이터. 실제 인물이나 매장과 관계가 없습니다."""

from __future__ import annotations

import random
from datetime import date, timedelta

import pandas as pd

from .data import COLUMNS, Tables, validate

PRODUCTS = [
    ("무선 마우스", "전자기기", 29000),
    ("기계식 키보드", "전자기기", 89000),
    ("블루투스 스피커", "전자기기", 65000),
    ("원두 1kg", "식품", 24000),
    ("견과 세트", "식품", 32000),
    ("유기농 차", "식품", 18000),
    ("러닝화", "패션", 98000),
    ("후드 티셔츠", "패션", 45000),
    ("캔버스 가방", "패션", 38000),
    ("수납 상자", "생활용품", 15000),
    ("욕실 수건 세트", "생활용품", 27000),
    ("LED 스탠드", "생활용품", 42000),
    ("데이터 분석 입문서", "도서", 28000),
    ("SQL 연습 문제집", "도서", 22000),
]
CITIES = ["서울", "부산", "대전", "대구", "광주", "인천"]
MONTH_WEIGHT = [8, 7, 9, 9, 11, 9, 8, 8, 10, 11, 14, 15]
CUSTOMERS = 40
NEVER_ORDERED = 5
ORDERS = 600


def generate(seed: int = 42) -> Tables:
    """2025년 1년치 데이터를 만듭니다. seed가 같으면 결과도 같습니다."""
    rng = random.Random(seed)
    customers = [
        (i, f"고객-{i:03d}", rng.choice(CITIES), date(2024, 1, 1) + timedelta(rng.randrange(360)))
        for i in range(1, CUSTOMERS + 1)
    ]
    products = [(i, *product) for i, product in enumerate(PRODUCTS, 1)]

    days = [date(2025, 1, 1) + timedelta(n) for n in range(365)]
    day_weights = [MONTH_WEIGHT[d.month - 1] * (1.5 if d.weekday() >= 5 else 1) for d in days]
    buyers = range(1, CUSTOMERS - NEVER_ORDERED + 1)
    buyer_weights = [1 / (rank**0.6) for rank in buyers]
    order_days = sorted(rng.choices(days, day_weights, k=ORDERS))
    orders = [
        (i, rng.choices(buyers, buyer_weights)[0], day) for i, day in enumerate(order_days, 1)
    ]
    items = []
    for order_id, _, _ in orders:
        for product in rng.sample(products, rng.choice([1, 1, 2, 3])):
            items.append((len(items) + 1, order_id, product[0], rng.choice([1, 1, 1, 2, 3])))

    rows = {"customers": customers, "products": products, "orders": orders, "order_items": items}
    return validate({t: pd.DataFrame(rows[t], columns=COLUMNS[t]) for t in COLUMNS})
