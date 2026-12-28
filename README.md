# salesflow-kr

[![CI](https://github.com/ohhyeongeun/salesflow-kr/actions/workflows/ci.yml/badge.svg)](https://github.com/ohhyeongeun/salesflow-kr/actions/workflows/ci.yml)

**PostgreSQL → pandas → Matplotlib**으로 이어지는 매출 분석을 명령 하나로 실행해 한국어 PDF 리포트를 만드는 도구입니다.

*A small CLI that turns customer/order data in PostgreSQL (or CSV) into a Korean-language PDF sales report.*

<p>
  <img src="docs/page-1.png" width="49%" alt="총매출, 주문 수, 핵심 결과, 월별 매출 추이가 있는 리포트 1쪽">
  <img src="docs/page-2.png" width="49%" alt="카테고리별, 고객별, 요일별 매출 차트가 있는 리포트 2쪽">
</p>

## 새 브라우저 실습: 매출채권 리스크 데스크

[별도 앱 설명](apps/invoice-risk-desk/README.md) · UTF-8 CSV 기반 미결제 잔액 및 만기 분석, 거래처 과거율 추정과 시간순 검증. 브라우저 내부에서만 실행하며 예제는 합성 데이터입니다.

## 바로 실행해 보기

Python 3.11 이상이 필요합니다. 데이터베이스가 없어도 됩니다.

```bash
pip install git+https://github.com/ohhyeongeun/salesflow-kr
salesflow demo
```

`salesflow-report` 폴더에 `report.pdf`, 페이지별 PNG, 집계 CSV가 생깁니다. 같은 이름의 이전 결과는 덮어씁니다.

Linux에서는 한글 글꼴이 필요합니다(예: `sudo apt install fonts-nanum`).

## 내 데이터로 리포트 만들기

```bash
salesflow sample-csv my-data      # 입력 형식을 보여 주는 CSV 4개 생성
# my-data 안의 CSV를 내 데이터로 바꾼 뒤
salesflow report --csv my-data --from 2025-01-01 --to 2025-06-30
```

| 파일 | 컬럼 |
|---|---|
| `customers.csv` | customer_id, name, city, joined_at |
| `products.csv` | product_id, product_name, category, price |
| `orders.csv` | order_id, customer_id, order_date |
| `order_items.csv` | order_item_id, order_id, product_id, quantity |

날짜는 `YYYY-MM-DD`, 인코딩은 UTF-8이나 CP949입니다. 중복 ID, 없는 고객을 가리키는 주문, 음수 가격 같은 문제가 있으면 분석하지 않고 위치를 알려 줍니다.

## PostgreSQL 사용하기

접속 정보는 환경 변수로만 받습니다. `DATABASE_URL` 하나를 쓰거나 표준 변수 `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`를 쓰세요. 클라우드 DB라면 URL 끝에 `?sslmode=require`를 붙이는 것이 좋습니다.

```bash
export DATABASE_URL="postgresql://사용자:비밀번호@호스트:5432/DB이름"
# PowerShell: $env:DATABASE_URL = "postgresql://..."

salesflow db init                 # 전용 스키마 salesflow에 테이블 생성
salesflow db seed                 # 샘플 데이터 적재 (내 데이터는 db load my-data)
salesflow report
```

이미 데이터가 있으면 `seed`와 `load`는 중단합니다. `--replace`를 붙이면 **네 테이블의 기존 데이터를 모두 지우고** 교체합니다.

### 분석 SQL과 고객 관리

```bash
salesflow query customer-revenue --from 2025-01-01
salesflow customer list --city 서울
salesflow customer add "홍길동" 대전
salesflow customer set-city 41 부산
salesflow customer delete 41
```

| 쿼리 | 배울 수 있는 SQL |
|---|---|
| `customer-revenue` | 다중 JOIN, GROUP BY |
| `category-revenue` | 집계 함수 |
| `monthly-revenue` | 날짜 함수 |
| `above-average-customers` | CTE, HAVING, 서브쿼리 |
| `inactive-customers` | LEFT JOIN으로 없는 데이터 찾기 |

SQL 원문은 [`src/salesflow/sql`](src/salesflow/sql)에 있습니다.

## 동작 방식

```mermaid
flowchart LR
    A[(PostgreSQL)] --> C[검증]
    B[CSV] --> C
    C --> D[pandas<br>merge, groupby]
    A -->|SQL 집계| E{합계 비교}
    D --> E
    D --> F[Matplotlib]
    F --> G[PDF, PNG, CSV]
```

- DB로 리포트를 만들 때는 고객별, 카테고리별 매출을 SQL과 pandas로 각각 계산하고, 결과가 다르면 리포트를 만들지 않습니다.
- 쓰기 작업은 한 트랜잭션으로 처리하고 오류가 나면 되돌립니다. 입력값은 파라미터 바인딩으로 전달합니다.

## 한계

- 매출은 **현재 상품 가격 × 수량**입니다. 주문 당시 가격, 할인, 환불, 주문 취소는 다루지 않습니다.
- 금액은 원화 한 가지로 가정합니다.
- 모든 데이터를 메모리에 올리므로 소규모 데이터에 알맞습니다.
- 리포트의 문장은 계산 결과를 옮긴 것이며 원인을 설명하지 않습니다.

## 개발

```bash
git clone https://github.com/ohhyeongeun/salesflow-kr
cd salesflow-kr
pip install -e ".[dev]"
ruff check .
pytest
```

PostgreSQL 테스트는 `SALESFLOW_TEST_DATABASE_URL`이 있을 때만 실행됩니다. 이 테스트는 **`salesflow` 스키마를 삭제**하므로 반드시 테스트 전용 DB를 지정하세요.

버그 제보와 PR을 환영합니다.

## 출처와 라이선스

데이터 분석 입문 강의의 종합 프로젝트 주제(고객–주문–상품 매출 분석)에서 출발해 새로 작성한 독립 프로젝트입니다. 강의 자료는 포함하지 않으며, 강의 제공 기관과 관련이 없습니다. 샘플 데이터는 모두 가상입니다.

[MIT License](LICENSE)
