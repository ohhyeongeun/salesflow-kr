# 매출채권 리스크 데스크 / Invoice Risk Desk

A local-first, static Korean-language B2B accounts-receivable workbench. It reads a UTF-8 CSV (up to 50,000 rows / 20 MiB), reports actual unpaid balances by aging bucket as of a chosen date, and evaluates a deliberately simple issue-time late-payment estimate. No server, APIs, uploaded data, personal identities, automated collection or lending decisions. The synthetic demo is not evidence of real-world accuracy.

## Run

```sh
python -m http.server 8080
# open http://localhost:8080/apps/invoice-risk-desk/
node --test apps/invoice-risk-desk/core.test.mjs
```

CSV columns: `invoice_id,buyer_id,issued,due,amount_krw,paid`. Use unique invoice and pseudonymous company IDs, ISO dates, positive integer KRW. Empty paid = not fully settled. The model assumes single full settlement, no partial payment/returns/discounts/cancellations/foreign currency; omitted payments must genuinely be unknown or unpaid, not missing due to a partial extract. Close the data source at a reliable as-of date. Aging is calendar days; prediction label is payment after the fifth weekday after due date (>5, Mon–Fri, no holiday calendar). If the due date is today, it isn't overdue.

## Model and verification

- Maturity is the sixth weekday after due. An invoice is positive if payment occurs on or after maturity, or is still unpaid then. Score construction strictly uses invoices matured **before** issue day to prevent same-day or future label leakage. A later payment cannot change the matured label. Future issue rows are excluded; payment after the chosen cutoff does not settle a current balance.
- For globally mature history with n >= 20, p_global = (late+1)/(n+2); p_buyer = (buyer_late + 5*p_global)/(buyer_n+5). New buyer estimates fall back to global prior; no history -> abstain. This is an intentionally small auditable model, not a claim that invoice probabilities are calibrated.
- Last 30% of unique issue dates are a chronological holdout, evaluated only where maturity <= chosen cutoff and score existed at issue. Sequential walk-forward updates may use earlier holdout outcomes only after maturity. No parameters or threshold fitted to holdout. Threshold = cost_FP / (cost_FP+cost_FN), based on user-assumed per-error cost; compare same evaluation rows to always-review and never-review baselines. Brier score vs global-prior Brier score and fixed probability bins show calibration diagnostics. Report abstention and holdout coverage, suppress aggregate performance if <20 evaluation rows or a single outcome class. No actual cost savings, guarantee, validated business forecast, or credit decision is claimed.
- Buyer mix, terms, amounts, industry and macro conditions may change. Model selection, dataset representativeness, error costs and local holiday/settlement handling need review against independent genuine B2B records before operations. A future version could add frozen calibration/holdout comparison, date-aware terms features, calendar and partial-payment ledger.

## Benchmark and originality

The benchmark was chosen from [Chika1472's starred repositories](https://github.com/Chika1472?tab=stars). [wagyu09/invoice-delay-prediction](https://github.com/wagyu09/invoice-delay-prediction) (MIT at review) describes >5 business-day labels, customer history, a chronological assessment and error-cost analysis in a Python/stacking project. This independently authored browser workbench uses only that general problem framing; no upstream code, model, notebooks, images or datasets were copied, loaded or redistributed. It complements Salesflow KR's actual sales-report CLI by focusing on receivable settlement/aging. The root MIT license covers the new code. Other reviewed candidates: Chika1472/graduation-project (no identified license; ontology/panel workflow), Lenia (MIT, educational math simulation), open Korean corpus catalogs (mixed per-source licensing). No assets from them were reused.

## Test evidence and limitations

The checked-in deterministic synthetic generator produces 180 invoices. At 2025-12-31 there are 44 mature, scored invoices in the final issue-date block (17 delayed, 27 not delayed), with no abstentions in that mature block. For illustrative costs of KRW 5,000 per false positive and KRW 20,000 per false negative, the held-out confusion counts are TP=13, TN=21, FP=6, FN=4; Brier 0.1939 vs historical-global-prior 0.2511; assumed error costs KRW 110,000 vs always-review 135,000 / never-review 340,000. These are results for a deliberately generated toy data distribution with eight synthetic buyers. Repeated buyers, 44 rows, synthetic buyer effects, no sampling estimate or confidence interval, and the limited horizon prevent generalization to any business. Re-run with independent real historical records and a later untouched test period before adopting even a manual prioritization rule; verify stability and costs, and maintain human review.

15 independent Node tests cover malformed/duplicate CSV, dates/weekday horizon, prior-only score construction, equal-day leakage, future labels, as-of accounting, bucket totals, cost arithmetic, calibration and formula-safe exports. Browser verification at 1440×1000, 390×844 and 320×740 covered real file parsing (a separately constructed two-row synthetic CSV with known balances), cutoff change, error handling, demo, export, clear, theme persistence, overflow and runtime network isolation.
