export const DAY = 86400000;
const FIELDS = ["invoice_id","buyer_id","issued","due","amount_krw","paid"];
export const date = s => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw Error("날짜 형식: YYYY-MM-DD");
  const t = Date.parse(s+"T00:00:00Z");
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0,10)!==s || s.slice(0,4)<"1900" || s.slice(0,4)>"2100") throw Error("유효하지 않은 날짜: "+s);
  return t;
};
export const iso = t => new Date(t).toISOString().slice(0,10);
export function weekdayHorizon(t,n=6){
  while(n>0){t+=DAY; const w=new Date(t).getUTCDay(); if(w!==0&&w!==6)n--;}
  return t;
}
export function weekdaysLate(due,end){
  if(end<=due)return 0;
  const days=(end-due)/DAY, weeks=Math.floor(days/7);
  let count=weeks*5;
  for(let i=1;i<=days%7;i++){const w=new Date(due+i*DAY).getUTCDay();if(w!==0&&w!==6)count++;}
  return count;
}
// Strict RFC 4180-style CSV plus UTF-8 BOM. Multiline/quoted fields supported.
export function parseCSV(text){
  text=String(text).replace(/^\uFEFF/,"");
  const rows=[]; let row=[], field="", quoted=false, closed=false;
  const endField=()=>{row.push(field);field="";closed=false;};
  const endRow=()=>{endField();if(row.some(v=>v!==""))rows.push(row);row=[];};
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=c;continue;}
    if(closed&& ![",","\n","\r"].includes(c))throw Error("닫는 따옴표 뒤에 잘못된 문자");
    if(c==='"'){if(field!=="")throw Error("따옴표 형식 오류");quoted=true;}
    else if(c===",")endField();
    else if(c==="\r"||c==="\n"){if(c==="\r"&&text[i+1]==="\n")i++;endRow();}
    else field+=c;
  }
  if(quoted)throw Error("닫히지 않은 따옴표");
  if(row.length||field||closed)endRow();
  return rows;
}
export function loadInvoices(text){
  const rows=parseCSV(text);
  if(rows.length<2)throw Error("헤더와 1개 이상의 인보이스 필요");
  if(rows.length>50001)throw Error("최대 50,000건");
  const head=rows.shift().map(v=>v.trim());
  if(head.length!==FIELDS.length||new Set(head).size!==FIELDS.length||FIELDS.some(k=>!head.includes(k)))throw Error("필수 열: "+FIELDS.join(", "));
  let total=0;const ids=new Set();
  return rows.map((r,i)=>{
    try{
      if(r.length!==head.length)throw Error("열 개수 오류");
      const val=Object.fromEntries(head.map((k,j)=>[k,r[j].trim()]));
      const id=val.invoice_id,buyer=val.buyer_id;
      if(!id||!buyer||id.length>100||buyer.length>100||ids.has(id))throw Error("누락·중복·너무 긴 ID");
      ids.add(id);
      const issued=date(val.issued),due=date(val.due),paid=val.paid?date(val.paid):null,amount=Number(val.amount_krw);
      if(issued>due||(paid!==null&&paid<issued))throw Error("발행·만기·완납일 순서 오류");
      if(!/^\d+$/.test(val.amount_krw)||!Number.isSafeInteger(amount)||amount<=0)throw Error("원화 금액은 양의 정수");
      total+=amount;
      if(!Number.isSafeInteger(total))throw Error("총액이 안전 정수 범위를 초과");
      return {id,buyer,issued,due,paid,amount,maturity:weekdayHorizon(due)};
    }catch(e){throw Error("데이터 "+(i+1)+"번째 행: "+e.message);}
  });
}
export function status(x,asOf){
  if(x.issued>asOf)return "future";
  if(x.paid!==null&&x.paid<=asOf)return "paid";
  return x.due<asOf?"overdue":"open";
}
export const matureLabel=x=>(x.paid===null||x.paid>=x.maturity)?1:0;
// At each issue date, only outcomes whose sixth weekday passed STRICTLY earlier
// are permitted. Even a payment made later cannot change its historical label.
export const FEATURE_NAMES=["전체 과거율","거래처 과거율","최근 5건 성숙 지연율","로그 금액","결제 기한(일)","로그 과거 미결제 금액","로그 거래처 성숙 건수"];
export function issueScores(invoices,asOf){
  const issue=invoices.filter(x=>x.issued<=asOf).sort((a,b)=>a.issued-b.issued);
  const events=[...issue].sort((a,b)=>a.maturity-b.maturity||a.issued-b.issued||(a.id<b.id?-1:a.id>b.id?1:0));
  const payments=issue.filter(x=>x.paid!==null).sort((a,b)=>a.paid-b.paid);
  const buyerStats=new Map(),outstanding=new Map(),results=[]; let j=0,k=0,n=0,late=0;
  // Group issue dates: all same-day transactions are mutually unknown.
  for(let i=0;i<issue.length;){
    const day=issue[i].issued;let end=i+1;
    while(end<issue.length&&issue[end].issued===day)end++;
    while(j<events.length&&events[j].maturity<day){
      const y=events[j++],label=matureLabel(y),s=buyerStats.get(y.buyer)||{n:0,late:0,recent:[]};
      s.n++;s.late+=label;s.recent.push(label);if(s.recent.length>5)s.recent.shift();buyerStats.set(y.buyer,s);n++;late+=label;
    }
    // Beginning-of-day stock: only earlier invoices and payments strictly before day.
    while(k<payments.length&&payments[k].paid<day){
      const y=payments[k++];outstanding.set(y.buyer,(outstanding.get(y.buyer)||0)-y.amount);
    }
    for(let z=i;z<end;z++){
      const x=issue[z],s=buyerStats.get(x.buyer)||{n:0,late:0,recent:[]},prior=(late+1)/(n+2),
        buyerPrior=(s.late+5*prior)/(s.n+5),recent=(s.recent.reduce((a,b)=>a+b,0)+2*buyerPrior)/(s.recent.length+2),
        balance=outstanding.get(x.buyer)||0;
      const features=[prior,buyerPrior,recent,Math.log1p(x.amount),(x.due-x.issued)/DAY,Math.log1p(balance),Math.log1p(s.n)];
      results.push({...x,prob:n>=20?buyerPrior:null,globalN:n,buyerN:s.n,prior,features,balance,recent});
    }
    for(let z=i;z<end;z++){const x=issue[z];outstanding.set(x.buyer,(outstanding.get(x.buyer)||0)+x.amount);}
    i=end;
  }
  return results;
}
export function aging(scores,asOf){
  const groups={"미도래":0,"1–30일":0,"31–60일":0,"61–90일":0,"91일 이상":0};
  const rows=scores.filter(x=>["open","overdue"].includes(status(x,asOf))).map(x=>{
    const days=Math.max(0,(asOf-x.due)/DAY),bucket=days===0?"미도래":days<=30?"1–30일":days<=60?"31–60일":days<=90?"61–90일":"91일 이상";
    groups[bucket]+=x.amount;
    return {...x,days,lateWeekdays:weekdaysLate(x.due,asOf),bucket};
  }).sort((a,b)=>b.days-a.days||b.amount-a.amount);
  return {rows,groups,total:rows.reduce((t,x)=>t+x.amount,0),overdue:rows.filter(x=>x.days>0).reduce((t,x)=>t+x.amount,0)};
}
export function evaluate(scores,asOf,fpCost,fnCost){
  if(!Number.isFinite(fpCost)||!Number.isFinite(fnCost)||fpCost<0||fnCost<0||fpCost>1e9||fnCost>1e9||fpCost+fnCost<=0)throw Error("오류 비용은 0~10억원, 둘 다 0일 수 없음");
  const threshold=fpCost/(fpCost+fnCost);
  const dates=[...new Set(scores.map(x=>x.issued))].sort((a,b)=>a-b);
  const cutoff=dates[Math.floor(dates.length*.7)];
  const candidates=scores.filter(x=>x.issued>=cutoff&&x.maturity<=asOf);
  const test=candidates.filter(x=>x.prob!==null);
  const labels=test.map(x=>({...x,y:matureLabel(x)}));
  let tp=0,tn=0,fp=0,fn=0,brier=0,priorBrier=0;
  const bins=Array.from({length:5},(_,i)=>({lo:i/5,hi:(i+1)/5,n:0,sumP:0,sumY:0}));
  for(const x of labels){
    const pred=x.prob>=threshold;
    if(x.y){if(pred)tp++;else fn++;}else{if(pred)fp++;else tn++;}
    brier+=(x.prob-x.y)**2;priorBrier+=(x.prior-x.y)**2;
    const bin=bins[Math.min(4,Math.floor(x.prob*5))];bin.n++;bin.sumP+=x.prob;bin.sumY+=x.y;
  }
  return {cutoff,threshold,n:test.length,candidates:candidates.length,tp,tn,fp,fn,brier:test.length?brier/test.length:null,priorBrier:test.length?priorBrier/test.length:null,bins,modelCost:fp*fpCost+fn*fnCost,alwaysCost:(tn+fp)*fpCost,neverCost:(tp+fn)*fnCost,insufficient:test.length<20||tp+fn===0||tn+fp===0};
}
// Fixed, documented regularization; no holdout-selected hyperparameters.
const sigmoid=z=>1/(1+Math.exp(-Math.max(-30,Math.min(30,z))));
const norm=(value,mean,sd)=>Math.max(-8,Math.min(8,(value-mean)/sd));
export function fitLogistic(train){
  const n=train.length,positives=train.reduce((s,x)=>s+matureLabel(x),0);
  if(n<60||positives<10||n-positives<10)return {ready:false,n,positives,reason:"훈련 60건 및 두 라벨 각 10건 이상 필요"};
  const d=FEATURE_NAMES.length,means=Array(d).fill(0),sds=Array(d).fill(0);
  for(const x of train)for(let j=0;j<d;j++)means[j]+=x.features[j]/n;
  for(const x of train)for(let j=0;j<d;j++)sds[j]+=(x.features[j]-means[j])**2/n;
  for(let j=0;j<d;j++)sds[j]=Math.sqrt(sds[j])||1;
  const X=train.map(x=>x.features.map((v,j)=>norm(v,means[j],sds[j]))),
    Y=train.map(matureLabel),weight=Array(d).fill(0);let bias=Math.log((positives+1)/(n-positives+1));
  // Batch GD for convex L2 logistic objective; intercept is not penalized.
  // Fixed 200 iterations, learning rate .12, penalty .08, feature clipping ±8.
  const lr=.12,lambda=.08,iterations=200;
  for(let i=0;i<iterations;i++){
    const grad=Array(d).fill(0);let gb=0;
    for(let k=0;k<n;k++){
      let z=bias;for(let j=0;j<d;j++)z+=weight[j]*X[k][j];
      const err=sigmoid(z)-Y[k];gb+=err;
      for(let j=0;j<d;j++)grad[j]+=err*X[k][j];
    }
    bias-=lr*gb/n;
    for(let j=0;j<d;j++)weight[j]-=lr*(grad[j]/n+lambda*weight[j]);
  }
  return {ready:true,n,positives,means,sds,weight,bias,lambda,iterations,lr};
}
export function logisticProbability(model,features){
  if(!model.ready||!features)return null;
  return sigmoid(model.bias+features.reduce((z,x,j)=>z+model.weight[j]*norm(x,model.means[j],model.sds[j]),0));
}
// ROC AUC via average ranks; ties receive half credit.
export function rocAuc(rows){
  const sorted=[...rows].sort((a,b)=>a.p-b.p),n=sorted.length,pos=sorted.reduce((s,x)=>s+x.y,0),neg=n-pos;
  if(!pos||!neg)return null;
  let sum=0;
  for(let i=0;i<n;){let end=i+1;while(end<n&&sorted[end].p===sorted[i].p)end++;
    const rank=(i+1+end)/2;
    for(let j=i;j<end;j++)if(sorted[j].y)sum+=rank;
    i=end;
  }
  return (sum-pos*(pos+1)/2)/(pos*neg);
}
const ratio=(x,y)=>y?x/y:null;
export function modelMetrics(rows,threshold,fpCost,fnCost){
  let tp=0,tn=0,fp=0,fn=0,brier=0;const n=rows.length;
  for(const x of rows){
    if(x.y){if(x.p>=threshold)tp++;else fn++;}else{if(x.p>=threshold)fp++;else tn++;}
    brier+=(x.p-x.y)**2;
  }
  return {n,tp,tn,fp,fn,brier:n?brier/n:null,auc:rocAuc(rows),precision:ratio(tp,tp+fp),recall:ratio(tp,tp+fn),accuracy:ratio(tp+tn,n),cost:fp*fpCost+fn*fnCost,review:tp+fp};
}
export function compareModels(scores,asOf,fpCost,fnCost){
  const base=evaluate(scores,asOf,fpCost,fnCost);
  const train=scores.filter(x=>x.issued<base.cutoff&&x.maturity<base.cutoff&&x.prob!==null);
  const model=fitLogistic(train);
  // Model is frozen at split. Future issue-time features can use outcomes from
  // the earlier holdout only once matured, without refitting coefficients.
  const scored=scores.map(x=>({...x,logistic:x.issued>=base.cutoff&&x.prob!==null?logisticProbability(model,x.features):null}));
  const test=scored.filter(x=>x.issued>=base.cutoff&&x.maturity<=asOf&&x.prob!==null);
  const positive=test.reduce((s,x)=>s+matureLabel(x),0),buyers=new Set(test.map(x=>x.buyer)).size;
  const rows=key=>test.map(x=>({y:matureLabel(x),p:x[key]}));
  const variants=[{key:"prior",name:"전체 과거율"},{key:"prob",name:"거래처 평활율"},...(model.ready?[{key:"logistic",name:"고정 로지스틱"}]:[])];
  const metrics=variants.map(v=>({...v,...modelMetrics(rows(v.key),base.threshold,fpCost,fnCost)}));
  const costGrid=[.1,.2,.3,.4,.5,.6,.7,.8,.9].map(threshold=>({threshold,metrics:variants.map(v=>({name:v.name,...modelMetrics(rows(v.key),threshold,fpCost,fnCost)}))}));
  return {base,model,scored,testN:test.length,positive,buyers,metrics,costGrid,insufficient:test.length<20||!positive||positive===test.length};
}
export function buyerExposure(rows){
  const totals=new Map(),all=rows.reduce((s,x)=>s+x.amount,0);
  for(const x of rows){
    const b=totals.get(x.buyer)||{buyer:x.buyer,total:0,overdue:0,late6:0,n:0};
    b.total+=x.amount;b.n++;if(x.days>0)b.overdue+=x.amount;if(x.lateWeekdays>=6)b.late6+=x.amount;
    totals.set(x.buyer,b);
  }
  const buyers=[...totals.values()].sort((a,b)=>b.total-a.total||a.buyer.localeCompare(b.buyer));
  return {buyers,top3Share:all?buyers.slice(0,3).reduce((s,b)=>s+b.total,0)/all:0,total:all};
}
export function manualQueue(rows,{mode="all",buyer="",sort="days",threshold=.5}={}){
  const query=buyer.trim().toLowerCase();
  const result=rows.filter(x=>(!query||x.buyer.toLowerCase().includes(query))&&(
    mode==="overdue"?x.days>0:mode==="late6"?x.lateWeekdays>=6:mode==="notdue"?x.days===0:
    mode==="signal"?x.lateWeekdays<6&&x.prob!==null&&x.prob>=threshold:true));
  return result.sort(sort==="amount"?(a,b)=>b.amount-a.amount||b.days-a.days:
    sort==="estimate"?(a,b)=>(b.prob??-1)-(a.prob??-1)||b.days-a.days:
    (a,b)=>b.days-a.days||b.amount-a.amount);
}
export function csvCell(v){
  let s=String(v??"");if(/^[\s]*[=+@\-]/.test(s))s="'"+s;
  return '"'+s.replace(/"/g,'""')+'"';
}
export function exportAging(rows){
  return "\uFEFF"+[["invoice_id","buyer_id","issued","due","amount_krw","days_overdue","weekdays_overdue","issue_estimate","frozen_logistic_estimate","historical_count","prior_buyer_balance_krw"],...rows.map(x=>[x.id,x.buyer,iso(x.issued),iso(x.due),x.amount,x.days,x.lateWeekdays,x.prob===null?"":x.prob.toFixed(4),x.logistic==null?"":x.logistic.toFixed(4),x.buyerN,x.balance??""])].map(r=>r.map(csvCell).join(",")).join("\r\n");
}
export function demoCSV(){
  const rows=[FIELDS.join(",")];let seed=624;
  const rand=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/2**32;};
  const start=date("2025-01-01");
  for(let i=0;i<180;i++){
    const issued=start+i*2*DAY,b=i%8,due=issued+(14+b%3*7)*DAY;
    const late=rand()<(b<3?.62:.14),paid=due+(late?10+Math.floor(rand()*20):-(Math.floor(rand()*5)))*DAY;
    rows.push([String(i+1).padStart(3,"0"),"사업체-"+(b+1),iso(issued),iso(due),100000*(1+Math.floor(rand()*20)),paid>date("2025-12-31")?"":iso(paid)].join(","));
  }
  return rows.join("\n");
}
