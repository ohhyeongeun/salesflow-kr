export const VERSION="1.0.0";
export const SOURCE_CHECK_DATE="2026-12-28";
export const MAX_KRW=Number.MAX_SAFE_INTEGER;
export const DEMO=Object.freeze({
  observedExposure:10000,claims:400,observedLoss:480000000,plannedExposure:12000,
  frequency:0.04,severity:1200000,fixedExpense:60000000,variablePct:15,marginPct:5,
  frequencyShock:20,severityShock:20,discountPct:3,rateShock:1,cashflowShock:10,
  cashflows:Object.freeze([120000000,80000000,50000000,25000000,10000000]),
  provenanceKind:"demo",provenance:"합성 교육 예제 (실제 보험사 자료 아님)",period:"가상 관측기간 1년"
});
export const FIELD_SPECS=Object.freeze({
  observedExposure:{min:0.0001,max:1e8,label:"관측 노출단위"},
  claims:{min:0,max:1e8,integer:true,label:"관측 사고 건수"},
  observedLoss:{min:0,max:MAX_KRW,integer:true,label:"관측 손해액"},
  plannedExposure:{min:0.0001,max:1e8,label:"계획 노출단위"},
  frequency:{min:0,max:100,label:"건수빈도 가정"},
  severity:{min:0,max:1e12,label:"건당 손해 가정"},
  fixedExpense:{min:0,max:MAX_KRW,integer:true,label:"고정 사업비"},
  variablePct:{min:0,max:99.99,label:"변동비율"},
  marginPct:{min:0,max:99.99,label:"여유율"},
  frequencyShock:{min:0,max:100,label:"빈도 스트레스"},
  severityShock:{min:0,max:100,label:"심도 스트레스"},
  discountPct:{min:-20,max:30,label:"할인율"},
  rateShock:{min:0,max:20,label:"할인율 변동"},
  cashflowShock:{min:0,max:100,label:"현금흐름 스트레스"}
});
function finiteNumber(value,spec){
  if(value===""||value===null||value===undefined||typeof value==="boolean"||typeof value==="string"&&!value.trim())throw Error(spec.label+" 값을 입력하세요.");
  const n=Number(value);
  if(!Number.isFinite(n)||n<spec.min||n>spec.max||spec.integer&&!Number.isSafeInteger(n))throw Error(spec.label+" 입력 범위 또는 형식이 잘못되었습니다.");
  return n;
}
function money(n,label){
  if(!Number.isFinite(n)||Math.abs(n)>MAX_KRW)throw Error(label+" 계산값이 안전한 원화 표현 범위를 벗어납니다.");
  return n;
}
export function observationInput(input){
  const x={};
  for(const key of ["observedExposure","claims","observedLoss"])x[key]=finiteNumber(input[key],FIELD_SPECS[key]);
  if(x.claims===0&&x.observedLoss!==0)throw Error("사고 건수가 0일 때 관측 손해액은 0이어야 합니다.");
  return x;
}
export function validate(input){
  const x={};
  for(const key of Object.keys(FIELD_SPECS))x[key]=finiteNumber(input[key],FIELD_SPECS[key]);
  observationInput(x);
  if(x.variablePct+x.marginPct>=100)throw Error("변동비율과 여유율의 합은 100% 미만이어야 합니다.");
  if(!Array.isArray(input.cashflows)||input.cashflows.length!==5)throw Error("1~5년 말 지급액 다섯 개를 입력하세요.");
  x.cashflows=input.cashflows.map((n,i)=>finiteNumber(n,{min:0,max:MAX_KRW,integer:true,label:i+1+"년 말 지급액"}));
  if(!["demo","assumption","aggregate"].includes(input.provenanceKind))throw Error("자료 유형을 선택하세요.");
  x.provenanceKind=input.provenanceKind;
  x.provenance=String(input.provenance??"").trim();x.period=String(input.period??"").trim();
  if(x.provenance.length>180||x.period.length>80)throw Error("출처·기간 메모가 너무 깁니다.");
  if(x.provenanceKind==="aggregate"&&(!x.provenance||!x.period))throw Error("사용자 집계자료는 출처명과 관측기간을 기록하세요.");
  // Do not let edited values retain a misleading exact-demo label.
  if(x.provenanceKind==="demo"&&(Object.keys(FIELD_SPECS).some(k=>x[k]!==DEMO[k])||x.cashflows.some((v,i)=>v!==DEMO.cashflows[i])||x.provenance!==DEMO.provenance||x.period!==DEMO.period))throw Error("예시와 값이 다릅니다. 가정값 또는 사용자 집계자료로 표시하세요.");
  return x;
}
export function observed(x){
  const frequency=x.claims/x.observedExposure,severity=x.claims?money(x.observedLoss/x.claims,"관측 건당 손해액"):null;
  const se=x.claims>=30?Math.sqrt(x.claims)/x.observedExposure:null;
  return {frequency,severity,lossPerExposure:money(x.observedLoss/x.observedExposure,"관측 노출단위당 손해액"),
    poisson95:se===null?null:{low:Math.max(0,frequency-1.96*se),high:frequency+1.96*se,se}};
}
export function premium(x,frequency=x.frequency,severity=x.severity){
  const expectedClaims=x.plannedExposure*frequency,
    expectedLoss=money(expectedClaims*severity,"기대손해"),
    gross=money((expectedLoss+x.fixedExpense)/(1-(x.variablePct+x.marginPct)/100),"시나리오 총재원"),
    perExposure=money(gross/x.plannedExposure,"시나리오 노출단위당 재원");
  const variableExpense=gross*x.variablePct/100,margin=gross*x.marginPct/100;
  return {expectedClaims,expectedLoss,gross,perExposure,fixedExpense:x.fixedExpense,variableExpense,margin,
    lossRatio:gross===0?null:expectedLoss/gross,totalExpenseRatio:gross===0?null:(x.fixedExpense+variableExpense)/gross};
}
export function discounted(cashflows,ratePct,multiplier=1){
  const r=ratePct/100;if(!Number.isFinite(r)||r<=-1||!Number.isFinite(multiplier)||multiplier<0)throw Error("할인율 또는 현금흐름 배수 오류");
  const rows=cashflows.map((baseAmount,i)=>{
    const amount=money(baseAmount*multiplier,"연도별 지급액"),
      factor=(1+r)**-(i+1),pv=money(amount*factor,"연도별 현재가치");
    return {year:i+1,amount,factor,pv};
  });
  return {ratePct,multiplier,rows,nominal:money(rows.reduce((s,x)=>s+x.amount,0),"명목지급액 합계"),pv:money(rows.reduce((s,x)=>s+x.pv,0),"현재가치 합계")};
}
export function calculate(input){
  const x=validate(input),base=premium(x),f=x.frequencyShock/100,s=x.severityShock/100;
  const premiumStress=[
    {id:"base",name:"기준",frequency:x.frequency,severity:x.severity},
    {id:"frequency",name:"빈도 상승",frequency:x.frequency*(1+f),severity:x.severity},
    {id:"severity",name:"심도 상승",frequency:x.frequency,severity:x.severity*(1+s)},
    {id:"lower",name:"동시 하락",frequency:x.frequency*(1-f),severity:x.severity*(1-s)},
    {id:"higher",name:"동시 상승",frequency:x.frequency*(1+f),severity:x.severity*(1+s)}
  ].map(z=>({...z,...premium(x,z.frequency,z.severity)}));
  const pvBase=discounted(x.cashflows,x.discountPct),cf=1+x.cashflowShock/100;
  const cashStress=[
    {id:"base",name:"기준",rate:x.discountPct,multiplier:1},
    {id:"lower_rate",name:"할인율 하락",rate:x.discountPct-x.rateShock,multiplier:1},
    {id:"higher_rate",name:"할인율 상승",rate:x.discountPct+x.rateShock,multiplier:1},
    {id:"higher_cash",name:"지급액 상승",rate:x.discountPct,multiplier:cf},
    {id:"both",name:"할인율 하락 + 지급액 상승",rate:x.discountPct-x.rateShock,multiplier:cf}
  ].map(z=>({...z,...discounted(x.cashflows,z.rate,z.multiplier)}));
  return {version:VERSION,input:x,observed:observed(x),premium:base,premiumStress,pv:pvBase,cashStress};
}
export const REVIEW_STATES=Object.freeze(["unknown","evidence","not_applicable","question"]);
export function reviewRecords(items,provided){
  return items.map(item=>{
    const x=provided[item.id]||{},status=REVIEW_STATES.includes(x.status)?x.status:"unknown",note=String(x.note??"").trim().slice(0,500);
    return {...item,status,note,documented:((status==="evidence"||status==="not_applicable")&&note.length>0)};
  });
}
export function auditExport(result,items,provided,generatedAt=new Date().toISOString()){
  return {
    schema:"actuarial-workbench/1",generatedAt,legalSourceCheckedOn:SOURCE_CHECK_DATE,
    limitations:[
      "포트폴리오 단위 교육·검토용 가정, 법률 자문 및 인수/요율 승인 아님",
      "개인별 보험료·보험금·신용 판단 불가",
      "단순 지급액 현재가치는 법정 책임준비금·K-IFRS 1117·K-ICS 산출 아님",
      "가정의 신뢰도·자료 품질·계약구조 및 최신 규정은 자격 있는 전문가가 별도 확인"
    ],
    units:{exposure:"policy-year or consistent annual exposure unit",frequency:"claims/exposure; not probability",severity:"KRW/claim",amounts:"KRW",rates:"percentage",cashflow:"year-end"},
    formulas:{frequency:"claims / observedExposure",severity:"observedLoss / claims (undefined at zero claims)",expectedLoss:"plannedExposure * assumedFrequency * assumedSeverity",grossScenario:"(expectedLoss + fixedExpense) / (1 - variablePct/100 - marginPct/100)",cashflowPV:"sum(payment_t / (1+discountPct/100)^t), t=1..5"},
    result,reviews:reviewRecords(items,provided),legalDecision:"none; statuses are user evidence annotations only"
  };
}
