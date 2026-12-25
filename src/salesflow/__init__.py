"""PostgreSQL → pandas → Matplotlib 매출 분석 파이프라인."""

__version__ = "0.1.0"


class SalesflowError(Exception):
    """사용자에게 그대로 보여 줄 수 있는 오류."""
