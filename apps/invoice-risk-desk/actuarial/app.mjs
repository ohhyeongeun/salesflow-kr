import {DEMO,FIELD_SPECS,SOURCE_CHECK_DATE,calculate,observationInput,observed,reviewRecords,auditExport} from "./core.mjs";
import {LEGAL_ITEMS} from "./legal.mjs";
const $=s=>document.querySelector(s),fmt=new Intl.NumberFormat("ko-KR",{maximumFractionDigits:2}),krw=new Intl.NumberFormat("ko-KR",{maximumFractionDigits:0}),
  ratio=n=>n===null?"산출 불가":(n*100).toFixed(2)+"%",percent=n=>fmt.format(n)+"%",
  amount=n=>n===null?"산출 불가":krw.format(n)+"원",number=n=>n===null?"산출 불가":fmt.format(n),
  freq=n=>n===null?"산출 불가":new Intl.NumberFormat("ko-KR",{maximumFractionDigits:6}).format(n);
let latest=null;
const evidence={};
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=String(text);if(cls)n.className=cls;return n;}
function metric(parent,label,value){const box=el("div",undefined,"metric");box.append(el("span",label),el("strong",value));parent.append(box);}
function tableRow(selector,values){const tr=el("tr");for(const v of values)tr.append(el("td",v));$(selector).append(tr);}
function read(){
  const data=Object.fromEntries(Object.keys(FIELD_SPECS).map(key=>[key,$("#"+key).value]));
  data.cashflows=Array.from({length:5},(_,i)=>$("#cash"+(i+1)).value);
  for(const key of ["provenanceKind","provenance","period"])data[key]=$("#"+key).value;
  return data;
}
function fill(data){
  for(const key of [...Object.keys(FIELD_SPECS),"provenanceKind","provenance","period"])$("#"+key).value=data[key]??"";
  for(let i=0;i<5;i++)$("#cash"+(i+1)).value=data.cashflows?.[i]??"";
}
function markDirty(msg="입력이 변경되었습니다. 다시 계산한 뒤 내보낼 수 있습니다."){
  latest=null;$("#export").disabled=true;
  for(const id of ["#obs-results","#prem-results","#pv-results"])$(id).hidden=true;
  $("#error").textContent="";$("#status").textContent=msg;$("#status-top").textContent=msg;
}
function showError(err){
  markDirty("");
  $("#error").textContent=err.message;
  $("#status-top").textContent=err.message;
  $("#status-top").classList.add("error");
}
function reportStatus(msg){
  $("#status").textContent=msg;$("#status-top").textContent=msg;$("#status-top").classList.remove("error");
}
function render(result){
  for(const id of ["#obs-kpis","#prem-kpis","#pv-kpis","#premium-table tbody","#pv-table tbody","#pv-stress-table tbody"])$(id).replaceChildren();
  const x=result.input,o=result.observed,p=result.premium,v=result.pv;
  metric($("#obs-kpis"),"관측 건수빈도 (건/노출)",freq(o.frequency));
  metric($("#obs-kpis"),"관측 건당 손해",amount(o.severity));
  metric($("#obs-kpis"),"관측 노출단위당 손해",amount(o.lossPerExposure));
  $("#frequency-interval").textContent=o.poisson95?
    `독립·동질 Poisson 가정의 빈도 근사 95% 구간: ${freq(o.poisson95.low)} ~ ${freq(o.poisson95.high)}건/노출. 실제 과산포·집단 차이·심도 불확실성은 반영하지 않습니다.`:
    "사고 건수 30건 미만: Poisson 정규근사 구간을 표시하지 않습니다. 관측 빈도 0도 위험이 없음을 입증하지 않습니다.";
  metric($("#prem-kpis"),"기대 사고 건수 / 기대손해",number(p.expectedClaims)+"건 / "+amount(p.expectedLoss));
  metric($("#prem-kpis"),"연간 가정 총재원",amount(p.gross));
  metric($("#prem-kpis"),"노출단위당 가정 재원",amount(p.perExposure));
  $("#prem-composition").textContent=`손해 비중 ${ratio(p.lossRatio)} · 고정비 ${amount(p.fixedExpense)} · 변동비 ${amount(p.variableExpense)} · 가정 여유 ${amount(p.margin)}. 실제 요율 승인 기준 아님.`;
  for(const s of result.premiumStress)tableRow("#premium-table tbody",[s.name,number(s.expectedClaims),krw.format(s.expectedLoss),krw.format(s.gross),krw.format(s.perExposure)]);
  metric($("#pv-kpis"),"명목 지급액 합계",amount(v.nominal));
  metric($("#pv-kpis"),"단순 지급액 현재가치",amount(v.pv));
  metric($("#pv-kpis"),"명목 합계 − 현재가치",amount(v.nominal-v.pv));
  for(const s of v.rows)tableRow("#pv-table tbody",[s.year+"년 말",krw.format(s.amount),s.factor.toFixed(6),krw.format(s.pv)]);
  for(const s of result.cashStress)tableRow("#pv-stress-table tbody",[s.name,percent(s.ratePct),number(s.multiplier)+"배",krw.format(s.pv),krw.format(s.pv-v.pv)]);
  for(const id of ["#obs-results","#prem-results","#pv-results"])$(id).hidden=false;
  const labels={demo:"합성 예제",assumption:"사용자 가정",aggregate:"사용자 제공 집계자료 (품질·출처 미검증)"};
  reportStatus("계산 완료 · "+labels[x.provenanceKind]+" · 법정 적립/요율 검증 결과가 아닙니다.");
}
function run(){
  markDirty("");
  try{const result=calculate(read());latest=result;render(result);$("#export").disabled=false;}
  catch(err){showError(err);}
}
function changed(event){
  const key=event.target.id;
  if($("#provenanceKind").value==="demo"&&key!=="provenanceKind"){
    $("#provenanceKind").value="assumption";
    if(key!=="provenance")$("#provenance").value="";
    if(key!=="period")$("#period").value="";
  }else if(key==="provenanceKind"&&$("#provenanceKind").value!=="demo"){
    if($("#provenance").value===DEMO.provenance)$("#provenance").value="";
    if($("#period").value===DEMO.period)$("#period").value="";
  }
  markDirty();$("#status-top").classList.remove("error");
}
function transferObserved(){
  try{
    const o=observed(observationInput(read()));
    if(o.severity===null)throw Error("관측 사고가 0건: 건당 손해를 추정할 수 없습니다. 독립 가정을 검토하세요.");
    if(o.frequency>FIELD_SPECS.frequency.max||o.severity>FIELD_SPECS.severity.max)throw Error("관측 빈도 또는 심도가 지원 범위를 넘습니다. 입력 단위를 다시 검토하세요.");
    $("#frequency").value=String(o.frequency);$("#severity").value=String(o.severity);
    if($("#provenanceKind").value==="demo"&&(o.frequency!==DEMO.frequency||o.severity!==DEMO.severity))$("#provenanceKind").value="assumption";
    markDirty("관측값을 계획 가정으로 복사했습니다. 일반화 가능성은 검토가 필요합니다.");
    $("#status-top").classList.remove("error");
  }catch(err){showError(err);}
}
const statuses={unknown:"미검토",evidence:"증빙 확보 표시",not_applicable:"해당 없음 가정 (근거 필요)",question:"전문가 질의 필요"};
const badges={statute:"법률상 의무/원칙",conditional:"적용대상별 법정 검증",regulation:"감독규정",method:"추가 일반 검토"};
function external(url,label){
  const link=el("a",label);link.href=url;link.target="_blank";link.rel="noopener noreferrer";return link;
}
function renderReviews(){
  $("#legal-items").replaceChildren();
  for(const item of LEGAL_ITEMS){
    const card=el("article",undefined,"review-card");card.append(el("span",badges[item.type],"review-badge"),el("h3",item.title),el("p",item.rule),el("p","확인할 증빙: "+item.evidence,"muted"));
    const source=el("p",item.article+" · "+item.version,"muted");
    if(item.url)source.append(el("br"),external(item.url,"공식 원문 보기"));
    if(item.relatedUrl)source.append(el("br"),external(item.relatedUrl,item.related));
    card.append(source);
    const controls=el("div",undefined,"review-fields"),stateLabel=el("label","사용자 검토 표시"),state=el("select");
    state.id="review-"+item.id;state.setAttribute("aria-label",item.title+" 검토 표시");
    for(const [key,value] of Object.entries(statuses)){const option=el("option",value);option.value=key;state.append(option);}
    state.value=evidence[item.id]?.status||"unknown";stateLabel.append(state);
    const noteLabel=el("label","증빙 위치·근거 메모 (500자 이내)"),note=el("textarea");
    note.id="note-"+item.id;note.setAttribute("aria-label",item.title+" 증빙 메모");note.maxLength=500;note.placeholder="문서 번호나 공개 링크 등 비민감 정보만";note.value=evidence[item.id]?.note||"";noteLabel.append(note);
    const sub=el("p",undefined,"review-status");sub.id="status-"+item.id;
    const update=()=>{evidence[item.id]={status:state.value,note:note.value};updateReviewSummary();};
    state.addEventListener("change",update);note.addEventListener("input",update);
    controls.append(stateLabel,noteLabel);card.append(controls,sub);$("#legal-items").append(card);
  }
  updateReviewSummary();
}
function updateReviewSummary(){
  const records=reviewRecords(LEGAL_ITEMS,evidence);
  for(const rec of records){
    $("#status-"+rec.id).textContent=rec.documented?"메모와 사용자 표시를 기록했습니다. 법률적 적정성 판단이 아닙니다.":
      rec.status==="evidence"||rec.status==="not_applicable"?"근거 메모가 필요합니다. (증빙 기록 미완료)":rec.status==="question"?"전문가 확인 필요":"미검토";
  }
  $("#review-summary").textContent=`전체 ${records.length}개 항목 · 증빙/해당 없음 근거 메모가 있는 기록 ${records.filter(r=>r.documented).length}개 · 나머지 ${records.filter(r=>!r.documented).length}개. 법령 준수율이나 통과 점수가 아닙니다.`;
}
function exportAudit(){
  if(!latest)return;
  const report=auditExport(latest,LEGAL_ITEMS,evidence),blob=new Blob([JSON.stringify(report,null,2)],{type:"application/json;charset=utf-8"});
  const a=document.createElement("a"),url=URL.createObjectURL(blob);a.href=url;a.download="actuarial-review-"+new Date().toISOString().slice(0,10)+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
for(const field of document.querySelectorAll("[data-input]"))field.addEventListener("input",changed);
$("#run").addEventListener("click",run);$("#run-top").addEventListener("click",run);$("#observed-to-planning").addEventListener("click",transferObserved);
$("#demo").addEventListener("click",()=>{fill(DEMO);run();});
$("#clear").addEventListener("click",()=>{fill({provenanceKind:"assumption"});for(const key of Object.keys(evidence))delete evidence[key];renderReviews();markDirty("입력·검토 메모를 지웠습니다.");$("#status-top").classList.remove("error");});
$("#export").addEventListener("click",exportAudit);
try{const t=localStorage.getItem("ohg-theme");if(["light","dark"].includes(t))document.documentElement.dataset.theme=t;}catch{}
$("#theme").addEventListener("click",()=>{const old=document.documentElement.dataset.theme||(matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light"),next=old==="dark"?"light":"dark";document.documentElement.dataset.theme=next;try{localStorage.setItem("ohg-theme",next);}catch{}});
renderReviews();fill(DEMO);run();
