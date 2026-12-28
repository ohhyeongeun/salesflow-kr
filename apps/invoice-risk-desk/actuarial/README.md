# 보험계리 · 법리 검토 워크벤치

Local-first Korean educational **portfolio-level** actuarial modeling and evidence checklist. Public MIT code, no user data copied. Not an insurance rate, underwriting, claim or lending decision; not legal advice, a licensed actuary's opinion, statutory reserve/K-IFRS 1117/K-ICS calculation, or a supervisory filing.

## Run and verify

From the repository root:

```sh
python -m http.server 8080
# http://localhost:8080/apps/invoice-risk-desk/actuarial/
node --test apps/invoice-risk-desk/actuarial/core.test.mjs
```

No JS dependencies, API, third-party font, or data transmission; CSP disallows connections. Input, calculation and checklist stay in browser memory until the user downloads JSON. Only the common theme preference uses localStorage. Do not enter personal identifying or confidential records. Clearing resets the local session; a new page load starts with explicitly synthetic values.

## Model and data limitations

1. Observation: same-period aggregate exposure E (e.g. policy-years), accident count N and incurred loss estimate L; frequency N/E (count rate, not probability), severity L/N (undefined if N=0), loss per exposure L/E. If N≥30, show approximate normal 95% interval f ± 1.96 sqrt(N)/E, lower bound zero, **only** under independent homogeneous Poisson counts. No severity uncertainty, dependence, overdispersion or confidence in representativeness is modeled.
2. Independent one-year planning: scenario exposure E', assumed frequency f', severity s'; expected count E'f', expected loss E'f's'. Gross funding scenario G=(expected loss+fixed expense)/(1−variable cost ratio−margin ratio). Ratios are of G; calculate per exposure G/E' only as portfolio average. No individualized pricing, taxes, reinsurance, capital, timing, tail risk or benefit terms; margin is not a regulatory risk adjustment. Zero claim/scenario frequency does not establish risk-free status. Relative ± stresses vary f' and s' individually and jointly, keeping exposure and expense assumptions unchanged.
3. Separate incurred-claim cash outflows: user enters five annual year-end amounts C_t (not connected to new-business planning or generated from observed losses). Nominal sum and PV=Σ C_t/(1+r)^t, t=1..5. Rate assumed constant; show rate ± percentage-point shock, payout + relative shock, and combined adverse sensitivity. This is **not** a statutory reserve, IBNR estimate, full IFRS17 contract-boundary model, discount curve, risk adjustment or K-ICS calculation.
4. Input provenance distinguishes exact synthetic demo, assumptions and unverified user aggregate records; edited demo cannot retain the exact-demo label. Aggregate provenance requires source name and observation period. Numerical ranges, nonfinite inputs, impossible ratios and unsafe currency magnitudes are rejected. If inputs change, stale results/export are disabled until recalculated. Export includes full precision assumptions, formulas, model version, legal source dates/URLs, evidence annotations and limits.

Synthetic benchmark: 10,000 policy-years, 400 claims, incurred KRW 480,000,000 → frequency .04, severity KRW 1,200,000. Planned 12,000 policy-years → expected losses KRW 576,000,000; fixed expense 60,000,000, variable and margin 15% and 5% of gross → scenario gross KRW 795,000,000, per exposure 66,250. Combined +20% frequency/severity gives KRW 1,111,800,000. Separate nominal future payments KRW 285,000,000 at 3% PV KRW 268,507,874.11. These are synthetic arithmetic examples, not real insurance company results.

## Korean legal evidence review

Official National Law Information Center primary texts checked **2026-12-28**. Current Insurance Business Act [Act No. 20436, effective 2025-01-31](https://www.law.go.kr/LSW/lsInfoP.do?ancYnChk=0&lsId=001532); the separately published amendment effective 2027-03-09 was not treated as currently effective. The list is selective and cannot decide a specific case or certification. Recheck wording, scope, amendments, subordinate rules and official reporting format before use.

- [보험업법 제129조](https://law.go.kr/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1023265821): actuarial rate objective statistical basis, credibility and protections against excessively high/low and unfairly discriminatory rates. The workbook's arbitrary assumptions do not establish those requirements.
- [제128조의2](https://law.go.kr/lsLawLinkInfo.do?chrClsCd=010202&lsJoLnkSeq=1000738155): basic-document management controls, procedures, verification, error correction, responsibility and reporting. [제128조의3](https://www.law.go.kr/lsLawLinkInfo.do?chrClsCd=010202&lsJoLnkSeq=1000734888): basic-document legal/policyholder protections. Use documents and qualified review, not an automatic conclusion.
- [제120조](https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1032889191): statutory reserve obligations. [제120조의2](https://law.go.kr/lsLawLinkInfo.do?chrClsCd=010202&lsJoLnkSeq=1015284351) and [시행령 제63조의2](https://www.law.go.kr/법령/보험업법시행령/제63조의2) (Presidential Decree No. 36728, effective 2026-10-02) address reserve adequacy verification for applicable companies, not every user of this educational app.
- [제181조](https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1031469299) and [제184조](https://www.law.go.kr/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1027002993): actuarial staffing, verification and conflicts rules.
- [보험업감독규정 제6-8조의2 및 부칙 제2조](https://www.law.go.kr/LSW/admRulLsInfoR.do?admRulSeq=2100000288080&chrClsCd=010202) (FSC Notification No. 2026-49, effective 2026-11-09): report on actuarial assumptions accompanying financial statements/business report, applicable from year-end accounts in the accounting year of effect; supervisory format is separately determined. This workbook's JSON is **not** the official filing.
- One additional methodological review item is explicitly labeled general advice, not a statutory obligation.

Status choices (unknown/evidence noted/assumed not applicable with grounds/expert question) record user annotations only; evidence or N/A requires a note to be counted as documented. No legal pass/fail or compliance score is generated.

## Verification evidence

13/13 Node tests passed. Chromium at 1440×1000, 390×844 and 320×740 verified the synthetic example, editable frequency, zero/negative/invalid values, source labeling, stale-result export protection, legal evidence statuses, JSON download contents, theme, clear/reload, Korean label/card text containment, no body overflow and no requests beyond local app assets.
