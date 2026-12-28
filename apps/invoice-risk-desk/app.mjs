import {date,iso,loadInvoices,issueScores,aging,evaluate,demoCSV,exportAging} from "./core.mjs";
const $=s=>document.querySelector(s), fmt=new Intl.NumberFormat("ko-KR"), money=n=>fmt.format(n)+"원",pct=n=>n===null?"보류":(n*100).toFixed(1)+"%";
let raw="",name="",currentRows=[],loadSequence=0;
const now=new Date();$("#asof").value=[now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=String(text);if(cls)n.className=cls;return n;}
function metric(parent,label,value){const x=el("div",undefined,"metric");x.append(el("span",label),el("strong",value));parent.append(x);}
function tableRow(tbody,values){const tr=el("tr");for(const v of values)tr.append(el("td",v));tbody.append(tr);}
function download(text,name){const a=el("a"),url=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function clearResult(){currentRows=[];$("#results").hidden=true;$("#kpis").replaceChildren();$("#buckets").replaceChildren();$("#holdout").replaceChildren();$("#bins tbody").replaceChildren();$("#detail tbody").replaceChildren();}
function run(){
  clearResult();$("#error").textContent="";
  try{
    if(!raw)throw Error("먼저 CSV 파일이나 가상 예제를 불러오세요.");
    const inv=loadInvoices(raw),asOf=date($("#asof").value);
    if($("#fp").value===""||$("#fn").value==="")throw Error("오류 비용 두 값을 입력하세요.");
    const scores=issueScores(inv,asOf),a=aging(scores,asOf),e=evaluate(scores,asOf,Number($("#fp").value),Number($("#fn").value));
    if(!scores.length)throw Error("기준일까지 발행된 인보이스가 없습니다.");
    const k=$("#kpis");
    metric(k,"미결제 총액",money(a.total));metric(k,"만기 경과 총액",money(a.overdue));metric(k,"미결제 건수",fmt.format(a.rows.length)+"건");
    for(const [bucket,amount] of Object.entries(a.groups)){
      const row=el("div",undefined,"bar-row"),track=el("progress",undefined,"track");track.max=a.total||1;track.value=amount;row.append(el("span",bucket),track,el("strong",money(amount)));$("#buckets").append(row);
    }
    const h=$("#holdout");
    h.append(el("p",`후반 30% 발행일: ${iso(e.cutoff)}부터 · 성숙 평가 후보 ${e.candidates}건 중 추정 가능 ${e.n}건 · 고정 비용비 임계값 ${pct(e.threshold)}`));
    if(e.insufficient){h.append(el("p","평가 보류: 추정 가능한 성숙 표본 20건 이상 및 두 라벨이 필요합니다. 예측 성능이나 비용 절감을 해석하지 마세요.","notice"));}
    else{
      const grid=el("div",undefined,"kpis");
      metric(grid,"Brier 점수 (거래처 / 전체 과거율)",e.brier.toFixed(4)+" / "+e.priorBrier.toFixed(4));metric(grid,"해당 가정의 모델 오류 비용",money(e.modelCost));metric(grid,"항상 검토 / 전혀 안 함",money(e.alwaysCost)+" / "+money(e.neverCost));h.append(grid);
      h.append(el("p",`혼동 행렬: 실제 지연/검토 ${e.tp} · 실제 정상/미검토 ${e.tn} · 불필요 검토 ${e.fp} · 놓친 지연 ${e.fn}`));
    }
    for(const b of e.bins)tableRow($("#bins tbody"),[`${Math.round(b.lo*100)}–${Math.round(b.hi*100)}%`,b.n,b.n?pct(b.sumP/b.n):"—",b.n?pct(b.sumY/b.n):"—"]);
    currentRows=a.rows;
    for(const x of a.rows.slice(0,200))tableRow($("#detail tbody"),[x.id,x.buyer,iso(x.due),fmt.format(x.amount),x.days,x.lateWeekdays,pct(x.prob),x.buyerN]);
    $("#row-caption").textContent=`총 ${a.rows.length}건 · 화면 최대 200건, CSV 전체`;
    $("#source").textContent=`${name} · 전체 ${inv.length}건 / 기준일까지 발행 ${scores.length}건 / 미래 발행 제외 ${inv.length-scores.length}건`;
    $("#results").hidden=false;
  }catch(e){$("#error").textContent=e.message;}
}
$("#file").addEventListener("change",async e=>{
  const seq=++loadSequence;raw="";name="";clearResult();$("#error").textContent="";$("#source").textContent="데이터 없음";
  const file=e.target.files[0];if(!file)return;
  if(file.size>20*1024*1024){$("#error").textContent="파일은 최대 20MB입니다.";return;}
  try{const bytes=await file.arrayBuffer();const decoded=new TextDecoder("utf-8",{fatal:true}).decode(bytes);if(seq!==loadSequence)return;raw=decoded;name=file.name+" (사용자 파일)";$("#source").textContent=name;run();}catch{if(seq===loadSequence)$("#error").textContent="UTF-8 CSV 파일을 읽을 수 없습니다.";}
});
$("#demo").addEventListener("click",()=>{loadSequence++;raw=demoCSV();name="가상 합성 예제 (실제 데이터 아님)";$("#file").value="";$("#asof").value="2025-12-31";run();});
$("#sample").addEventListener("click",()=>download("\uFEFF"+demoCSV(),"invoice-demo-synthetic.csv"));
$("#clear").addEventListener("click",()=>{loadSequence++;raw="";name="";$("#file").value="";$("#source").textContent="데이터를 불러오세요.";$("#error").textContent="";clearResult();});
$("#run").addEventListener("click",run);
$("#export").addEventListener("click",()=>download(exportAging(currentRows),"invoice-aging.csv"));
try{const t=localStorage.getItem("ohg-theme");if(["light","dark"].includes(t))document.documentElement.dataset.theme=t;}catch{}
$("#theme").addEventListener("click",()=>{const old=document.documentElement.dataset.theme||(matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light"),next=old==="dark"?"light":"dark";document.documentElement.dataset.theme=next;try{localStorage.setItem("ohg-theme",next);}catch{}});
