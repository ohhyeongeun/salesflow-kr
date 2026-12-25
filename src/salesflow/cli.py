"""명령줄 인터페이스."""

from __future__ import annotations

import argparse
import sys
from datetime import date
from pathlib import Path

from . import SalesflowError, __version__, data, db, sample
from .analysis import analyze, reconcile


def _positive(text: str) -> int:
    value = int(text)
    if not 1 <= value <= 15:
        raise argparse.ArgumentTypeError("1~15 사이의 정수여야 합니다")
    return value


def _parser() -> argparse.ArgumentParser:
    period = argparse.ArgumentParser(add_help=False)
    period.add_argument("--from", dest="start", type=date.fromisoformat, metavar="YYYY-MM-DD")
    period.add_argument("--to", dest="end", type=date.fromisoformat, metavar="YYYY-MM-DD")
    output = argparse.ArgumentParser(add_help=False, parents=[period])
    output.add_argument("-o", "--output", type=Path, default=Path("salesflow-report"))
    output.add_argument("--top", type=_positive, default=10, help="차트에 표시할 상위 항목 수")

    parser = argparse.ArgumentParser(
        prog="salesflow", description="PostgreSQL → pandas → Matplotlib 매출 분석 리포트"
    )
    parser.add_argument("--version", action="version", version=__version__)
    commands = parser.add_subparsers(dest="command", required=True)

    commands.add_parser("demo", parents=[output], help="DB 없이 샘플 데이터로 리포트 생성")
    report = commands.add_parser("report", parents=[output], help="DB 또는 CSV로 리포트 생성")
    report.add_argument("--csv", type=Path, metavar="DIR", help="DB 대신 CSV 폴더 사용")
    template = commands.add_parser("sample-csv", help="샘플 CSV 4개를 저장(입력 형식 참고용)")
    template.add_argument("directory", type=Path)

    query = commands.add_parser("query", parents=[period], help="분석 SQL 실행")
    query.add_argument("name", choices=db.query_names())

    database = commands.add_parser("db", help="스키마 생성과 데이터 적재").add_subparsers(
        dest="action", required=True
    )
    database.add_parser("init", help="salesflow 스키마와 테이블 생성")
    database.add_parser("status", help="테이블별 행 수")
    seed = database.add_parser("seed", help="샘플 데이터 적재")
    load = database.add_parser("load", help="CSV 폴더 적재")
    load.add_argument("directory", type=Path)
    for command in (seed, load):
        command.add_argument(
            "--replace", action="store_true", help="네 테이블의 기존 데이터를 모두 지우고 교체"
        )

    customer = commands.add_parser("customer", help="고객 조회/추가/수정/삭제").add_subparsers(
        dest="action", required=True
    )
    listing = customer.add_parser("list")
    listing.add_argument("--city")
    add = customer.add_parser("add")
    add.add_argument("name")
    add.add_argument("city")
    move = customer.add_parser("set-city")
    move.add_argument("id", type=int)
    move.add_argument("city")
    customer.add_parser("delete").add_argument("id", type=int)
    return parser


def _print(frame) -> None:
    print(frame.to_string(index=False) if len(frame) else "(결과 없음)")


def _report(args) -> None:
    aggregates = None
    if args.command == "demo":
        tables, source = sample.generate(), "가상 샘플 데이터"
    elif args.csv:
        tables, source = data.read_csv_dir(args.csv), "CSV"
    else:
        with db.transaction(readonly=True) as cursor:
            tables, source = db.extract(cursor), "PostgreSQL"
            aggregates = [
                db.run_query(cursor, name, args.start, args.end)
                for name in ("customer-revenue", "category-revenue")
            ]
    analysis = analyze(tables, args.start, args.end)
    if aggregates:
        reconcile(analysis, *aggregates)
        print("SQL 집계와 pandas 집계가 일치합니다.")

    from .report import write_report  # Matplotlib은 필요할 때만 불러옵니다.

    written = write_report(analysis, args.output, source=source, top=args.top)
    for line in analysis.insights:
        print(f"- {line}")
    print(f"\n리포트: {written[0].resolve()}")


def _database(args) -> None:
    if args.action == "init":
        with db.transaction() as cursor:
            db.init_schema(cursor)
        print("salesflow 스키마를 준비했습니다.")
    elif args.action == "status":
        with db.transaction(readonly=True) as cursor:
            for table, count in db.counts(cursor).items():
                print(f"{table:12} {count:>8,}")
    else:
        tables = sample.generate() if args.action == "seed" else data.read_csv_dir(args.directory)
        with db.transaction() as cursor:
            db.load(cursor, tables, replace=args.replace)
        print(f"주문 {len(tables.orders):,}건을 포함한 데이터를 적재했습니다.")


def _customer(args) -> None:
    with db.transaction(readonly=args.action == "list") as cursor:
        if args.action == "list":
            _print(db.select_customers(cursor, args.city))
            return
        if args.action == "add":
            message = f"추가한 고객 ID: {db.insert_customer(cursor, args.name, args.city)}"
        elif args.action == "set-city":
            db.update_city(cursor, args.id, args.city)
            message = f"고객 {args.id}의 도시를 수정했습니다."
        else:
            db.delete_customer(cursor, args.id)
            message = f"고객 {args.id}을(를) 삭제했습니다."
    print(message)  # commit이 끝난 뒤에만 성공을 알립니다.


def main(argv: list[str] | None = None) -> int:
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(errors="replace")
    args = _parser().parse_args(argv)
    try:
        if args.command in ("demo", "report"):
            _report(args)
        elif args.command == "sample-csv":
            if any((args.directory / f"{t}.csv").exists() for t in data.COLUMNS):
                raise SalesflowError("같은 이름의 CSV가 이미 있어 덮어쓰지 않았습니다.")
            data.write_csv_dir(sample.generate(), args.directory)
            print(f"샘플 CSV: {args.directory.resolve()}")
        elif args.command == "query":
            with db.transaction(readonly=True) as cursor:
                _print(db.run_query(cursor, args.name, args.start, args.end))
        elif args.command == "db":
            _database(args)
        else:
            _customer(args)
    except (SalesflowError, OSError) as error:
        print(f"오류: {error}", file=sys.stderr)
        return 1
    return 0
