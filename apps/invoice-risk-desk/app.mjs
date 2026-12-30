import {date,iso,loadInvoices,issueScores,aging,compareModels,buyerExposure,manualQueue,FEATURE_NAMES,demoCSV,exportAging} from "./core.mjs?v=3";
const $=s=>document.querySelector(s), fmt=new Intl.NumberFormat("ko-KR"), money=n=>fmt.format(n)+"원",pct=n=>n===null?"보류":(n*100).toFixed(1)+"%";
let raw="",name="",currentRows=[],filteredRows=[],threshold=.5,loadSequence=0,sourceKind=null,applied=null;
const now=new Date();$("#asof").value=[now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=String(text);if(cls)n.className=cls;return n;}
function metric(parent,label,value){const x=el("div",undefined,"metric");x.append(el("span",label),el("strong",value));parent.append(x);}
function tableRow(tbody,values){const tr=el("tr");for(const v of values)tr.append(el("td",v));tbody.append(tr);}
function download(text,name,type="text/csv;charset=utf-8"){const a=el("a"),url=URL.createObjectURL(new Blob([text],{type}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function controls(){return {asOf:$("#asof").value,fp:$("#fp").value,fn:$("#fn").value};}
function fresh(){const p=controls();return applied!==null&&applied.controls.asOf===p.asOf&&applied.controls.fp===p.fp&&applied.controls.fn===p.fn;}
function refreshExports(){
  const ok=fresh();
  $("#export").disabled=!ok||!filteredRows.length;
  $("#export-all").disabled=!ok||!currentRows.length;
  $("#export-audit").disabled=!ok;
  $("#stale").hidden=applied===null||ok;
}
function clearResult(){
  applied=null;currentRows=[];filteredRows=[];$("#results").hidden=true;$("#comparison").hidden=true;$("#coefficients").hidden=true;$("#calibration-wrap").hidden=true;
  for(const selector of ["#kpis","#buckets","#holdout","#bins tbody","#detail tbody","#models tbody","#buyers tbody","#sensitivity thead","#sensitivity tbody","#weights tbody"])$(selector).replaceChildren();
  for(const selector of ["#concentration","#train-info","#coefficient-info","#compare-note","#queue-summary","#row-caption"])$(selector).textContent="";
  $("#applied").textContent="";refreshExports();
}
function resetFilters(){$("#queue-mode").value="all";$("#buyer-filter").value="";$("#queue-sort").value="days";}
function renderQueue(){
  filteredRows=manualQueue(currentRows,{mode:$("#queue-mode").value,buyer:$("#buyer-filter").value,sort:$("#queue-sort").value,threshold});
  $("#detail tbody").replaceChildren();
  for(const x of filteredRows.slice(0,200))tableRow($("#detail tbody"),[x.id,x.buyer,iso(x.due),fmt.format(x.amount),x.days,x.lateWeekdays,pct(x.prob),pct(x.logistic),x.buyerN,fmt.format(x.balance)]);
  $("#row-caption").textContent=`필터 ${filteredRows.length}건 / 전체 ${currentRows.length}건 · 화면 최대 200건, CSV는 선택 필터 전체`;
  $("#queue-summary").textContent=`선택 미결제 ${money(filteredRows.reduce((s,x)=>s+x.amount,0))} · 적용된 확인 임계값 ${pct(threshold)}`;
  refreshExports();
}
function renderComparison(c){
  const {base:e,model:m}=c,h=$("#holdout");
  h.append(el("p",`후반 30% 발행일: ${iso(e.cutoff)}부터 · 성숙 평가 후보 ${e.candidates}건 중 추정 가능 ${e.n}건 · 고정 비용비 임계값 ${pct(e.threshold)}`));
  h.append(el("p",`평가 표본 ${c.testN}건 (${c.buyers}개 거래처) · 지연 ${c.positive}건 / 비지연 ${c.testN-c.positive}건 · 관측 지연율 ${c.testN?pct(c.positive/c.testN):"—"}`,"muted"));
  const info=`훈련 가능 ${m.n}건 (지연 ${m.positives}건) · 분할일 ${iso(e.cutoff)} 이전 성숙만 사용`;
  h.append(el("p",m.ready?info:info+" · 로지스틱 보류: "+m.reason,"muted"));
  if(e.insufficient){h.append(el("p","평가 보류: 추정 가능한 성숙 표본 20건 이상 및 두 라벨이 필요합니다. 예측 성능이나 비용 절감을 해석하지 마세요.","notice"));return;}
  const grid=el("div",undefined,"kpis");
  metric(grid,"Brier 점수 (거래처 / 전체 과거율)",e.brier.toFixed(4)+" / "+e.priorBrier.toFixed(4));metric(grid,"거래처 평활율의 가정 오류 비용",money(e.modelCost));metric(grid,"항상 검토 / 전혀 안 함",money(e.alwaysCost)+" / "+money(e.neverCost));h.append(grid);
  h.append(el("p",`거래처 평활율 혼동 행렬: 실제 지연/검토 ${e.tp} · 실제 정상/미검토 ${e.tn} · 불필요 검토 ${e.fp} · 놓친 지연 ${e.fn}`));
  $("#comparison").hidden=false;$("#calibration-wrap").hidden=false;
  if(m.ready){
    const old=c.metrics.find(v=>v.key==="prob"),next=c.metrics.find(v=>v.key==="logistic");
    $("#compare-note").textContent=`이번 평가 표본에서 기존 평활율 대비 고정 로지스틱: AUC ${old.auc.toFixed(4)} → ${next.auc.toFixed(4)}, Brier ${old.brier.toFixed(4)} → ${next.brier.toFixed(4)}, 가정 오류 비용 ${money(old.cost)} → ${money(next.cost)}. 자동 모형 변경 없음.`;
  }
  $("#train-info").textContent=m.ready?"계수 7개와 절편 고정. 모든 모형은 동일 평가 행으로 비교합니다.":"로지스틱은 표본 부족으로 제외. 평활 모형만 비교합니다.";
  for(const v of c.metrics)tableRow($("#models tbody"),[v.name,v.brier.toFixed(4),v.auc===null?"—":v.auc.toFixed(4),pct(v.precision),pct(v.recall),v.review,money(v.cost)]);
  const head=el("tr");for(const x of ["임계값",...c.metrics.map(v=>v.name),"항상 검토","전혀 안 함"])head.append(el("th",x));$("#sensitivity thead").append(head);
  for(const x of c.costGrid)tableRow($("#sensitivity tbody"),[pct(x.threshold),...x.metrics.map(v=>money(v.cost)),money(e.alwaysCost),money(e.neverCost)]);
  if(m.ready){
    $("#coefficients").hidden=false;$("#coefficient-info").textContent=`고정 L2 ${m.lambda}, 반복 ${m.iterations}, 학습률 ${m.lr}. 표준화는 훈련 자료만 사용하며 표준 점수는 ±8로 제한합니다.`;
    tableRow($("#weights tbody"),["절편",m.bias.toFixed(4)]);m.weight.forEach((w,j)=>tableRow($("#weights tbody"),[FEATURE_NAMES[j],w.toFixed(4)]));
  }
  for(const b of e.bins)tableRow($("#bins tbody"),[`${Math.round(b.lo*100)}–${Math.round(b.hi*100)}%`,b.n,b.n?pct(b.sumP/b.n):"—",b.n?pct(b.sumY/b.n):"—"]);
}
function run(){
  clearResult();$("#error").textContent="";
  try{
    if(!raw)throw Error("먼저 CSV 파일이나 가상 예제를 불러오세요.");
    const inv=loadInvoices(raw),asOf=date($("#asof").value);
    if($("#fp").value===""||$("#fn").value==="")throw Error("오류 비용 두 값을 입력하세요.");
    const scores=issueScores(inv,asOf),fpCost=Number($("#fp").value),fnCost=Number($("#fn").value);
    if(!scores.length)throw Error("기준일까지 발행된 인보이스가 없습니다.");
    const c=compareModels(scores,asOf,fpCost,fnCost),a=aging(c.scored,asOf);
    threshold=c.base.threshold;
    applied={controls:controls(),source_kind:sourceKind,as_of:iso(asOf),fp_cost_krw:fpCost,fn_cost_krw:fnCost,threshold,input_rows:inv.length,issued_rows:scores.length,unpaid_rows:a.rows.length,unpaid_amount_krw:a.total};
    $("#applied").textContent=`적용 기준일 ${applied.as_of} · ${sourceKind==="synthetic_demo"?"가상 예제 (실제 데이터 아님)":"사용자 CSV"} · 불필요 검토 ${money(fpCost)} / 놓친 검토 ${money(fnCost)} · 임계값 ${pct(threshold)}`;
    const k=$("#kpis");
    metric(k,"미결제 총액",money(a.total));metric(k,"만기 경과 총액",money(a.overdue));metric(k,"미결제 건수",fmt.format(a.rows.length)+"건");
    for(const [bucket,amount] of Object.entries(a.groups)){
      const row=el("div",undefined,"bar-row"),track=el("progress",undefined,"track");track.max=a.total||1;track.value=amount;row.append(el("span",bucket),track,el("strong",money(amount)));$("#buckets").append(row);
    }
    const ex=buyerExposure(a.rows);$("#concentration").textContent=`거래처 ${ex.buyers.length}곳 · 상위 3곳의 미결제 잔액 비중 ${pct(ex.top3Share)}`;
    for(const b of ex.buyers.slice(0,10))tableRow($("#buyers tbody"),[b.buyer,b.n,fmt.format(b.total),fmt.format(b.overdue),fmt.format(b.late6),pct(ex.total?b.total/ex.total:0)]);
    renderComparison(c);
    currentRows=a.rows.map(x=>({...x,logistic:c.insufficient?null:x.logistic}));renderQueue();
    $("#source").textContent=`${name} · 전체 ${inv.length}건 / 기준일까지 발행 ${scores.length}건 / 미래 발행 제외 ${inv.length-scores.length}건`;
    $("#results").hidden=false;
  }catch(e){clearResult();$("#error").textContent=e.message;}
}
$("#file").addEventListener("change",async e=>{
  const seq=++loadSequence;raw="";name="";sourceKind=null;resetFilters();clearResult();$("#error").textContent="";$("#source").textContent="데이터 없음";
  const file=e.target.files[0];if(!file)return;
  if(file.size>20*1024*1024){$("#error").textContent="파일은 최대 20MB입니다.";return;}
  try{const bytes=await file.arrayBuffer();const decoded=new TextDecoder("utf-8",{fatal:true}).decode(bytes);if(seq!==loadSequence)return;raw=decoded;sourceKind="user_csv";name=file.name+" (사용자 파일)";$("#source").textContent=name;run();}catch{if(seq===loadSequence)$("#error").textContent="UTF-8 CSV 파일을 읽을 수 없습니다.";}
});
$("#demo").addEventListener("click",()=>{loadSequence++;resetFilters();raw=demoCSV();sourceKind="synthetic_demo";name="가상 합성 예제 (실제 데이터 아님)";$("#file").value="";$("#asof").value="2025-12-31";run();});
$("#sample").addEventListener("click",()=>download("\uFEFF"+demoCSV(),"invoice-demo-synthetic.csv"));
$("#clear").addEventListener("click",()=>{loadSequence++;raw="";name="";sourceKind=null;resetFilters();$("#file").value="";$("#source").textContent="데이터를 불러오세요.";$("#error").textContent="";clearResult();});
$("#run").addEventListener("click",run);
function exportName(kind,extension){return `invoice-aging-${applied.source_kind}-${applied.as_of}-${kind}.${extension}`;}
$("#export").addEventListener("click",()=>{if(fresh()&&filteredRows.length)download(exportAging(filteredRows),exportName("filtered","csv"));});
$("#export-all").addEventListener("click",()=>{if(fresh()&&currentRows.length)download(exportAging(currentRows),exportName("all","csv"));});
$("#export-audit").addEventListener("click",()=>{
  if(!fresh())return;
  const {controls,...snapshot}=applied;
  const record={schema:"invoice-risk-desk.audit.v1",...snapshot,late_rule:"more than 5 weekdays (Mon-Fri, no holidays)",estimate:"issue-time buyer-smoothed historical rate; not conditional future risk",filter:{mode:$("#queue-mode").value,buyer_query:$("#buyer-filter").value,sort:$("#queue-sort").value},filtered_rows:filteredRows.length,filtered_amount_krw:filteredRows.reduce((s,x)=>s+x.amount,0),exported_at:new Date().toISOString()};
  download(JSON.stringify(record,null,2)+"\n",exportName("audit","json"),"application/json;charset=utf-8");
});
for(const id of ["#asof","#fp","#fn"])for(const event of ["input","change"])$(id).addEventListener(event,refreshExports);
refreshExports();
for(const id of ["#queue-mode","#queue-sort"])$(id).addEventListener("change",renderQueue);
$("#buyer-filter").addEventListener("input",renderQueue);
try{const t=localStorage.getItem("ohg-theme");if(["light","dark"].includes(t))document.documentElement.dataset.theme=t;}catch{}
$("#theme").addEventListener("click",()=>{const old=document.documentElement.dataset.theme||(matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light"),next=old==="dark"?"light":"dark";document.documentElement.dataset.theme=next;try{localStorage.setItem("ohg-theme",next);}catch{}});
