/* One-screen operational dashboard demo. No page redirects from any dashboard action. */
const K=window.KLAB,B=window.BillingFlow, $=id=>document.getElementById(id);
let offset=0;
const pad=n=>String(n).padStart(2,'0');
const monthPrefix=()=>{const d=new Date(2026,10+offset,1);return d.getFullYear()+'-'+pad(d.getMonth()+1)};
const won=n=>K.money(n);
const byId=(array,id)=>array.find(x=>x.id===id);
const contract=id=>byId(K.data.contracts,id);
const voucher=id=>byId(K.data.vouchers,id);
const schedule=id=>byId(K.data.schedules,id);
const E=K.esc;
function field(label,id,type,value,extra=''){
 return '<div class="field"><label for="'+id+'">'+E(label)+'</label><input type="'+type+'" id="'+id+'" value="'+E(value??'')+'" '+extra+'></div>';
}
function selectField(label,id,items,current){
 return '<div class="field"><label for="'+id+'">'+E(label)+'</label><select id="'+id+'">'+items.map(([v,t])=>'<option value="'+E(v)+'" '+(String(v)===String(current)?'selected':'')+'>'+E(t)+'</option>').join('')+'</select></div>';
}
function toolbar(){return '<div class="form-actions"><button type="button" class="btn" id="detailClose">닫기</button></div>'}
function closeButton(){const b=$('detailClose');if(b)b.onclick=K.closeModal}
function notify(text){K.save();render();K.showMessage(text)}
function message(form,msg){
 let feedback=form.querySelector('[data-error]');
 if(!feedback){feedback=document.createElement('p');feedback.dataset.error='';feedback.className='message bad';form.append(feedback)}
 feedback.textContent=msg;feedback.className='message bad';
}
function saveForm(form,fn){form.onsubmit=e=>{e.preventDefault();try{fn(form)}catch(err){message(form,err.message)}}}
function listDialog(title,items,description,callback){
 const html='<p class="help">'+E(description||'목록에서 선택하면 상세 팝업이 열립니다.')+'</p><div class="dashboard-drill-list">'+
 (items.length?items.map((item,i)=>'<button type="button" class="dashboard-drill-item" data-row="'+i+'"><span><b>'+E(item.title)+'</b><small>'+E(item.subtitle||'')+'</small></span><span class="dashboard-drill-amount">'+E(item.value||'')+' ›</span></button>').join(''):'<p class="master-empty">해당 조건의 항목이 없습니다.</p>')+
 '</div>'+toolbar();
 K.openModal(title,html);closeButton();
 $('modalContent').querySelectorAll('[data-row]').forEach(b=>b.onclick=()=>callback(items[Number(b.dataset.row)]));
}
function statusName(s){return B.labels[B.stage(K.data,s)]||'—'}
function historyHtml(id){
 const actions={OPEN:'오픈',INVOICE_ISSUED:'세금계산서발행',PARTIAL_RECEIPT:'부분입금',PAID:'입금처리',SCHEDULE_UPDATED:'일정변경',SCHEDULE_REMOVED:'일정삭제',LEGACY_RECEIPT_IMPORTED:'기존 입금기록 이관',LEGACY_INVOICE_DATE_UNVERIFIED:'발행일 재확인'};
 const rows=K.data.billingEvents.filter(e=>e.scheduleId===id).slice().reverse();
 return rows.map(e=>'<details class="dashboard-history"><summary>'+E(e.effectiveDate)+' · '+E(actions[e.action]||e.action)+'</summary><pre>'+E(JSON.stringify({before:e.before,after:e.after,recordedAt:e.at},null,2))+'</pre></details>').join('')||'<p class="help">기록된 단계 이력이 없습니다.</p>';
}
function openContract(id){
 const c=contract(id);if(!c)return;
 const schedules=K.data.schedules.filter(s=>s.contractId===id);
 const protectedContract=schedules.some(s=>B.bill(K.data,s)?.invoiceIssuedOn||B.receiptTotal(K.data,s)>0);
 const pairs=[['거래처',K.partyName(c.partyId)],['계약번호',c.no],['계약금액',won(c.contractAmount)],['계약기간',c.start+' ~ '+c.end]];
 const data='<div class="dashboard-info-grid">'+pairs.map(([a,b])=>'<div><small>'+E(a)+'</small><strong>'+E(b)+'</strong></div>').join('')+'</div>';
 const form='<form id="contractQuickForm"><div class="form-grid">'+field('계약명','qContractTitle','text',c.title,'required maxlength="150"')+
 selectField('계약 상태','qContractStatus',[['draft','작성 중'],['review','검토 중'],['active','진행 중'],['completed','종료'],['terminated','해지']],c.status)+
 (c.type==='maintenance'?field('월 청구금액','qMonthly','number',c.monthlyAmount,'min="0" required')+field('월 청구일','qBillDay','number',c.billingDay,'min="1" max="31" required'):'')+
 '<div class="field wide"><label for="qContractMemo">메모</label><textarea id="qContractMemo" rows="3">'+E(c.memo||'')+'</textarea></div></div>'+
 (protectedContract?'<p class="help">발행·입금 처리된 계약은 계약명 변경이 제한됩니다.</p>':'')+
 '<div class="form-actions"><button type="button" class="btn" id="contractClose">닫기</button><button class="btn primary">계약 정보 저장</button></div></form>';
 const links=schedules.length?'<section class="dashboard-detail-section"><h3>입금 일정 · 청구 상태</h3>'+
 schedules.map((s,i)=>'<button type="button" class="dashboard-drill-item" data-schedule="'+E(s.id)+'"><span><b>'+E(s.title)+'</b><small>'+E(s.date)+' · '+E(statusName(s))+'</small></span><span>'+won(s.amount)+' ›</span></button>').join('')+'</section>':'';
 K.openModal('계약 상세 · '+c.no,data+form+links);
 $('contractClose').onclick=K.closeModal;
 $('modalContent').querySelectorAll('[data-schedule]').forEach(b=>b.onclick=()=>openSchedule(b.dataset.schedule));
 saveForm($('contractQuickForm'),()=>{
  const title=$('qContractTitle').value.trim();
  if(!title)throw Error('계약명을 입력하세요.');
  if(title!==c.title&&protectedContract)throw Error('발행 또는 입금된 계약명은 이 화면에서 변경할 수 없습니다. 정정 절차가 필요합니다.');
  const before={title:c.title,status:c.status,memo:c.memo,monthlyAmount:c.monthlyAmount,billingDay:c.billingDay};
  const next={title,status:$('qContractStatus').value,memo:$('qContractMemo').value};
  if(c.type==='maintenance'){
   const monthly=Number($('qMonthly').value),day=Number($('qBillDay').value);
   if(!Number.isSafeInteger(monthly)||monthly<0||!Number.isInteger(day)||day<1||day>31)throw Error('월 청구금액·청구일을 확인하세요.');
   next.monthlyAmount=monthly;next.billingDay=day;
  }
  Object.assign(c,next);c.revision=(c.revision||1)+1;
  K.data.histories.push({id:K.id('h'),contractId:c.id,action:'DASHBOARD_CONTRACT_UPDATE',at:new Date().toISOString(),before,after:next});
  if(title!==before.title){for(const s of schedules){const v=B.bill(K.data,s);if(v&&!v.invoiceIssuedOn)v.title=c.title+' · '+s.title+' 청구'}}
  notify('계약 정보가 업데이트되고 변경이력이 기록되었습니다.');openContract(id);
 });
}
function openSchedule(id){
 const s=schedule(id),c=s&&contract(s.contractId);if(!s||!c)return;
 const b=B.bill(K.data,s),stage=B.stage(K.data,s),received=B.receiptTotal(K.data,s);
 const editable=!b?.invoiceIssuedOn&&received===0;
 const fields='<form id="scheduleQuickForm"><div class="form-grid">'+field('일정명','qScheduleTitle','text',s.title,'required')+
 field('입금 예정일','qScheduleDate','date',s.date,'required')+field('예정금액','qScheduleAmount','number',s.amount,'required min="0"')+
 '</div><p class="help">'+(editable?'수정하면 연결된 자동 청구전표도 함께 업데이트되며 변경이력이 저장됩니다.':'세금계산서 발행·입금 처리 후에는 일정 변경이 제한됩니다.')+'</p>'+
 '<div class="form-actions"><button type="button" class="btn" id="scheduleClose">닫기</button><button type="submit" class="btn primary" '+(editable?'':'disabled')+'>일정 저장</button></div></form>';
 const workflow='<div class="dashboard-info-grid"><div><small>거래처</small><strong>'+E(K.partyName(c.partyId))+'</strong></div>'+
 '<div><small>청구 상태</small><strong>'+E(statusName(s))+'</strong></div>'+
 '<div><small>입금 누계</small><strong>'+won(received)+'</strong></div>'+
 '<div><small>미입금 잔액</small><strong>'+won(K.remaining(s))+'</strong></div>'+
 '<div><small>오픈일</small><strong>'+E(b?.openedOn||'—')+'</strong></div>'+
 '<div><small>계산서 발행일</small><strong>'+E(b?.invoiceIssuedOn||'—')+'</strong></div></div>';
 const buttons='<div class="form-actions">'+(stage==='open'?'<button type="button" class="btn primary" id="issueInvoice">세금계산서 발행 처리</button>':'')+
 (stage==='issued'&&K.remaining(s)>0?'<button type="button" class="btn primary" id="recordReceipt">입금 처리</button>':'')+
 (b?'<button type="button" class="btn" id="billingVoucher">청구전표 상세</button>':'')+'</div>';
 K.openModal('입금 일정 상세 · '+c.no,workflow+fields+buttons+'<section class="dashboard-detail-section"><h3>상태·수정 이력</h3>'+historyHtml(s.id)+'</section>');
 $('scheduleClose').onclick=K.closeModal;
 if($('billingVoucher'))$('billingVoucher').onclick=()=>openVoucher(b.id);
 if($('issueInvoice'))$('issueInvoice').onclick=()=>openBillingAction(s.id,'issue');
 if($('recordReceipt'))$('recordReceipt').onclick=()=>openBillingAction(s.id,'receive');
 saveForm($('scheduleQuickForm'),()=>{
  if(!editable)throw Error('이미 발행 또는 입금 처리된 일정은 수정할 수 없습니다.');
  const next={...s,title:$('qScheduleTitle').value.trim(),date:$('qScheduleDate').value,amount:Number($('qScheduleAmount').value)};
  if(!next.title||!next.date||!Number.isSafeInteger(next.amount)||next.amount<0)throw Error('일정명, 예정일, 금액을 확인하세요.');
  const all=K.data.schedules.filter(x=>x.contractId===c.id).map(x=>x.id===s.id?next:{...x});
  B.validateReconcile(K.data,c.id,all,K.data.schedules.filter(x=>x.contractId===c.id));
  B.reconcile(K.data,c.id,all,K.data.schedules.filter(x=>x.contractId===c.id));
  notify('입금 일정과 연결 청구전표를 함께 수정했습니다.');openSchedule(id);
 });
}
function openBillingAction(scheduleId,action){
 const s=schedule(scheduleId);if(!s)return;
 const remaining=K.remaining(s),date=B.today();
 const isIssue=action==='issue';
 const html='<form id="billingActionForm"><p class="help">'+E(s.title)+' · '+won(s.amount)+'</p><div class="form-grid">'+
 field(isIssue?'세금계산서 발행일':'실제 입금일','billingActionDate','date',date,'required')+
 (isIssue?'':field('입금액 (잔액 '+won(remaining)+')','billingActionAmount','number',remaining,'required min="1" max="'+remaining+'"'))+
 '</div><div class="form-actions"><button type="button" class="btn" id="billingCancel">취소</button><button class="btn primary">처리 기록</button></div></form>';
 K.openModal(isIssue?'세금계산서 발행 처리':'입금 등록',html);
 $('billingCancel').onclick=()=>openSchedule(scheduleId);
 saveForm($('billingActionForm'),()=>{
  const day=$('billingActionDate').value;
  if(isIssue)B.issue(K.data,scheduleId,day);
  else B.receive(K.data,scheduleId,day,Number($('billingActionAmount').value),s.title+' 입금');
  notify(isIssue?'세금계산서 발행일을 기록했습니다.':'입금처리 및 상태 이력을 저장했습니다.');
  openSchedule(scheduleId);
 });
}
function voucherForm(id=null,date=B.today(),defaultType='billing'){
 const old=id?voucher(id):null;
 if(id&&!old)return;
 if(old?.sourceScheduleId||old?.type==='receipt'){openVoucher(id);return}
 const type=old?.type||defaultType;
 const parties=[['','없음'],...K.data.parties.map(p=>[p.id,p.name])];
 const chosen=old?.partyId||'';
 const contracts=K.data.contracts.filter(c=>c.partyId===chosen);
 const form='<form id="dashboardVoucherForm"><div class="form-grid">'+
 selectField('전표 구분','qVoucherType',[['billing','청구'],['expense','매입·비용'],['payment','지급']],type)+
 field('전표일','qVoucherDate','date',old?.date||date,'required')+
 field('전표명','qVoucherTitle','text',old?.title||'','required')+
 field('금액 (공급가액)','qVoucherAmount','number',old?.amount??'','required min="0"')+
 field('부가세','qVoucherVat','number',old?.vat??0,'required min="0"')+
 selectField('거래처','qVoucherParty',parties,chosen)+
 '<div class="field"><label for="qVoucherContract">연계계약 (선택)</label><select id="qVoucherContract"><option value="">없음</option>'+
 contracts.map(c=>'<option value="'+E(c.id)+'" '+(c.id===old?.contractId?'selected':'')+'>'+E(c.no+' · '+c.title)+'</option>').join('')+'</select></div>'+
 selectField('전표 상태','qVoucherStatus',[['draft','임시저장'],['approved','확정']],old?.status||'draft')+
 '<div class="field wide"><label for="qVoucherMemo">메모</label><textarea id="qVoucherMemo" rows="3">'+E(old?.memo||'')+'</textarea></div>'+
 '</div><div class="form-actions"><button class="btn" type="button" id="voucherCancel">취소</button><button class="btn primary">'+(old?'변경 저장':'전표 등록')+'</button></div></form>';
 K.openModal(old?'회계전표 수정':'신규 전표 등록',form);
 $('voucherCancel').onclick=K.closeModal;
 $('qVoucherParty').onchange=()=>{
  const selected=$('qVoucherParty').value;
  const cb=$('qVoucherContract');cb.replaceChildren(new Option('없음',''));
  for(const c of K.data.contracts.filter(x=>x.partyId===selected))cb.add(new Option(c.no+' · '+c.title,c.id));
 };
 saveForm($('dashboardVoucherForm'),()=>{
  const selected=$('qVoucherType').value;
  if(selected==='receipt')throw Error('입금 전표는 계약 일정의 입금처리로만 등록됩니다.');
  const amount=Number($('qVoucherAmount').value),vat=Number($('qVoucherVat').value);
  if(!Number.isSafeInteger(amount)||amount<0||!Number.isSafeInteger(vat)||vat<0)throw Error('금액은 0 이상의 정수로 입력해주세요.');
  const partyId=$('qVoucherParty').value||null,contractId=$('qVoucherContract').value||null;
  if(contractId&&!K.data.contracts.some(c=>c.id===contractId&&c.partyId===partyId))throw Error('선택한 계약과 거래처가 일치하지 않습니다.');
  const next={id:old?.id||K.id('v'),type:selected,date:$('qVoucherDate').value,title:$('qVoucherTitle').value.trim(),partyId,contractId,amount,vat,status:$('qVoucherStatus').value,invoice:old?.invoice||false,receipt:old?.receipt||'',memo:$('qVoucherMemo').value};
  if(!next.title||!next.date)throw Error('전표명과 전표일을 입력하세요.');
  const previous=old?{...old}:null;
  if(old)Object.assign(old,next);else K.data.vouchers.push(next);
  K.data.voucherEvents??=[];
  K.data.voucherEvents.push({id:K.id('ve'),voucherId:next.id,action:old?'UPDATE':'CREATE',at:new Date().toISOString(),before:previous,after:{...next}});
  notify(old?'전표 수정내용 및 변경이력이 저장되었습니다.':'선택 날짜에 전표를 등록했습니다.');
  openVoucher(next.id);
 });
}
function openVoucher(id){
 const v=voucher(id);if(!v)return;
 const c=contract(v.contractId);
 const linked=Boolean(v.sourceScheduleId);
 const readonly=linked||v.type==='receipt';
 const name={billing:'청구',receipt:'입금',expense:'매입·비용',payment:'지급'}[v.type]||v.type;
 const pairs=[['구분',name],['전표명',v.title],['전표일',v.date],['거래처',K.partyName(v.partyId)],['연계 계약',c?.title||'없음'],
 ['공급가액',won(v.amount)],['부가세',won(v.vat)],['처리 상태',linked&&v.type==='billing'?B.labels[B.stage(K.data,schedule(v.sourceScheduleId))]:v.status==='approved'?'확정':'임시저장']];
 if(linked&&v.type==='billing')pairs.push(['오픈일',v.openedOn||'—'],['계산서 발행일',v.invoiceIssuedOn||'—'],['입금완료일',v.paidOn||'—']);
 const history=(K.data.voucherEvents||[]).filter(e=>e.voucherId===id).slice().reverse();
 const actions='<div class="form-actions"><button class="btn" type="button" id="voucherBack">닫기</button>'+
 (readonly?'':'<button class="btn primary" type="button" id="voucherEdit">전표 수정</button>')+
 (linked&&v.type==='billing'?'<button class="btn primary" type="button" id="voucherSchedule">연결 입금일정</button>':'')+'</div>';
 K.openModal('전표 상세 · '+name,'<div class="dashboard-info-grid">'+pairs.map(([label,val])=>'<div><small>'+E(label)+'</small><strong>'+E(val)+'</strong></div>').join('')+
 '</div>'+actions+
 (linked&&v.type==='billing'?'<section class="dashboard-detail-section"><h3>청구 상태 이력</h3>'+historyHtml(v.sourceScheduleId)+'</section>':'')+
 (history.length?'<section class="dashboard-detail-section"><h3>전표 수정 이력</h3>'+history.map(h=>'<details class="dashboard-history"><summary>'+E(new Date(h.at).toLocaleString('ko-KR'))+' · '+E(h.action)+'</summary><pre>'+E(JSON.stringify({before:h.before,after:h.after},null,2))+'</pre></details>').join('')+'</section>':''));
 $('voucherBack').onclick=K.closeModal;
 if($('voucherEdit'))$('voucherEdit').onclick=()=>voucherForm(id);
 if($('voucherSchedule'))$('voucherSchedule').onclick=()=>openSchedule(v.sourceScheduleId);
}
function openEvent(event){
 if(event.kind==='schedule')return openSchedule(event.id);
 if(event.kind==='voucher')return openVoucher(event.id);
 if(event.kind==='contract')return openContract(event.id);
 if(event.kind==='maintenance')return openContract(event.id);
}
function dayDialog(date,events){
 if(events.length===0)return voucherForm(null,date);
 const rows=events.map((e,i)=>'<button type="button" class="dashboard-drill-item" data-day="'+i+'"><span><b>'+E(e.text)+'</b><small>'+E(e.kind==='schedule'?'입금 일정':e.kind==='voucher'?'전표':e.kind==='contract'?'계약':'유지보수 청구')+'</small></span><span>상세 ›</span></button>').join('');
 K.openModal(date+' 일정 상세','<div class="dashboard-drill-list">'+rows+'</div><div class="form-actions"><button type="button" class="btn" id="dayClose">닫기</button><button type="button" class="btn primary" id="dayNewVoucher">＋ 이 날짜에 전표 등록</button></div>');
 $('dayClose').onclick=K.closeModal;
 $('dayNewVoucher').onclick=()=>voucherForm(null,date);
 $('modalContent').querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>openEvent(events[Number(b.dataset.day)]));
}
function render(){
 const d=K.data,base=new Date(2026,10+offset,1),prefix=monthPrefix(),end=new Date(base.getFullYear(),base.getMonth()+1,0).getDate();
 $('monthTitle').textContent=base.getFullYear()+'년 '+(base.getMonth()+1)+'월';
 $('today').textContent='2026.11';
 const vouchers=d.vouchers.filter(v=>v.date.startsWith(prefix)&&v.status==='approved');
 const sum=type=>vouchers.filter(v=>v.type===type).reduce((n,v)=>n+Number(v.amount),0);
 const active=d.contracts.filter(c=>c.start<=prefix+'-'+pad(end)&&c.end>=prefix+'-01');
 const regular=active.filter(c=>c.type==='maintenance'),projects=active.filter(c=>c.type==='project');
 const monthly=regular.reduce((n,c)=>n+Number(c.monthlyAmount),0);
 const relevant=d.schedules.filter(s=>s.date.startsWith(prefix)&&s.type==='receipt');
 const due=relevant.reduce((n,s)=>n+K.remaining(s),0);
 const metrics=[['유지보수 계약',regular.length+'건','월 청구 '+won(monthly)],['프로젝트 계약',projects.length+'건','계약 '+won(projects.reduce((n,c)=>n+c.contractAmount,0))],['정기 청구 예정',won(monthly),'월 청구일 기준'],['입금 예정 잔액',won(due),'미입금 예정액'],['매입·비용',won(sum('expense')),'확정 비용'],['관리손익',won(sum('billing')-sum('expense')),'청구 − 비용']];
 $('kpis').replaceChildren();
 metrics.forEach((m,i)=>{
  const btn=document.createElement('button');btn.type='button';btn.className='kpi dashboard-kpi';
  btn.innerHTML='<small>'+E(m[0])+'</small><strong>'+E(m[1])+'</strong><span class="hint">'+E(m[2])+'</span><span class="dashboard-open-note">상세 보기 ›</span>';
  btn.onclick=()=>{
   if(i===0||i===1||i===2){
    const cs=i===1?projects:regular;
    listDialog(m[0],cs.map(c=>({id:c.id,title:c.title,subtitle:K.partyName(c.partyId),value:i===2?won(c.monthlyAmount):won(c.contractAmount)})),prefix+' 기준 계약',item=>openContract(item.id));
   }else if(i===3){
    listDialog(m[0],relevant.map(s=>({id:s.id,title:s.title,subtitle:contract(s.contractId)?.title+' · '+s.date,value:won(K.remaining(s))})),prefix+' 입금일정',item=>openSchedule(item.id));
   }else{
    const vs=vouchers.filter(v=>i===4?v.type==='expense':v.type==='billing'||v.type==='expense');
    listDialog(m[0],vs.map(v=>({id:v.id,title:v.title,subtitle:v.date+' · '+K.partyName(v.partyId),value:won(v.amount)})),prefix+' 확정 전표',item=>openVoucher(item.id));
   }
  };
  $('kpis').append(btn);
 });
 const events=[];
 for(const c of d.contracts){
  if(c.start.startsWith(prefix))events.push({date:c.start,color:'green',text:c.title+' 시작',kind:'contract',id:c.id});
  if(c.end.startsWith(prefix))events.push({date:c.end,color:'red',text:c.title+' 종료',kind:'contract',id:c.id});
  if(c.type==='maintenance'){
   const day=prefix+'-'+pad(Math.min(end,Number(c.billingDay||10)));
   if(c.start<=day&&c.end>=day)events.push({date:day,color:'blue',text:c.title+' 정기 청구 '+won(c.monthlyAmount),kind:'maintenance',id:c.id});
  }
 }
 for(const s of d.schedules)if(s.date.startsWith(prefix))events.push({date:s.date,color:'purple',text:s.title+' 예정 '+won(s.amount),kind:'schedule',id:s.id});
 for(const v of d.vouchers)if(v.date.startsWith(prefix)&&!(v.sourceScheduleId&&v.type==='billing'))
  events.push({date:v.date,color:'yellow',text:v.title+' '+won(v.amount),kind:'voucher',id:v.id});
 const first=base.getDay(),cells=Math.ceil((end+first)/7)*7,calendar=$('calendar');calendar.replaceChildren();
 for(const w of ['일','월','화','수','목','금','토']){
  const h=document.createElement('div');h.className='weekday';h.textContent=w;calendar.append(h);
 }
 for(let i=0;i<cells;i++){
  const n=i-first+1,cell=document.createElement('div');cell.className='day dashboard-day';
  if(n<1||n>end){cell.classList.add('empty');calendar.append(cell);continue}
  const date=prefix+'-'+pad(n),list=events.filter(e=>e.date===date);
  const dayNumber=document.createElement('button');dayNumber.type='button';dayNumber.className='dashboard-date';dayNumber.textContent=n;dayNumber.title=date+' 전표 등록';
  dayNumber.onclick=e=>{e.stopPropagation();voucherForm(null,date)};
  cell.append(dayNumber);
  for(const item of list.slice(0,4)){
   const b=document.createElement('button');b.type='button';b.className='event dashboard-event '+item.color;
   b.textContent=item.text;b.title=item.text;b.onclick=e=>{e.stopPropagation();openEvent(item)};cell.append(b);
  }
  if(list.length>4){
   const more=document.createElement('button');more.type='button';more.className='dashboard-more';
   more.textContent='+'+(list.length-4)+'건 더 보기';more.onclick=e=>{e.stopPropagation();dayDialog(date,list)};cell.append(more);
  }
  const add=document.createElement('button');add.className='dashboard-blank-action';add.type='button';add.title=date+' 새 전표 등록';
  add.setAttribute('aria-label',date+' 새 전표 등록');add.textContent='＋';
  add.onclick=e=>{e.stopPropagation();voucherForm(null,date)};
  cell.append(add);
  cell.onclick=()=>voucherForm(null,date);
  calendar.append(cell);
 }
 const rows=$('scheduleTable');rows.replaceChildren();
 d.schedules.filter(s=>s.type==='receipt').sort((a,b)=>a.date.localeCompare(b.date)).slice(0,16).forEach(s=>{
  const tr=document.createElement('tr'),c=contract(s.contractId);
  for(const x of [c?.title||'—',s.title,s.date,won(s.amount),won(K.paid(s.id)),won(K.remaining(s)),statusName(s)]){
   const td=document.createElement('td');td.textContent=x;tr.append(td);
  }
  tr.className='dashboard-row-link';tr.tabIndex=0;tr.setAttribute('role','button');
  tr.setAttribute('aria-label',s.title+' 상세');
  tr.onclick=()=>openSchedule(s.id);tr.onkeydown=e=>{if(e.key==='Enter')openSchedule(s.id)};
  rows.append(tr);
 });
 const expense=vouchers.filter(v=>v.type==='expense');
 $('evidence').replaceChildren();
 for(const [title,items] of [['비용전표',expense],['증빙 표시',expense.filter(v=>v.receipt)],['미첨부',expense.filter(v=>!v.receipt)]]){
  const btn=document.createElement('button');btn.className='dashboard-summary-row';btn.type='button';
  btn.innerHTML='<span>'+E(title)+'</span><strong>'+items.length+'건 ›</strong>';
  btn.onclick=()=>listDialog(title,items.map(v=>({id:v.id,title:v.title,subtitle:v.date,value:won(v.amount)})),prefix+' 비용전표',item=>openVoucher(item.id));
  $('evidence').append(btn);
 }
 $('profitTable').replaceChildren();
 for(const [title,amount,type] of [['확정 청구',sum('billing'),'billing'],['확정 비용',sum('expense'),'expense'],['관리손익',sum('billing')-sum('expense'),null]]){
  const b=document.createElement('button');b.type='button';b.className='dashboard-summary-row';
  b.innerHTML='<span>'+E(title)+'</span><strong>'+won(amount)+' ›</strong>';
  b.onclick=()=>listDialog(title,vouchers.filter(v=>!type||v.type===type||v.type==='expense').map(v=>({id:v.id,title:v.title,subtitle:v.date,value:won(v.amount)})),prefix+' 상세 전표',x=>openVoucher(x.id));
  $('profitTable').append(b);
 }
}
$('prev').onclick=()=>{offset--;render()};
$('next').onclick=()=>{offset++;render()};
$('today').onclick=()=>{offset=0;render()};
document.addEventListener('demo-data-change',render);
render();
