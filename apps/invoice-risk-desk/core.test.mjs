import test from "node:test";
import assert from "node:assert/strict";
import {date,iso,weekdayHorizon,weekdaysLate,parseCSV,loadInvoices,status,matureLabel,issueScores,aging,evaluate,exportAging,demoCSV,fitLogistic,logisticProbability,compareModels,modelMetrics,rocAuc,buyerExposure,manualQueue} from "./core.mjs";
const head="invoice_id,buyer_id,issued,due,amount_krw,paid\n";
const row=(id,buyer,issued,due,amount,paid="")=>[id,buyer,issued,due,amount,paid].join(",");
test("valid leap dates, invalid calendar dates",()=>{assert.equal(iso(date("2024-02-29")),"2024-02-29");assert.throws(()=>date("2025-02-29"));assert.throws(()=>date("2025-2-3"));});
test("weekend business days and sixth weekday milestone",()=>{const d=date("2025-01-03");assert.equal(iso(weekdayHorizon(d)),"2025-01-13");assert.equal(weekdaysLate(d,date("2025-01-12")),5);assert.equal(weekdaysLate(d,date("2025-01-13")),6);});
test("quoted CSV BOM, CRLF, quote escaping and multiline",()=>assert.deepEqual(parseCSV('\uFEFFa,b\r\n"x,y","a""b\nc"\r\n'),[["a","b"],["x,y",'a"b\nc']]));
test("strict malformed quotes",()=>{assert.throws(()=>parseCSV('a,"bad'));assert.throws(()=>parseCSV('a,"ok"x'));});
test("reject duplicate ID, missing/extra headers and chronology",()=>{let r=row("a","b","2025-01-01","2025-01-30",1000);assert.throws(()=>loadInvoices(head+r+"\n"+r));assert.throws(()=>loadInvoices("a,b\n1,2"));assert.throws(()=>loadInvoices(head+row("a","b","2025-02-01","2025-01-01",10)));});
test("reject negative, decimal and overflowing totals",()=>{for(const v of [-1,1.5,0,1e16])assert.throws(()=>loadInvoices(head+row("a","b","2025-01-01","2025-01-30",v)));assert.throws(()=>loadInvoices(head+[row("a","b","2025-01-01","2025-01-30",9007199254740991),row("c","b","2025-01-01","2025-01-30",1)].join("\n")));});
test("as-of excludes future issue and future payment",()=>{const [x,y]=loadInvoices(head+[row("a","b","2025-01-01","2025-01-30",1000,"2025-02-05"),row("c","b","2025-02-01","2025-02-10",1000)].join("\n"));assert.equal(status(x,date("2025-01-30")),"open");assert.equal(status(x,date("2025-02-02")),"overdue");assert.equal(status(x,date("2025-02-05")),"paid");assert.equal(status(y,date("2025-01-31")),"future");});
test("late threshold strictly more than five weekdays",()=>{const [a,b,c]=loadInvoices(head+[row("a","z","2025-01-01","2025-01-03",10,"2025-01-10"),row("b","z","2025-01-01","2025-01-03",10,"2025-01-13"),row("c","z","2025-01-01","2025-01-03",10)].join("\n"));assert.deepEqual([a,b,c].map(matureLabel),[0,1,1]);});
test("same-date outcomes cannot leak into issue scores",()=>{const hist=Array.from({length:20},(_,i)=>row("a"+i,"z","2025-01-01","2025-01-03",10,"2025-01-03"));const x=loadInvoices(head+[...hist,row("b","z","2025-01-13","2025-02-01",10),row("c","z","2025-01-14","2025-02-01",10)].join("\n"));const sc=issueScores(x,date("2025-02-28"));assert.equal(sc.find(r=>r.id==="b").prob,null);assert.equal(sc.find(r=>r.id==="c").globalN,20);assert.ok(sc.find(r=>r.id==="c").prob<.02);});
test("future outcomes changed after cutoff do not affect earlier estimates",()=>{const x=loadInvoices(demoCSV());const cutoff=date("2025-09-01");const a=issueScores(x,cutoff),b=issueScores(x.map(r=>r.maturity>=cutoff?{...r,paid:null}:r),cutoff);assert.deepEqual(a.map(r=>r.prob),b.map(r=>r.prob));});
test("aging totals only unpaid-as-of and exact bucket",()=>{const inv=loadInvoices(head+[row("a","z","2025-01-01","2025-01-01",10),row("b","z","2025-01-01","2025-02-01",20,"2025-01-15"),row("c","z","2025-01-01","2025-02-10",30),row("d","z","2025-03-01","2025-04-01",100)].join("\n"));const t=date("2025-02-01"),a=aging(issueScores(inv,t),t);assert.equal(a.total,40);assert.equal(a.overdue,10);assert.equal(a.groups["31–60일"],10);assert.equal(a.groups["미도래"],30);});
test("holdout cost arithmetic and calibration counts",()=>{const t=date("2025-12-31"),e=evaluate(issueScores(loadInvoices(demoCSV()),t),t,5000,20000);assert.equal(e.threshold,.2);assert.ok(e.n>=20);assert.equal(e.n,e.tp+e.tn+e.fp+e.fn);assert.equal(e.modelCost,e.fp*5000+e.fn*20000);assert.equal(e.alwaysCost,(e.fp+e.tn)*5000);assert.equal(e.neverCost,(e.tp+e.fn)*20000);assert.equal(e.n,e.bins.reduce((n,b)=>n+b.n,0));assert.ok(e.brier>=0&&e.brier<=1);assert.ok(e.priorBrier>=0&&e.priorBrier<=1);});
test("reject invalid costs and insufficient evaluation",()=>{const inv=loadInvoices(head+row("a","z","2025-01-01","2025-01-03",10)),t=date("2025-02-01"),s=issueScores(inv,t);assert.equal(evaluate(s,t,0,1).insufficient,true);assert.throws(()=>evaluate(s,t,0,0));assert.throws(()=>evaluate(s,t,-1,2));});
test("CSV export neutralizes spreadsheet formula prefix",()=>{const inv=loadInvoices(head+row("=1+2","@x","2025-01-01","2025-01-03",10)),t=date("2025-02-01");const x=exportAging(aging(issueScores(inv,t),t).rows);assert.ok(x.includes('"\'=1+2"'));assert.ok(x.includes('"\'@x"'));});
test("synthetic demo deterministic",()=>assert.equal(demoCSV(),demoCSV()));


