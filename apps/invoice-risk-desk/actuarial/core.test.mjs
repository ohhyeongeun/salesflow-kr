import test from "node:test";
import assert from "node:assert/strict";
import {DEMO,VERSION,SOURCE_CHECK_DATE,MAX_KRW,validate,calculate,observationInput,observed,discounted,reviewRecords,auditExport} from "./core.mjs";
import {LEGAL_ITEMS} from "./legal.mjs";
const input=overrides=>({...DEMO,provenanceKind:"assumption",...overrides});
const approx=(actual,expected,tol=1e-6)=>assert.ok(Math.abs(actual-expected)<=tol*Math.max(1,Math.abs(expected)),actual+" != "+expected);
test("synthetic example exact exposure, severity and count-based interval",()=>{
  const r=calculate(DEMO);
  approx(r.observed.frequency,.04);assert.equal(r.observed.severity,1200000);assert.equal(r.observed.lossPerExposure,48000);
  approx(r.observed.poisson95.low,.03608);approx(r.observed.poisson95.high,.04392);
});
test("zero claim handling and invalid observed loss without claim",()=>{
  const x=calculate(input({claims:0,observedLoss:0}));assert.equal(x.observed.frequency,0);
  assert.equal(x.observed.severity,null);assert.equal(x.observed.poisson95,null);
  assert.throws(()=>calculate(input({claims:0,observedLoss:1})),/사고 건수/);
});
test("count frequency is not a probability and small sample interval suppressed",()=>{
  const o=observed(observationInput({observedExposure:5,claims:12,observedLoss:1200}));
  assert.equal(o.frequency,2.4);assert.equal(o.poisson95,null);
});
test("portfolio scenario equation and composition",()=>{
  const r=calculate(DEMO),p=r.premium;
  assert.equal(p.expectedClaims,480);assert.equal(p.expectedLoss,576000000);assert.equal(p.gross,795000000);assert.equal(p.perExposure,66250);
  approx(p.gross,p.expectedLoss+p.fixedExpense+p.variableExpense+p.margin);
});
test("combined frequent and severe scenario correctly compounds",()=>{
  const r=calculate(DEMO),stress=Object.fromEntries(r.premiumStress.map(s=>[s.id,s]));
  approx(stress.higher.expectedLoss,r.premium.expectedLoss*1.2*1.2);
  approx(stress.lower.expectedLoss,r.premium.expectedLoss*.8*.8);
  assert.equal(stress.higher.gross,1111800000);assert.equal(stress.lower.gross,535800000);
});
test("zero model gross and unit cost do not divide by zero",()=>{
  const p=calculate(input({frequency:0,fixedExpense:0})).premium;
  assert.equal(p.gross,0);assert.equal(p.perExposure,0);assert.equal(p.lossRatio,null);assert.equal(p.totalExpenseRatio,null);
});
test("year-end PV benchmark and sensitivity ordering",()=>{
  const r=calculate(DEMO);
  assert.equal(r.pv.nominal,285000000);approx(r.pv.pv,268507874.1090242);
  const v=Object.fromEntries(r.cashStress.map(s=>[s.id,s]));
  assert.ok(v.lower_rate.pv>v.base.pv&&v.higher_rate.pv<v.base.pv&&v.both.pv>v.higher_cash.pv);
  approx(v.both.pv,301191133.97877073);
});
test("discount rate zero, negative, and zero cash flows",()=>{
  assert.equal(discounted([100,200,0,0,0],0).pv,300);
  assert.ok(discounted([100,200,0,0,0],-5).pv>300);
  assert.equal(discounted([0,0,0,0,0],30).pv,0);
  assert.throws(()=>discounted([100],-100));
});
test("does not coerce blanks or nonfinite and rejects invalid fractions for integer fields",()=>{
  for(const v of [""," ",null,Infinity,NaN,-1])assert.throws(()=>validate(input({fixedExpense:v})));
  assert.throws(()=>validate(input({claims:1.1})));assert.throws(()=>validate(input({observedExposure:0})));
  assert.throws(()=>validate(input({cashflows:[1,2,3,4,5.1]})));
});
test("rates and result precision guard",()=>{
  assert.throws(()=>calculate(input({variablePct:90,marginPct:10})),/100% 미만/);
  assert.throws(()=>calculate(input({discountPct:-21})));
  assert.throws(()=>calculate(input({plannedExposure:1e8,frequency:100,severity:1e12})),/범위/);
  assert.throws(()=>calculate(input({cashflows:[MAX_KRW,MAX_KRW,0,0,0]})),/범위/);
  assert.throws(()=>calculate(input({observedExposure:.0001,observedLoss:MAX_KRW})),/범위/);
});
test("provenance cannot present modified values as exact demo",()=>{
  assert.throws(()=>calculate({...DEMO,frequency:.05}),/예시와 값/);
  assert.throws(()=>calculate(input({provenanceKind:"aggregate",provenance:"",period:"2025"})),/출처명/);
  const x=calculate(input({provenanceKind:"aggregate",provenance:"public aggregate",period:"2025"}));assert.equal(x.input.provenanceKind,"aggregate");
});
test("legal records and applicability are never automated legal decisions",()=>{
  const r=reviewRecords(LEGAL_ITEMS,{rating:{status:"evidence",note:""},governance:{status:"evidence",note:"file-1"},external:{status:"not_applicable",note:"need counsel"}});
  assert.equal(r.length,8);assert.equal(r.find(i=>i.id==="rating").documented,false);
  assert.equal(r.find(i=>i.id==="governance").documented,true);
  assert.equal(r.find(i=>i.id==="external").documented,true);
  assert.equal(r.find(i=>i.id==="policyholder").status,"unknown");
  assert.equal(r.filter(i=>i.type!=="method").every(i=>i.url?.startsWith("https://")&&i.version.includes("시행")),true);
  assert.match(r.find(i=>i.id==="reporting").article,/제6-8조의2/);
});
test("audit output contains reproducible inputs, source dates and caution",()=>{
  const r=calculate(DEMO),audit=auditExport(r,LEGAL_ITEMS,{rating:{status:"question",note:"review"}},"2026-12-28T00:00:00Z");
  assert.equal(audit.result.version,VERSION);assert.equal(audit.legalSourceCheckedOn,SOURCE_CHECK_DATE);
  assert.equal(audit.result.premium.gross,795000000);assert.equal(audit.result.input.provenanceKind,"demo");
  assert.match(audit.legalDecision,/none/);assert.equal(audit.reviews[0].status,"question");
  assert.equal(audit.formulas.cashflowPV.includes("t=1..5"),true);
  assert.doesNotThrow(()=>JSON.parse(JSON.stringify(audit)));
});
