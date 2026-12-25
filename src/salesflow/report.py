"""Matplotlib 차트, PDF 리포트, CSV 결과 파일."""

from __future__ import annotations

import warnings
from pathlib import Path

import matplotlib
from matplotlib import font_manager
from matplotlib.backends.backend_agg import FigureCanvasAgg
from matplotlib.backends.backend_pdf import PdfPages
from matplotlib.figure import Figure
from matplotlib.ticker import FuncFormatter, MaxNLocator

from .analysis import Analysis

BLUE, INK, MUTED, GRID = "#257de0", "#191919", "#666666", "#e6e6e6"
A4 = (8.27, 11.69)
KOREAN_FONTS = [
    "Malgun Gothic",
    "Apple SD Gothic Neo",
    "AppleGothic",
    "NanumGothic",
    "NanumBarunGothic",
    "Noto Sans CJK KR",
    "Noto Sans KR",
]


def _style() -> dict:
    installed = {font.name for font in font_manager.fontManager.ttflist}
    font = next((name for name in KOREAN_FONTS if name in installed), None)
    if font is None:
        warnings.warn(
            "한글 글꼴을 찾지 못해 글자가 깨질 수 있습니다. 나눔고딕 등을 설치하세요.",
            stacklevel=3,
        )
    return {
        "font.family": font or "sans-serif",
        "font.size": 9,
        "axes.unicode_minus": False,
        "text.parse_math": False,  # 상품명 등에 있는 $를 수식으로 해석하지 않습니다.
        "text.color": INK,
        "axes.labelcolor": MUTED,
        "xtick.color": MUTED,
        "ytick.color": MUTED,
        "pdf.fonttype": 42,
    }


def _trim(number: str) -> str:
    return number.rstrip("0").rstrip(".")


def won(value: float) -> str:
    """축과 막대 라벨용 짧은 금액 표기."""
    if abs(value) >= 1e8:
        return _trim(f"{value / 1e8:,.2f}") + "억"
    if abs(value) >= 1e6:
        return f"{value / 1e4:,.0f}만"
    if abs(value) >= 1e4:
        return _trim(f"{value / 1e4:,.2f}") + "만"
    return f"{value:,.0f}"


def _shorten(text: str, limit: int = 14) -> str:
    return text if len(text) <= limit else text[: limit - 1] + "…"


def _prepare(ax, title: str, grid: str) -> None:
    ax.set_title(title, loc="left", fontsize=11, fontweight="bold", pad=12)
    ax.spines[:].set_visible(False)
    ax.spines["bottom" if grid == "y" else "left"].set(visible=True, color=GRID)
    ax.grid(axis=grid, color=GRID, linewidth=0.7)
    ax.set_axisbelow(True)
    ax.tick_params(length=0)
    axis = ax.yaxis if grid == "y" else ax.xaxis
    axis.set_major_formatter(FuncFormatter(lambda value, _: won(value)))
    axis.set_major_locator(MaxNLocator(5))


