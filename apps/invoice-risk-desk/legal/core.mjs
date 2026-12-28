// Conservative, local-only issue spotting. Not a legal determination or permission to collect.
export const REVIEWED = '2026-12-28';
export const SOURCES = Object.freeze({
  scope:{name:'개인채무자보호법 제2·3·5조',effective:'2026-01-02',url:'https://www.law.go.kr/LSW/lsInfoP.do?ancYnChk=0&chrClsCd=010202&efYd=20260102&lsiSeq=277235'},
  fair:{name:'채권추심법 제2·5·6·8조',effective:'2026-10-02',url:'https://www.law.go.kr/LSW/lsInfoP.do?ancYnChk=0&chrClsCd=010202&efYd=20261002&lsiSeq=290797'},
  restriction:{name:'개인채무자보호법 제14조',effective:'2026-01-02',url:'https://www.law.go.kr/LSW/lsLinkCommonInfo.do?lsJoLnkSeq=1030196679'},
  restrictionDecree:{name:'개인채무자보호법 시행령 제13조',effective:'2025-10-01',url:'https://www.law.go.kr/lsLinkCommonInfo.do?lspttninfSeq=190745'},
  notice:{name:'개인채무자보호법 제15조',effective:'2026-01-02',url:'https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1031257661'},
  count:{name:'개인채무자보호법 제16조',effective:'2026-01-02',url:'https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1031257685'},
  countDecree:{name:'개인채무자보호법 시행령 제15조',effective:'2025-10-01',url:'https://www.law.go.kr/lsLinkCommonInfo.do?lspttninfSeq=190753'},
  defer:{name:'개인채무자보호법 제17조',effective:'2026-01-02',url:'https://www.law.go.kr/lsLinkCommonInfo.do?lsJoLnkSeq=1030196717'},
  deferDecree:{name:'개인채무자보호법 시행령 제16조',effective:'2025-10-01',url:'https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lspttninfSeq=190761'},
  identity:{name:'개인채무자보호법 제19조',effective:'2026-01-02',url:'https://www.law.go.kr/lsLinkCommonInfo.do?lsJoLnkSeq=1031257665'},
  channel:{name:'개인채무자보호법 제18조',effective:'2026-01-02',url:'https://www.law.go.kr/LSW/lsLinkCommonInfo.do?lsJoLnkSeq=1030196749'},
  adjustment:{name:'개인채무자보호법 제35조',effective:'2026-01-02',url:'https://www.law.go.kr/LSW/lsLinkCommonInfo.do?lsJoLnkSeq=1031257499'},
  adjustmentProcess:{name:'개인채무자보호법 제37조',effective:'2026-01-02',url:'https://www.law.go.kr/LSW/lsLinkCommonInfo.do?lsJoLnkSeq=1031257471'},
  cost:{name:'채권추심법 제13·13조의2',effective:'2026-10-02',url:'https://www.law.go.kr/LSW/lsInfoP.do?ancYnChk=0&chrClsCd=010202&efYd=20261002&lsiSeq=290797'},
  supervision:{name:'개인채무자보호 감독규정',effective:'확인일 기준 현행본',url:'https://www.law.go.kr/LSW/admRulInfoP.do?admRulSeq=2100000279210'},
  threat:{name:'채권추심법 제9조',effective:'2026-10-02',url:'https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1031456759'},
  privacy:{name:'채권추심법 제10조',effective:'2026-10-02',url:'https://www.law.go.kr/LSW/lsSideInfoP.do?docCls=jo&joBrNo=00&joNo=0010&lsiSeq=290797&urlMode=lsScJoRltInfoR'},
  deception:{name:'채권추심법 제11조',effective:'2026-10-02',url:'https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1028630737'},
  unfair:{name:'채권추심법 제12조',effective:'2026-10-02',url:'https://www.law.go.kr/lsLinkProc.do?chrClsCd=010202&joNo=00120000&lsNm=%EC%B1%84%EA%B6%8C%EC%9D%98+%EA%B3%B5%EC%A0%95%ED%95%9C+%EC%B6%94%EC%8B%AC%EC%97%90+%EA%B4%80%ED%95%9C+%EB%B2%95%EB%A5%A0&mode=2'},
  agent:{name:'채권추심법 제8조의2',effective:'2026-10-02',url:'https://www.law.go.kr/LSW/lsSideInfoP.do?docCls=jo&joBrNo=02&joNo=0008&lsiSeq=290797&urlMode=lsScJoRltInfoR'},
  interest:{name:'이자제한법 제2·3·4·5·7조',effective:'확인일 기준 현행본',url:'https://www.law.go.kr/lsInfoP.do?lsId=010404'},
  interestCap:{name:'이자제한법 제2조제1항 최고이자율 규정',effective:'2021-07-07',url:'https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=230727'},
  lender:{name:'대부업법 제8조',effective:'확인일 기준 현행본',url:'https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1031456807'},
  lenderCap:{name:'대부업법 시행령 제5조',effective:'확인일 기준 현행본',url:'https://www.law.go.kr/lsLinkProc.do?joNo=000500&lsClsCd=L&lsNm=%EB%8C%80%EB%B6%80%EC%97%85%EB%93%B1%EC%9D%98%EB%93%B1%EB%A1%9D%EB%B0%8F%EA%B8%88%EC%9C%B5%EC%9D%B4%EC%9A%A9%EC%9E%90%EB%B3%B4%ED%98%B8%EC%97%90%EA%B4%80%ED%95%9C%EB%B2%95%EB%A5%A0%EC%8B%9C%ED%96%89%EB%A0%B9&mode=11'},
  help:{name:'금융위원회 채무자대리인 지원 안내',effective:'확인일 기준 안내',url:'https://www.fsc.go.kr/edu/news/86248'},
  counsel:{name:'대한법률구조공단 상담 안내',effective:'확인일 기준 안내',url:'https://klac.or.kr/legalsmart/legalSmartGuide.do'}
});
const Q=(id,label,hint,sources,group='general',level='review')=>({id,label,hint,sources,group,level});
export const QUESTIONS = Object.freeze([
 Q('authority','채권의 원인·잔액·권한을 확인하지 못했나요?','계약, 실제 지급, 원금·이자·비용, 변제기 및 양도·수임 권한의 객관적 증빙을 확인합니다. 사실 다툼이나 자료 누락은 법률 검토 대상입니다.',['fair','deception']),
 Q('disputed','채권 자체 또는 금액에 관한 다툼, 소송, 시효 쟁점이 있나요?','시효 기산·중단·완성, 확정판결, 법원 절차 등에 따라 결론이 달라져 본 도구는 시효를 산정하지 않습니다.',['fair','restriction']),
 Q('representative','변호사 등 채무자 대리인 선임·서면 통지가 있나요?','직접 연락 제한의 적용 주체와 법정 예외를 전문가가 확인해야 합니다.',['agent']),
 Q('coercion','폭행·협박·강요·위계 또는 위력 사용 정황이 있나요?','정황이 있으면 피해 방지와 증거 보전, 법률·공적 지원을 먼저 고려합니다.',['threat'],'general','urgent'),
 Q('night','반복 연락 또는 야간 방문·전화로 불안과 생활 침해가 발생했나요?','시간대만으로 위법성을 단정하지 않습니다. 정당한 사유, 반복성과 공포·불안 및 생활 침해를 함께 검토합니다.',['threat'],'general','urgent'),
 Q('disclosure','제3자에게 채무사실 공개, 개인정보 누설 또는 목적 외 이용 정황이 있나요?','관련 정보 이용에는 법령상 예외가 있을 수 있습니다. 자료·접근권한·공개 경위를 별도 확인합니다.',['threat','privacy','unfair'],'general','urgent'),
 Q('false','존재하지 않는 채권 또는 허위 권한·기관·법적 절차를 주장했나요?','채무의 존재, 표시의 진실성, 권한 근거를 확인하고 법률 검토합니다.',['deception'],'general','urgent'),
 Q('thirdparty','법적 변제의무가 없는 사람에게 대신 갚도록 요구하거나 압박했나요?','제3자의 의무와 행위 경위, 불안·생활 침해 여부가 쟁점입니다.',['threat','unfair'],'general','urgent'),
 Q('cost','부담 의무가 없거나 사용액을 초과한 추심비용, 비용명세서 관련 분쟁이 있나요?','청구의 법적 근거, 실제 비용, 비용명세서 교부 의무의 적용 여부를 확인합니다.',['cost']),
 Q('stayed','회생·파산 등에서 지급 요구 중지·금지 또는 면책 관련 결정·절차가 있나요?','법원 결정의 범위와 효력, 인지 및 행위 시점을 전문가가 확인해야 합니다.',['unfair','restrictionDecree'],'general','urgent'),
 Q('certificate','채무확인서를 요청했는데 아직 받지 못했나요?','개인금융채권에 해당하면 제14조제2호의 추심 제한을 검토합니다.',['restriction','fair'],'personal','urgent'),
 Q('transfer','법정 채권자변동정보 제공 의무가 미이행된 것으로 확인됐나요?','해당 제공 의무 자체의 적용 여부를 먼저 법무부서에서 확인해야 합니다.',['restriction'],'personal','urgent'),
 Q('agreement','효력이 살아 있는 법정 채무조정 합의가 확인되나요?','법 및 시행령의 추심 제한 대상인지 검토합니다.',['restriction','restrictionDecree'],'personal','urgent'),
 Q('court','개인회생 개시결정·중지명령·포괄 금지명령 또는 상속포기 확인이 있나요?','개별 결정문 내용과 채권 범위를 확인합니다.',['restriction','restrictionDecree'],'personal','urgent'),
 Q('pending','채무조정 신청·분쟁·기존 조정 등 다른 제한 사유가 있나요?','제14조의 제10조 교차참조, 반복 신청 예외, 적용 범위 및 감독규정 확인이 필요합니다. 제35·37조의 처리 의무는 원금·절차 등에 따라 다릅니다.',['restriction','scope','adjustment','adjustmentProcess','supervision'],'personal'),
 Q('notice','착수 통지 의무가 적용되는데 필요한 통지의 적법성이 미확인인가요?','제15조의 적용 대상·예외, 예정일 전 3영업일 요건과 통지 내용·도달 여부를 법률 담당자가 확인합니다.',['notice','supervision'],'personal'),
 Q('defer','법정 연락 유예 사유 또는 유예 기간 관련 쟁점이 있나요?','재난 등 요건과 확인일, 유예·합의의 효력, 법정 예외는 별도 검토 대상입니다.',['defer','deferDecree','supervision'],'personal','urgent'),
 Q('identity','추심자 신원·소속·연락처·권한 증빙을 확인하지 못했나요?','제19조 고지·증표 의무에 비추어 실제 기록과 권한을 확인합니다.',['identity'],'personal'),
 Q('channel','개인금융채무자의 시간대·수단 제한 요청을 위반한 정황이 있나요?','요청의 법정 요건·효력·예외 및 기록을 확인합니다.',['channel','supervision'],'personal','urgent')
]);
const TRI = new Set(['unknown','yes','no']);
const SCOPE = new Set(['unknown','personal','other']);
const FAIR = new Set(['unknown','yes','no']);
const RATE = new Set(['unknown','interest','lender','other']);
export const LEVEL_TEXT={urgent:'중지·전문 검토 우선',review:'추가 확인 필요',recorded:'제공된 답변상 해당 정황 없음',scope:'적용범위 별도 검토'};
function validDate(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;}
function safeChoice(val,set){return set.has(val)?val:'unknown';}
export function review(input={}) {
 const date=input.date;
 if(!validDate(date)) throw Error('검토 기준일을 올바르게 입력하세요.');
 const scope=safeChoice(input.scope,SCOPE),fair=safeChoice(input.fair,FAIR),rateScope=safeChoice(input.rateScope,RATE);
 const inSnapshotRange=date>='2026-10-02'&&date<=REVIEWED;
 const versionConfirmed=input.versionConfirmed===true;
 const versionAligned=inSnapshotRange||versionConfirmed;
 const findings=[];
 const add=(id,level,title,detail,sources,group='general')=>findings.push({id,level,title,detail,sources,group});
 if(!inSnapshotRange)add('lawVersion','review','법령 버전 확인',versionConfirmed?'현재 고정된 확인 범위 밖의 기준일입니다. 사용자가 원문에서 동일 기준의 적용을 확인했다고 표시했습니다. 이 도구는 확인 내용이나 개정 여부를 독자적으로 검증하지 못합니다.':'이 기준일은 현재 고정한 법령 검토 시점 범위를 벗어납니다. 행위 당시 시행본과 경과조치 또는 최신 개정본을 대조하세요. 숫자 비교는 별도 확인 전까지 보류합니다.',['scope','fair']);
 if(scope!=='personal')add('scopePersonal','scope','개인채무자보호법 적용범위',scope==='other'?'일반 기업 간 매출채권 등으로 입력되었습니다. 개인금융채권 규칙을 자동 적용하지 않습니다. 법적 정의와 관련 법률을 별도 검토하세요.':'대출·채권과 채권자 및 채무자가 법 제2·3조에 해당하는지 먼저 확인하세요.',['scope'],'personal');
 if(fair!=='yes')add('scopeFair','scope','채권추심법 적용범위',fair==='no'?'채권추심법 비해당으로 입력되었습니다. 채권추심법 규칙을 자동 적용하지 않으며, 입력한 피해 정황은 다른 관련 법령 기준으로 별도 검토하세요.':'자연인 채무자, 추심자 법적 지위 및 적용범위를 별도 확인하세요. 입력한 피해 정황은 적용범위가 미확정이어도 법률 검토 후보로 표시합니다.',['fair']);
 const answers=Object.fromEntries(QUESTIONS.filter(q=>q.group!=='personal'||scope==='personal').map(q=>[q.id,safeChoice(input.answers?.[q.id],TRI)]));
 for(const q of QUESTIONS){
  if(q.group==='personal'&&scope!=='personal')continue;
  const value=answers[q.id];
  const level=value==='yes'?q.level:value==='no'?'recorded':'review';
  add(q.id,level,q.label.replace(/\?$/,''),value==='yes'?q.hint:value==='no'?'사용자 입력에 따른 미발견 기록이며 적법성 확인이 아닙니다. '+q.hint:'확인되지 않았습니다. '+q.hint,q.sources,q.group);
 }
 const countVerified=scope==='personal'&&input.countVerified===true;
 let count=null;
 if(scope==='personal'&&input.count!==''&&input.count!==undefined&&input.count!==null){
  if(!/^\d+$/.test(String(input.count)))throw Error('연락 횟수는 0 이상의 정수로 입력하세요.');
  count=Number(input.count);
  if(!Number.isSafeInteger(count)||count>100000)throw Error('연락 횟수는 0~100,000 범위로 입력하세요.');
 }
 if(scope==='personal'){
  if(count===null||!countVerified||!versionAligned)add('count','review','과거 7일 연락 기록 검토','동일 채권의 모든 추심자 기록을 법 제16조·시행령 제15조에 따라 분류한 합계 또는 행위 당시 적용 법령이 확인되지 않았습니다. 예외 분류나 연락 계획을 이 도구가 판단하지 않습니다.',['count','countDecree'],'personal');
  else if(count>7)add('count','urgent','입력한 과거 7일 연락 횟수가 법정 문턱을 초과','법정 산입으로 확인한 횟수가 '+count+'회입니다. 사실과 적용 예외를 재확인하고 전문가 검토를 우선합니다.',['count','countDecree'],'personal');
  else add('count','recorded','입력한 과거 7일 연락 횟수','법정 산입으로 확인한 횟수가 '+count+'회입니다. 횟수만으로 적법성을 판단할 수 없으며 추가 연락 가능 여부를 제시하지 않습니다.',['count','countDecree'],'personal');
 }
 let rate=null;
 if(input.rate!==''&&input.rate!==undefined&&input.rate!==null){
  if(!/^\d+(?:\.\d+)?$/.test(String(input.rate)))throw Error('검증된 연 이율은 0 이상의 숫자로 입력하세요.');
  rate=Number(input.rate);if(!Number.isFinite(rate)||rate>10000)throw Error('연 이율은 0~10,000% 범위로 입력하세요.');
 }
 if(rateScope==='interest'||rateScope==='lender'){
  const refs=rateScope==='interest'?['interest','interestCap']:['lender','lenderCap'];
  if(rate===null||!versionAligned)add('rate','review','이자율 적용 검토','계약 체결·갱신일, 실제 지급액, 수수료·선이자 등과 법령 적용 여부를 전문적으로 확인해야 합니다.',refs);
  else if(rate>20)add('rate','urgent','입력 연 이율이 현행 20% 기준을 초과','법률 적용 및 산정방식을 사용자 또는 전문가가 확인했다는 전제의 비교입니다. 초과 지급·원금 충당·계약 효력은 별도 검토합니다.',refs);
  else add('rate','recorded','입력 연 이율 기준 비교','20% 이하로 입력되었지만 수수료·연체이자·계약일·예외와 구체적 법률 적용에 따라 달라집니다. 적법성 또는 청구액을 확인하지 않습니다.',refs);
 }else add('rate','review','이자율 적용 범위 미확정','등록 금융회사·대부업, 불법사금융, 일반 금전대차 등 적용 법률이 다릅니다. 이자 포함 항목과 계약 당시 법령을 별도 확인합니다.',['interest','interestCap','lender','lenderCap']);
 const totals=Object.fromEntries(Object.keys(LEVEL_TEXT).map(key=>[key,findings.filter(f=>f.level===key).length]));
 return {schema:'kr-debt-review:v1',reviewed:REVIEWED,date,versionAligned,inSnapshotRange,versionConfirmed,scope,fair,rateScope,rate,count,countVerified,answers,totals,findings,
  conclusion:totals.urgent>0?'중지·전문 검토를 우선할 정황이 있습니다.':totals.review+totals.scope>0?'확인되지 않은 사실 또는 적용범위가 남아 있습니다.':'입력 항목에 표시된 정황이 없더라도 추심 가능·적법 판정은 할 수 없습니다.',
  caveat:'선택한 사실에 기초한 이슈 목록입니다. 법률 자문, 위법 판정, 적법 인증 또는 연락·추심·신용조치의 승인 아닙니다. 원문·행위 당시 법령 및 전문가 검토가 필요합니다.'};
}
export function exportReview(result){return JSON.stringify({...result,sources:Object.fromEntries([...new Set(result.findings.flatMap(f=>f.sources))].map(id=>[id,SOURCES[id]]))},null,2);}
