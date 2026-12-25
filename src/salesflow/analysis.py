"""pandas 가공과 집계."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date

import pandas as pd

from . import SalesflowError
from .data import Tables

WEEKDAYS = ["월", "화", "수", "목", "금", "토", "일"]


@dataclass(frozen=True)
class Analysis:
    start: date
    end: date
    kpis: dict[str, float]
    customers: pd.DataFrame
    categories: pd.DataFrame
    monthly: pd.DataFrame
    weekdays: pd.DataFrame
    category_by_month: pd.DataFrame
    insights: list[str]


def analyze(tables: Tables, start: date | None = None, end: date | None = None) -> Analysis:
    """기간을 지정하지 않으면 첫 주문일부터 마지막 주문일까지 분석합니다."""
    if start and end and start > end:
        raise SalesflowError("시작일이 종료일보다 늦습니다.")
    orders = tables.orders
    if start:
        orders = orders[orders["order_date"] >= pd.Timestamp(start)]
    if end:
        orders = orders[orders["order_date"] <= pd.Timestamp(end)]

    lines = (
        tables.order_items.merge(orders, on="order_id", validate="many_to_one")
        .merge(tables.products, on="product_id", validate="many_to_one")
        .merge(tables.customers, on="customer_id", validate="many_to_one")
    )
    if lines.empty:
        raise SalesflowError("선택한 기간에 분석할 주문이 없습니다.")
    lines["line_total"] = lines["price"] * lines["quantity"]
    start = start or lines["order_date"].min().date()
    end = end or lines["order_date"].max().date()

    revenue = float(lines["line_total"].sum())
    order_count = int(lines["order_id"].nunique())

    customers = (
        lines.groupby(["customer_id", "name", "city"], as_index=False)
        .agg(orders=("order_id", "nunique"), revenue=("line_total", "sum"))
        .sort_values(["revenue", "customer_id"], ascending=[False, True], ignore_index=True)
    )
    customers["avg_order_value"] = customers["revenue"] / customers["orders"]

    categories = (
        lines.groupby("category", as_index=False)
        .agg(quantity=("quantity", "sum"), revenue=("line_total", "sum"))
        .sort_values(["revenue", "category"], ascending=[False, True], ignore_index=True)
    )
    categories["share"] = categories["revenue"] / revenue if revenue else 0.0

    lines["month"] = lines["order_date"].dt.to_period("M")
    months = pd.period_range(start, end, freq="M", name="month")
    monthly = (
        lines.groupby("month")
        .agg(orders=("order_id", "nunique"), revenue=("line_total", "sum"))
        .reindex(months, fill_value=0)  # 주문이 없는 달도 0으로 표시합니다.
        .reset_index()
    )
    first, last = pd.Timestamp(start), pd.Timestamp(end)
    monthly["complete"] = (monthly["month"].dt.start_time >= first) & (
        monthly["month"].dt.end_time.dt.normalize() <= last
    )

    # 기간 안의 요일 개수가 서로 다를 수 있으므로 합계가 아닌 하루 평균으로 비교합니다.
    calendar = pd.Series(pd.date_range(start, end).day_of_week).value_counts()
    by_weekday = lines.groupby(lines["order_date"].dt.day_of_week)["line_total"].sum()
    weekdays = pd.DataFrame({"weekday": WEEKDAYS})
    weekdays["days"] = calendar.reindex(range(7), fill_value=0)
    totals = by_weekday.reindex(range(7), fill_value=0.0)
    weekdays["avg_daily_revenue"] = (totals / weekdays["days"].where(weekdays["days"] > 0)).fillna(
        0.0
    )

    category_by_month = lines.pivot_table(
        index="month", columns="category", values="line_total", aggfunc="sum", fill_value=0
    ).reindex(months, fill_value=0)

    kpis = {
        "revenue": revenue,
        "orders": order_count,
        "avg_order_value": revenue / order_count,
        "buyers": len(customers),
        "inactive": len(tables.customers) - int(orders["customer_id"].nunique()),
    }
    return Analysis(
        start=start,
        end=end,
        kpis=kpis,
        customers=customers,
        categories=categories,
        monthly=monthly,
        weekdays=weekdays,
        category_by_month=category_by_month,
        insights=_insights(kpis, customers, categories, monthly, weekdays, len(tables.customers)),
    )


def _insights(kpis, customers, categories, monthly, weekdays, customer_total) -> list[str]:
    """계산된 사실만 문장으로 옮깁니다. 원인은 추정하지 않습니다."""
    result = []
    if kpis["revenue"] > 0:
        top = categories.iloc[0]
        result.append(
            f"매출이 가장 큰 카테고리는 '{top['category']}'이며 전체의 {top['share']:.1%}입니다."
        )
        size = max(1, round(len(customers) * 0.2))
        share = customers["revenue"].head(size).sum() / kpis["revenue"]
        result.append(f"매출 상위 고객 {size}명(구매 고객의 약 20%)이 매출의 {share:.1%}를 냅니다.")

    # 일부 날짜만 포함된 달을 비교하면 감소로 오해할 수 있어 온전한 달만 비교합니다.
    complete = monthly[monthly["complete"]]
    if len(complete) >= 2:
        previous, latest = complete.iloc[-2], complete.iloc[-1]
        if previous["revenue"] > 0:
            change = latest["revenue"] / previous["revenue"] - 1
            word = "증가" if change >= 0 else "감소"
            result.append(
                f"{latest['month']} 매출은 전월({previous['month']})보다 {abs(change):.1%} "
                f"{word}했습니다."
            )
    if (weekdays["days"] > 0).all() and weekdays["avg_daily_revenue"].max() > 0:
        best = weekdays.loc[weekdays["avg_daily_revenue"].idxmax()]
        result.append(
            f"하루 평균 매출은 {best['weekday']}요일이 {best['avg_daily_revenue']:,.0f}원으로 "
            "가장 높습니다."
        )
    if kpis["inactive"]:
        result.append(
            f"등록 고객 {customer_total}명 중 {kpis['inactive']}명은 이 기간에 주문이 없습니다."
        )
    return result


def reconcile(
    analysis: Analysis, sql_customers: pd.DataFrame, sql_categories: pd.DataFrame
) -> None:
    """SQL 1차 집계와 pandas 집계가 같은지 확인합니다."""
    for label, key, ours, theirs in (
        ("고객별", "customer_id", analysis.customers, sql_customers),
        ("카테고리별", "category", analysis.categories, sql_categories),
    ):
        left = ours.set_index(key)["revenue"].astype(float)
        right = theirs.set_index(key)["revenue"].astype(float)
        difference = left.sub(right, fill_value=0).abs()
        if set(left.index) != set(right.index) or (difference > 0.01).any():
            raise SalesflowError(f"{label} 매출이 SQL 집계와 pandas 집계에서 서로 다릅니다.")
