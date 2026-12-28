import {QUESTIONS,SOURCES,REVIEWED,LEVEL_TEXT,review,exportReview} from './core.mjs';
const $=s=>document.querySelector(s);
const form=$('#review-form');
let result=null,example=false,exampleEdited=false;
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
function ref(id){const a=el('a',SOURCES[id].name);a.href=SOURCES[id].url;a.target='_blank';a.rel='noopener noreferrer';return a;}
for(const q of QUESTIONS){
 const card=el('div',undefined,'question');
 const label=el('label',q.label),select=el('select');select.name=q.id;select.id=q.id;
 for(const [value,text] of [['unknown','미확인'],['yes','있음 / 해당 정황'],['no','없음으로 확인']]){const opt=el('option',text);opt.value=value;select.append(opt);}
 const hint=el('p',q.hint,'muted');hint.id=q.id+'-hint';select.setAttribute('aria-describedby',hint.id);
 label.append(select);card.append(label,hint,...q.sources.map(ref));$('#'+q.group).append(card);
}
for(const [id,s] of Object.entries(SOURCES)){const li=el('li');li.append(ref(id),document.createTextNode(' · 시행/기준 '+s.effective));$('#sources').append(li);}
const now=new Date();$('#date').value=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
const initialDate=$('#date').value;
function scopeUI(){$('#personal-section').hidden=$('#scope').value!=='personal';}
function invalidate(msg){result=null;$('#results').hidden=true;$('#findings').replaceChildren();$('#totals').replaceChildren();$('#export').disabled=true;$('#pending').textContent=msg;$('#error').textContent='';}
form.addEventListener('input',()=>{if(example)exampleEdited=true;scopeUI();invalidate('입력이 변경되었습니다. 다시 검토를 실행해야 결과를 내보낼 수 있습니다.');});
form.addEventListener('change',()=>scopeUI());
function run(){
 invalidate('검토 중');
 const f=new FormData(form);
 try{
  result=review({date:f.get('date'),versionConfirmed:f.get('versionConfirmed')==='on',scope:f.get('scope'),fair:f.get('fair'),rateScope:f.get('rateScope'),rate:f.get('rate'),count:f.get('count'),countVerified:f.get('countVerified')==='on',answers:Object.fromEntries(QUESTIONS.map(q=>[q.id,f.get(q.id)]))});
  result.source=example?(exampleEdited?'synthetic-example-edited':'synthetic-example'):'user-selected-anonymous-facts';
  $('#snapshot').textContent=(example?(exampleEdited?'수정된 가상 사례 · 실제 사건 아님':'가상 사례 · 실제 사건 아님'):'사용자 선택 사실 · 익명')+' · 기준일 '+result.date+' · 법령 확인일 '+REVIEWED+(result.versionConfirmed?' · 적용 판본 사용자 확인 표시':'');
  for(const [key,count] of Object.entries(result.totals)){const box=el('div',undefined,'metric');box.append(el('span',LEVEL_TEXT[key]),el('strong',String(count)));$('#totals').append(box);}
  $('#conclusion').textContent=result.conclusion+' '+result.caveat;
  const ordered=[...result.findings].sort((a,b)=>['urgent','review','scope','recorded'].indexOf(a.level)-['urgent','review','scope','recorded'].indexOf(b.level));
  for(const x of ordered){
   const card=el('article',undefined,'finding');card.dataset.level=x.level;card.dataset.id=x.id;
   const h=el('h3',x.title);card.append(el('span',LEVEL_TEXT[x.level],'badge'),h,el('p',x.detail,'muted'),...x.sources.flatMap((id,i)=>i?[document.createTextNode(' · '),ref(id)]:[ref(id)]));$('#findings').append(card);
  }
  $('#results').hidden=false;$('#export').disabled=false;$('#pending').textContent='선택한 사실의 검토 결과입니다. 개인별 법률 판단이 아닙니다.';
 }catch(e){$('#error').textContent=e.message;$('#pending').textContent='검토 결과가 없습니다.';}
}
form.addEventListener('submit',e=>{e.preventDefault();run();});
$('#demo').addEventListener('click',()=>{form.reset();$('#date').value=REVIEWED;form.elements.scope.value='personal';form.elements.fair.value='yes';form.elements.rateScope.value='lender';form.elements.rate.value='21';form.elements.certificate.value='yes';form.elements.court.value='yes';form.elements.coercion.value='yes';form.elements.count.value='8';form.elements.countVerified.checked=true;example=true;exampleEdited=false;scopeUI();run();});
$('#clear').addEventListener('click',()=>{form.reset();$('#date').value=initialDate;example=false;exampleEdited=false;scopeUI();invalidate('입력과 검토 결과를 지웠습니다.');});
$('#export').addEventListener('click',()=>{if(!result)return;const a=el('a'),url=URL.createObjectURL(new Blob([exportReview(result)],{type:'application/json;charset=utf-8'}));a.href=url;a.download='kr-debt-review-'+result.date+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
try{const t=localStorage.getItem('ohg-theme');if(['light','dark'].includes(t))document.documentElement.dataset.theme=t;}catch{}
$('#theme').addEventListener('click',()=>{const old=document.documentElement.dataset.theme||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light');const next=old==='dark'?'light':'dark';document.documentElement.dataset.theme=next;try{localStorage.setItem('ohg-theme',next);}catch{}});
const defaultPending=initialDate>REVIEWED?'검토 실행 전입니다. 기본 기준일('+initialDate+')이 고정 법령 확인일('+REVIEWED+')을 지나 있어 최신 법령을 별도 확인하거나 확인 표시를 선택하기 전까지 숫자 비교가 보류됩니다.':'검토 실행 전입니다.';
scopeUI();invalidate(defaultPending);
