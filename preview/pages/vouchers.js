/* Standalone voucher master — searchable list, details, modal create/edit. */
const K=window.KLAB,$=id=>document.getElementById(id);
let editing=null,fileLabel='',currentDetail=null,visible=[];
const formDialog=$('formDialog'),detailDialog=$('detailDialog');
const typeName={billing:'청구',receipt:'입금',expense:'매입·비용',payment:'지급'};
function formError(message){$('formMessage').textContent=message;$('formMessage').className='message bad'}
function fillOptions(){
 const party=$('partyId'),contract=$('contractId'),partyValue=party.value,contractValue=contract.value;
 party.replaceChildren(new Option('선택 안 함',''));
 contract.replaceChildren(new Option('계약 미연결',''));
 for(const p of K.data.parties)party.add(new Option(p.name,p.id));
 for(const c of K.data.contracts)contract.add(new Option(c.title,c.id));
 party.value=partyValue||'';contract.value=contractValue||'';
}
function reset(){
 editing=null;fileLabel='';$('form').reset();fillOptions();
 $('date').value=new URLSearchParams(location.search).get('date')?.match(/^\d{4}-\d{2}-\d{2}$/)?.[0]||'2026-11-18';
 $('formTitle').textContent='전표 등록';$('receiptName').textContent='';$('message').textContent='';$('formMessage').textContent='';
}
function openForm(){
 formDialog.hidden=false;document.body.classList.add('master-modal-open');$('type').focus();
}
function closeForm(){
 formDialog.hidden=true;document.body.classList.remove('master-modal-open');$('createBtn').focus();
}
function closeDetail(){
 detailDialog.hidden=true;document.body.classList.remove('master-modal-open');$('createBtn').focus();
}
function billingSchedule(v){return K.data.schedules.find(x=>x.id===v.sourceScheduleId)}
function billingLabel(v){
 if(v.type==='billing'&&v.sourceScheduleId){
  const schedule=billingSchedule(v);return schedule?BillingFlow.labels[BillingFlow.stage(K.data,schedule)]:'—';
 }
 return v.status==='approved'?'확정':'임시저장';
}
function billingLogHtml(v){
 const events=K.data.billingEvents.filter(x=>x.scheduleId===v.sourceScheduleId).slice().reverse();
 const actions={OPEN:'오픈',SCHEDULE_UPDATED:'일정 수정',SCHEDULE_REMOVED:'일정 삭제',INVOICE_ISSUED:'세금계산서발행',PARTIAL_RECEIPT:'부분 입금',PAID:'입금처리',LEGACY_RECEIPT_IMPORTED:'기존 입금기록 이관',LEGACY_INVOICE_DATE_UNVERIFIED:'발행일 재확인'};
 return events.length?events.map(e=>'<div class="history-row"><b>'+K.esc(e.effectiveDate)+' · '+K.esc(actions[e.action]||e.action)+'</b><span class="help"> · 변경 기록 '+K.esc(new Date(e.at).toLocaleString('ko-KR'))+'</span><details><summary>변경 상세 보기</summary><pre>'+K.esc(JSON.stringify({before:e.before,after:e.after},null,2))+'</pre></details></div>').join(''):'<p class="help">로그가 없습니다.</p>';
}
function processBilling(v,action){
 const s=billingSchedule(v);if(!s)return;
 const remaining=Number(s.amount)-BillingFlow.receiptTotal(K.data,s);
 const title=action==='issue'?'세금계산서발행 처리':'실제 입금처리';
 const body=action==='issue'?
 '<form id="billingActionForm"><div class="field"><label>세금계산서 발행일</label><input type="date" id="billingDate" required value="'+new Date().toISOString().slice(0,10)+'"></div><div class="form-actions"><button class="btn primary">발행 기록</button></div></form>':
 '<form id="billingActionForm"><div class="form-grid"><div class="field"><label>입금일</label><input type="date" id="billingDate" required value="'+new Date().toISOString().slice(0,10)+'"></div><div class="field"><label>입금액 (잔액 '+K.money(remaining)+')</label><input type="number" id="billingAmount" min="1" max="'+remaining+'" value="'+remaining+'" required></div></div><div class="form-actions"><button class="btn primary">입금 기록</button></div></form>';
 closeDetail();
 K.openModal(title,body);
 document.getElementById('billingActionForm').onsubmit=e=>{e.preventDefault();try{
  const date=document.getElementById('billingDate').value;
  if(action==='issue')BillingFlow.issue(K.data,s.id,date);
  else BillingFlow.receive(K.data,s.id,date,Number(document.getElementById('billingAmount').value),s.title+' 입금');
  K.save();K.closeModal();draw();K.showMessage('청구 상태와 처리일 로그가 저장됐습니다.');
 }catch(err){alert(err.message)}};
}
function draw(){
 const m=$('month').value,kind=$('searchType').value,term=$('searchTerm').value.toLocaleLowerCase('ko-KR').trim(),sort=$('sortBy').value;
 visible=K.data.vouchers.filter(v=>
  (!m||v.date.startsWith(m))&&(!kind||v.type===kind)&&
  (!term||[v.title,K.partyName(v.partyId),K.data.contracts.find(c=>c.id===v.contractId)?.title,v.memo].some(x=>String(x||'').toLocaleLowerCase('ko-KR').includes(term)))
 );
 visible.sort((a,b)=>sort==='amount'?Number(b.amount)-Number(a.amount)
  :sort==='oldest'?a.date.localeCompare(b.date):b.date.localeCompare(a.date));
 const tbody=$('rows');tbody.replaceChildren();
 for(const v of visible){
  const tr=document.createElement('tr');
  for(const [i,x] of [v.date,typeName[v.type]||v.type,v.title,K.partyName(v.partyId),K.money(v.amount)].entries()){
   const td=document.createElement('td');
   if(i===2){const btn=document.createElement('button');btn.className='master-name';btn.type='button';btn.textContent=x;btn.onclick=()=>detail(v.id);td.append(btn)}
   else td.textContent=x;tr.append(td);
  }
  const state=document.createElement('td'),status=document.createElement('span');
  const stage=v.sourceScheduleId?billingLabel(v):(v.status==='approved'?'확정':'임시저장');
  status.className='master-status '+(stage==='입금처리'?'active':v.status);status.textContent=stage;
  state.append(status);tr.append(state);
  const dates=document.createElement('td');dates.textContent=v.sourceScheduleId&&v.type==='billing'?(v.openedOn||'—')+' / '+(v.invoiceIssuedOn||'—')+' / '+(v.paidOn||'—'):'—';tr.append(dates);
  const action=document.createElement('td');action.className='master-actions';
  const show=document.createElement('button');show.type='button';show.className='btn';show.textContent='상세';show.onclick=()=>detail(v.id);
  const editBtn=document.createElement('button');editBtn.type='button';editBtn.className='btn';editBtn.textContent='수정';editBtn.onclick=()=>edit(v.id);
  if(v.sourceScheduleId&&v.type==='billing'){
   const schedule=billingSchedule(v),stage=schedule?BillingFlow.stage(K.data,schedule):null;
   if(stage==='open'||stage==='issued'){
    const step=document.createElement('button');step.className='btn primary';step.type='button';
    step.textContent=stage==='open'?'계산서 발행':'입금 처리';
    step.onclick=()=>processBilling(v,stage==='open'?'issue':'receive');action.append(step);
   }
  }else action.append(editBtn);
  action.prepend(show);tr.append(action);tbody.append(tr);
 }
 $('resultCount').textContent='전체 '+K.data.vouchers.length+'건 · 조회 '+visible.length+'건';
 $('emptyState').hidden=visible.length>0;
}
function detail(id){
 const v=K.data.vouchers.find(x=>x.id===id);if(!v)return;
 currentDetail=id;
 const pairs=[['전표 종류',typeName[v.type]||v.type],['전표명',v.title],['전표일자',v.date],
 ['공급가액',K.money(v.amount)],['부가세',K.money(v.vat)],['상태',v.status==='approved'?'확정':'임시저장'],
 ['거래처',K.partyName(v.partyId)],['연계 계약',K.data.contracts.find(c=>c.id===v.contractId)?.title||'—'],
 ['세금계산서',v.invoice?'발행':'미발행'],['오픈일',v.openedOn||'—'],['세금계산서 발행일',v.invoiceIssuedOn||'—'],['입금완료일',v.paidOn||'—'],
 ['청구 처리 상태',billingLabel(v)],['증빙파일',v.receipt? v.receipt+' (파일명만 보관)':'첨부 없음'],['메모',v.memo||'—']];
 const grid=document.createElement('div');grid.className='master-info-grid';
 for(const [label,data] of pairs){
  const wrap=document.createElement('div');wrap.className='master-info-item';
  const small=document.createElement('small');small.textContent=label;
  const strong=document.createElement('strong');strong.textContent=data;
  wrap.append(small,strong);grid.append(wrap);
 }
 $('voucherSummary').replaceChildren(grid);
 if(v.type==='billing'&&v.sourceScheduleId){
  const section=document.createElement('section');section.className='master-detail-section';
  const heading=document.createElement('h3');heading.textContent='청구·세금계산서·입금 처리일 이력';
  const log=document.createElement('div');log.innerHTML=billingLogHtml(v);section.append(heading,log);$('voucherSummary').append(section);
 }
 $('editFromDetail').hidden=!!v.sourceScheduleId;
 $('detailTitle').textContent='회계전표 상세조회';
 detailDialog.hidden=false;document.body.classList.add('master-modal-open');$('closeDetail').focus();
}
function edit(id){
 const v=K.data.vouchers.find(x=>x.id===id);if(!v)return;
 if(v.sourceScheduleId){K.showMessage('계약과 연결된 청구·입금 전표는 계약 일정 및 단계별 처리에서 변경해주세요.',false);return}
 editing=id;fillOptions();
 for(const [k,x] of Object.entries({date:v.date,type:v.type,title:v.title,amount:v.amount,partyId:v.partyId||'',contractId:v.contractId||'',vat:v.vat||0,status:v.status,invoice:String(!!v.invoice),memo:v.memo||''}))$(k).value=x;
 fileLabel=v.receipt||'';$('receiptName').textContent=fileLabel?'파일명: '+fileLabel+' (원본 파일은 저장되지 않음)':'';
 $('formTitle').textContent='전표 수정';openForm();
}
function handleSave(e){
 e.preventDefault();
 const amount=Number($('amount').value),vat=Number($('vat').value);
 if(!Number.isSafeInteger(amount)||amount<0||!Number.isSafeInteger(vat)||vat<0)return formError('금액을 확인하세요.');
 const type=$('type').value,prior=K.data.vouchers.find(x=>x.id===editing);
 if(prior?.sourceScheduleId)return formError('계약 연동 전표는 직접 수정할 수 없습니다.');
 if(prior&&K.data.allocations.some(x=>x.voucherId===prior.id)){
  if(type!==prior.type||amount!==prior.amount||$('date').value!==prior.date)return formError('입금 일정과 연결된 전표는 금액·일자·종류 변경이 제한됩니다.');
 }
 const v={id:editing||K.id('v'),type,date:$('date').value,title:$('title').value.trim(),amount,vat,partyId:$('partyId').value||null,contractId:$('contractId').value||null,status:$('status').value,invoice:$('invoice').value==='true',receipt:$('receiptFile').files[0]?.name||fileLabel,memo:$('memo').value};
 const idx=K.data.vouchers.findIndex(x=>x.id===v.id);if(idx>=0)K.data.vouchers[idx]=v;else K.data.vouchers.push(v);
 K.save();closeForm();draw();K.showMessage('전표가 데모 저장소에 반영되었습니다.');
}
function modalKeys(el,close){
 el.onclick=e=>{if(e.target===el)close()};
 el.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.stopPropagation();close();return}
  if(e.key!=='Tab')return;
  const controls=[...el.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled])')].filter(x=>!x.closest('[hidden]'));
  if(!controls.length)return;
  if(e.shiftKey&&document.activeElement===controls[0]){e.preventDefault();controls.at(-1).focus()}
  else if(!e.shiftKey&&document.activeElement===controls.at(-1)){e.preventDefault();controls[0].focus()}
 });
}
modalKeys(formDialog,closeForm);modalKeys(detailDialog,closeDetail);
$('closeForm').onclick=closeForm;
$('cancelForm').onclick=closeForm;
$('closeDetail').onclick=closeDetail;
$('closeDetailBottom').onclick=closeDetail;
$('editFromDetail').onclick=()=>{const id=currentDetail;closeDetail();edit(id)};
$('createBtn').onclick=()=>{reset();openForm()};
$('form').onsubmit=handleSave;
$('clear').onclick=reset;
$('searchForm').onsubmit=e=>{e.preventDefault();draw()};
$('searchTerm').oninput=draw;
$('searchType').onchange=draw;
$('month').onchange=draw;
$('sortBy').onchange=draw;
$('resetSearch').onclick=()=>{$('searchForm').reset();$('sortBy').value='recent';draw()};
$('csv').onclick=()=>K.downloadCsv('THEKLAB_전표조회.csv',[
 ['일자','구분','전표명','거래처','공급가액','부가세','상태','오픈일','세금계산서발행일','입금완료일','증빙파일명'],
 ...visible.map(v=>[v.date,v.type,v.title,K.partyName(v.partyId),v.amount,v.vat,billingLabel(v),v.openedOn||'',v.invoiceIssuedOn||'',v.paidOn||'',v.receipt||''])
]);
document.addEventListener('demo-data-change',draw);
$('month').value=new URLSearchParams(location.search).get('date')?.slice(0,7)||'2026-11';
reset();draw();