def draw_monthly(ax, a: Analysis) -> None:
    m = a.monthly
    _prepare(ax, "월별 매출 추이 (원)", "y")
    x = range(len(m))
    ax.plot(x, m["revenue"], color=BLUE, linewidth=2, solid_capstyle="round")
    ax.plot(x, m["revenue"], "o", color=BLUE, markersize=7, markeredgecolor="white")
    step = max(1, -(-len(m) // 12))
    ticks = list(x)[::step]
    labels = [
        f"{m['month'][i].strftime('%y.%m')}{'' if m['complete'][i] else '*'}" for i in ticks
    ]
    ax.set_xticks(ticks, labels)
    peak = int(m["revenue"].idxmax())
    ax.annotate(
        won(m["revenue"][peak]), (peak, m["revenue"][peak]), (0, 8),
        textcoords="offset points", ha="center",
    )
    ax.set_ylim(0, max(m["revenue"].max() * 1.15, 1))
    ax.margins(x=0.04)
    if not m["complete"].all():
        ax.set_xlabel("* 분석 기간이 그 달의 일부 날짜만 포함", fontsize=8, loc="left")


def _horizontal(ax, labels, values, title: str) -> None:
    _prepare(ax, title, "x")
    y = range(len(values))
    ax.barh(y, values, color=BLUE, height=0.55)
    ax.set_yticks(y, [_shorten(str(label)) for label in labels])
    ax.set_ylim(max(len(values), 5) - 0.5, -0.5)
    ax.tick_params(axis="y", colors=INK)
    for position, value in enumerate(values):
        ax.annotate(
            won(value), (value, position), (4, 0), textcoords="offset points", va="center"
        )
    ax.set_xlim(0, max(max(values) * 1.12, 1))


def draw_categories(ax, a: Analysis, top: int) -> None:
    c = a.categories.head(top)
    labels = [f"{_shorten(n)} ({s:.0%})" for n, s in zip(c["category"], c["share"], strict=True)]
    suffix = f" 상위 {top}개" if len(a.categories) > top else ""
    _horizontal(ax, labels, list(c["revenue"]), f"카테고리별 매출{suffix} (원, 비중)")
    ax.set_yticks(range(len(labels)), labels)


def draw_customers(ax, a: Analysis, top: int) -> None:
    c = a.customers.head(top)
    _horizontal(ax, list(c["name"]), list(c["revenue"]), f"매출 상위 고객 {len(c)}명 (원)")


def draw_weekdays(ax, a: Analysis) -> None:
    w = a.weekdays
    _prepare(ax, "요일별 하루 평균 매출 (원)", "y")
    ax.bar(w["weekday"], w["avg_daily_revenue"], color=BLUE, width=0.45)
    peak = int(w["avg_daily_revenue"].idxmax())
    value = w["avg_daily_revenue"][peak]
    ax.annotate(won(value), (peak, value), (0, 4), textcoords="offset points", ha="center")
    ax.set_ylim(0, max(value * 1.15, 1))


def _summary_page(a: Analysis, source: str) -> Figure:
    fig = Figure(figsize=A4)
    fig.text(0.08, 0.93, "매출 분석 리포트", fontsize=22, fontweight="bold")
    fig.text(0.08, 0.905, f"분석 기간 {a.start} ~ {a.end}  |  데이터: {source}", color=MUTED)
    k = a.kpis
    tiles = [
        ("총매출", f"{k['revenue']:,.0f}원"),
        ("주문 수", f"{k['orders']:,}건"),
        ("평균 주문 금액", f"{k['avg_order_value']:,.0f}원"),
        ("구매 고객", f"{k['buyers']:,}명"),
    ]
    for i, (label, value) in enumerate(tiles):
        x, y = 0.08 + 0.44 * (i % 2), 0.845 - 0.075 * (i // 2)
        fig.text(x, y, label, color=MUTED)
        fig.text(x, y - 0.027, value, fontsize=17, fontweight="bold")
    fig.text(0.08, 0.665, "핵심 결과", fontsize=13, fontweight="bold")
    for i, line in enumerate(a.insights):
        fig.text(0.08, 0.635 - 0.027 * i, f"•  {line}", fontsize=9.5)
    draw_monthly(fig.add_axes((0.12, 0.17, 0.80, 0.27)), a)
    notes = [
        "매출 = 현재 상품 가격 × 수량. 과거 가격 변동, 할인, 환불은 반영되지 않습니다.",
        "주문 수에는 상품이 1개 이상 담긴 주문만 포함됩니다.",
    ]
    for i, note in enumerate(notes):
        fig.text(0.08, 0.075 - 0.018 * i, note, fontsize=8, color=MUTED)
    return fig


def _detail_page(a: Analysis, top: int) -> Figure:
    fig = Figure(figsize=A4)
    draw_categories(fig.add_axes((0.24, 0.72, 0.68, 0.20)), a, top)
    draw_customers(fig.add_axes((0.24, 0.36, 0.68, 0.27)), a, top)
    draw_weekdays(fig.add_axes((0.12, 0.08, 0.80, 0.19)), a)
    return fig


def write_report(a: Analysis, output: Path, *, source: str, top: int = 10) -> list[Path]:
    """report.pdf, 페이지별 PNG, 집계 CSV를 output 폴더에 저장합니다."""
    output.mkdir(parents=True, exist_ok=True)
    written = [output / "report.pdf"]
    with matplotlib.rc_context(_style()):
        pages = [_summary_page(a, source), _detail_page(a, top)]
        with PdfPages(written[0], metadata={"Title": "매출 분석 리포트"}) as pdf:
            for page in pages:
                pdf.savefig(page)
        for number, page in enumerate(pages, 1):
            path = output / f"page-{number}.png"
            FigureCanvasAgg(page)
            page.savefig(path, dpi=130)
            written.append(path)

    tables = {
        "customers": a.customers,
        "categories": a.categories,
        "monthly": a.monthly,
        "weekdays": a.weekdays,
        "category-by-month": a.category_by_month.reset_index(),
    }
    for name, frame in tables.items():
        path = output / f"{name}.csv"
        frame.to_csv(path, index=False, encoding="utf-8-sig", float_format="%.4f")
        written.append(path)
    return written