test("point-in-time balance excludes same-day invoices and same-day payments",()=>{
  const x=loadInvoices(head+[
    row("a","b","2025-01-01","2025-01-10",1000,"2025-01-05"),
    row("c","b","2025-01-05","2025-01-20",2000),
    row("d","b","2025-01-05","2025-01-20",3000),
    row("e","b","2025-01-06","2025-01-20",1000)
  ].join("\n")), s=issueScores(x,date("2025-02-01"));
  assert.deepEqual(s.map(r=>r.balance),[0,1000,1000,5000]);
  assert.equal(s[1].features[5],Math.log1p(1000));
});
test("all feature values ignore future payment mutation after issue date",()=>{
  const x=loadInvoices(demoCSV()),t=date("2025-08-01");
  const changed=x.map(r=>r.paid!==null&&r.paid>=t?{...r,paid:null}:r);
  const a=issueScores(x,t),b=issueScores(changed,t);
  assert.deepEqual(a.map(r=>r.features),b.map(r=>r.features));
});
test("recent history bounded and no same-day matured labels used",()=>{
  const hist=Array.from({length:25},(_,i)=>row("a"+i,"z","2025-01-01","2025-01-03",100,i%2?"2025-01-03":""));
  const x=loadInvoices(head+[...hist,row("b","z","2025-01-13","2025-02-01",100),row("c","z","2025-01-14","2025-02-01",100)].join("\n"));
  const s=issueScores(x,date("2025-02-28"));assert.equal(s.find(r=>r.id==="b").buyerN,0);assert.equal(s.find(r=>r.id==="c").buyerN,25);assert.ok(s.every(r=>r.recent>=0&&r.recent<=1));
});
test("low sample and class support abstain, constant features stay finite",()=>{
  const x=loadInvoices(demoCSV()),sc=issueScores(x,date("2025-12-31")).filter(r=>r.prob!==null);
  assert.equal(fitLogistic(sc.slice(0,10)).ready,false);
  assert.equal(fitLogistic(sc.map(r=>({...r,paid:null}))).ready,false);
  const model=fitLogistic(sc.map(r=>({...r,features:Array(7).fill(1)})));
  assert.equal(model.ready,true);assert.ok(model.weight.every(Number.isFinite));assert.ok(Number.isFinite(model.bias));assert.ok(logisticProbability(model,Array(7).fill(1))>0);
});
test("frozen fit excludes same-day and future outcomes, holdout output only",()=>{
  const t=date("2025-12-31"),x=loadInvoices(demoCSV()),sc=issueScores(x,t),c=compareModels(sc,t,5000,20000);
  assert.equal(c.model.n,sc.filter(r=>r.issued<c.base.cutoff&&r.maturity<c.base.cutoff&&r.prob!==null).length);
  assert.equal(c.model.ready,true);
  const modified=x.map(r=>r.maturity>=c.base.cutoff?{...r,paid:null}:r);
  const c2=compareModels(issueScores(modified,t),t,5000,20000);
  assert.deepEqual(c.model,c2.model);
  assert.ok(c.scored.filter(r=>r.issued<c.base.cutoff).every(r=>r.logistic===null));
  assert.ok(c.scored.filter(r=>r.issued>=c.base.cutoff&&r.prob!==null).every(r=>r.logistic>0&&r.logistic<1));
  assert.equal(c.metrics[0].n,c.metrics[2].n);
  assert.deepEqual(c,compareModels(sc,t,5000,20000));
});
test("ROC AUC ties, positive/negative extremes and undefined class",()=>{
  assert.equal(rocAuc([{p:.2,y:0},{p:.9,y:1}]),1);
  assert.equal(rocAuc([{p:.9,y:0},{p:.2,y:1}]),0);
  assert.equal(rocAuc([{p:.5,y:0},{p:.5,y:1}]),.5);
  assert.equal(rocAuc([{p:.5,y:1}]),null);
});
test("cost threshold sensitivity and no holdout training",()=>{
  const t=date("2025-12-31"),c=compareModels(issueScores(loadInvoices(demoCSV()),t),t,5000,20000);
  assert.equal(c.costGrid.length,9);assert.deepEqual(c.metrics.map(x=>x.cost),[135000,110000,275000]);
  assert.equal(c.metrics[1].precision,13/19);assert.equal(c.metrics[1].recall,13/17);
  assert.equal(c.costGrid.find(r=>r.threshold===.2).metrics[2].cost,c.metrics[2].cost);
  assert.ok(c.metrics[2].auc>c.metrics[1].auc);assert.ok(c.metrics[2].brier>c.metrics[1].brier);
  assert.equal(modelMetrics([{p:.1,y:1}],.5,1,2).precision,null);
});
test("buyer concentration sums actual as-of rows and supports filters",()=>{
  const t=date("2025-12-31"),c=compareModels(issueScores(loadInvoices(demoCSV()),t),t,5000,20000), a=aging(c.scored,t),b=buyerExposure(a.rows);
  assert.equal(b.total,a.total);assert.equal(b.buyers.reduce((s,r)=>s+r.overdue,0),a.overdue);assert.ok(b.top3Share>=0&&b.top3Share<=1);
  const selected=manualQueue(a.rows,{mode:"overdue",sort:"amount"});
  assert.ok(selected.every(x=>x.days>0));assert.ok(selected.every((x,i)=>i===0||selected[i-1].amount>=x.amount));
  assert.equal(manualQueue(a.rows,{buyer:"impossible"}).length,0);
  const signal=manualQueue(a.rows,{mode:"signal",threshold:.2});assert.ok(signal.every(x=>x.prob!==null&&x.prob>=.2));
  assert.equal(manualQueue(a.rows,{mode:"late6"}).length,a.rows.filter(x=>x.lateWeekdays>=6).length);
  assert.equal(parseCSV(exportAging(selected)).length,selected.length+1);
});
test("small data comparator remains safely insufficient",()=>{
  const t=date("2025-02-01"),x=loadInvoices(head+row("a","b","2025-01-01","2025-01-03",100));const c=compareModels(issueScores(x,t),t,5000,20000);
  assert.equal(c.model.ready,false);assert.equal(c.insufficient,true);assert.ok(c.scored.every(r=>r.logistic===null));
});
test("observed mature unpaid and pre-maturity issue-time signal are disjoint",()=>{
  const rows=[
    {id:"OLD-HIGH",buyer:"b",days:18,lateWeekdays:12,amount:1000,prob:.70},
    {id:"OLD-LOW",buyer:"b",days:14,lateWeekdays:10,amount:1000,prob:.10},
    {id:"DAY5",buyer:"b",days:7,lateWeekdays:5,amount:1000,prob:.20},
    {id:"NOT-DUE",buyer:"b",days:0,lateWeekdays:0,amount:1000,prob:.70},
    {id:"ABSTAIN",buyer:"b",days:0,lateWeekdays:0,amount:1000,prob:null}];
  assert.deepEqual(manualQueue(rows,{mode:"late6",threshold:.2}).map(x=>x.id),["OLD-HIGH","OLD-LOW"]);
  assert.deepEqual(manualQueue(rows,{mode:"signal",threshold:.2}).map(x=>x.id),["DAY5","NOT-DUE"]);
  assert.equal(weekdaysLate(date("2025-12-19"),date("2025-12-26")),5);
  assert.equal(weekdaysLate(date("2025-12-19"),date("2025-12-29")),6);
});
test("UTF-8 BOM export preserves Korean and padded invoice IDs",()=>{
  const x=loadInvoices(head+[row("000123","사업체-한글","2025-01-01","2025-01-03",1000),row("000124","사업체-한글","2025-01-01","2025-01-04",2000)].join("\n"));
  const t=date("2025-01-31"),a=aging(issueScores(x,t),t),csv=exportAging(a.rows);
  assert.equal(a.total,3000);assert.equal(csv.charCodeAt(0),0xFEFF);
  const rows=parseCSV(csv).slice(1);assert.deepEqual(rows.map(r=>r.slice(0,2)).sort(),[["000123","사업체-한글"],["000124","사업체-한글"]]);
});
