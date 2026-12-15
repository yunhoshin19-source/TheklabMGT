const K=window.KLAB,$=id=>document.getElementById(id);
let editId=null,oldRevision=0,originalSchedules=[],fileLabel='',currentDetailId=null,visible=[];
const formDialog=$('formDialog'),detailDialog=$('detailDialog'),partyLookupDialog=$('partyLookupDialog');
const value=id=>$(id).value;
function formError(message){$('formMessage').textContent=message;$('formMessage').className='message bad'}
function reset(){
 editId=null;oldRevision=0;originalSchedules=[];fileLabel='';
 $('form').reset();$('formTitle').textContent='계약 등록';$('no').value='KLAB-'+Date.now().toString().slice(-8);
 $('signed').value='2026-11-18';$('start').value='2026-11-18';$('end').value='2027-11-17';
 $('scheduleEntries').replaceChildren();$('historyPanel').hidden=true;$('paymentPanel').hidden=true;$('fileName').textContent='';
 $('type').disabled=false;typeChange();setParty(null);$('message').textContent='';$('formMessage').textContent='';
}
function typeChange(){const isM=value('type')==='maintenance';$('monthlyField').hidden=!isM;$('billDayField').hidden=!isM;$('scheduleArea').hidden=isM}
function setParty(p){
 $('partyId').value=p?.id||'';
 $('partyName').value=p?.name||'';
 $('partyRegistration').value=p?.type==='business'?(p.registration||''):'';
}
function selectedParty(){return K.data.parties.find(p=>p.id===$('partyId').value)||null}
function drawPartyLookup(){
 const type=$('partyLookupType').value,term=$('partyLookupTerm').value.trim().toLocaleLowerCase('ko-KR'),number=term.replace(/\D/g,'');
 const matches=K.data.parties.filter(p=>{
  if(type&&p.type!==type)return false;
  if(!term)return true;
  return [p.name,p.registration,p.representative,p.contact,p.email,p.mainPhone,p.contactPhone].some(v=>
   String(v||'').toLocaleLowerCase('ko-KR').includes(term))||
   (number.length>=3&&String(p.registration||'').replace(/\D/g,'').includes(number));
 }).sort((a,b)=>a.name.localeCompare(b.name,'ko'));
 const tbody=$('partyLookupRows');tbody.replaceChildren();
 for(const p of matches){
  const tr=document.createElement('tr');
  for(const value of [p.type==='business'?'사업자':'개인',p.name,p.type==='business'?(p.registration||'—'):'—',p.representative||'—',p.contact||'—']){
   const td=document.createElement('td');td.textContent=value;tr.append(td);
  }
  const td=document.createElement('td'),btn=document.createElement('button');
  btn.type='button';btn.className='btn primary';btn.textContent='선택';
  btn.onclick=()=>{setParty(p);closePartyLookup();$('formMessage').textContent='';$('partyName').focus()};
  td.append(btn);tr.append(td);tbody.append(tr);
 }
 $('partyLookupCount').textContent='전체 '+K.data.parties.length+'건 · 조회 '+matches.length+'건';
 $('partyLookupEmpty').hidden=matches.length>0;
}
function openPartyLookup(){
 $('partyLookupType').value='';$('partyLookupTerm').value='';
 drawPartyLookup();partyLookupDialog.hidden=false;
 // Open the selector above the contract form but keep form data unchanged.
 $('partyLookupTerm').focus();
}
function closePartyLookup(){
 partyLookupDialog.hidden=true;
 $('lookupParty').focus();
}
$('lookupParty').onclick=openPartyLookup;
$('closePartyLookup').onclick=closePartyLookup;
$('cancelPartyLookup').onclick=closePartyLookup;
$('partyLookupTerm').oninput=drawPartyLookup;
$('partyLookupType').onchange=drawPartyLookup;
$('partyLookupReset').onclick=()=>{$('partyLookupType').value='';$('partyLookupTerm').value='';drawPartyLookup();$('partyLookupTerm').focus()};
partyLookupDialog.addEventListener('click',e=>{if(e.target===partyLookupDialog)closePartyLookup()});
partyLookupDialog.addEventListener('keydown',e=>{
 if(e.key==='Escape'){e.stopPropagation();closePartyLookup();return}
 if(e.key!=='Tab')return;
 const items=[...partyLookupDialog.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),a[href]')];
 if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items.at(-1).focus()}
 else if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0].focus()}
});

function draw(){
 const text=String($('searchTerm').value||'').trim().toLocaleLowerCase('ko-KR');
 const type=$('searchType').value,status=$('searchStatus').value,sort=$('sortBy').value;
 visible=K.data.contracts.filter(c=>
  (!type||c.type===type)&&(!status||c.status===status)&&
  (!text||[c.no,c.title,K.partyName(c.partyId),K.data.parties.find(p=>p.id===c.partyId)?.registration,c.memo].some(v=>String(v||'').toLocaleLowerCase('ko-KR').includes(text)))
 );
 visible.sort((a,b)=>sort==='name'?a.title.localeCompare(b.title,'ko')
   :sort==='amount'?Number(b.contractAmount)-Number(a.contractAmount)
   :String(b.signed||b.start).localeCompare(String(a.signed||a.start)));
 const body=$('rows');body.replaceChildren();
 const statuses={draft:'작성 중',review:'검토 중',active:'진행 중',completed:'종료',terminated:'해지',cancelled:'취소'};
 for(const c of visible){
  const tr=document.createElement('tr');
  const party=K.data.parties.find(p=>p.id===c.partyId);
  const vals=[c.no,K.partyName(c.partyId),party?.type==='business'?(party.registration||'—'):'—',c.title,c.type==='maintenance'?'유지보수':'프로젝트',K.money(c.contractAmount),c.type==='maintenance'?K.money(c.monthlyAmount):'—'];
  vals.forEach((v,i)=>{const td=document.createElement('td');
   if(i===3){const button=document.createElement('button');button.type='button';button.className='master-name';button.textContent=v;button.onclick=()=>detail(c.id);td.append(button)}
   else td.textContent=v;tr.append(td);
  });
  const statusCell=document.createElement('td'),badge=document.createElement('span');
  badge.className='master-status '+c.status;badge.textContent=statuses[c.status]||c.status;
  statusCell.append(badge);tr.append(statusCell);
  const cell=document.createElement('td');cell.className='master-actions';
  const view=document.createElement('button');view.className='btn';view.type='button';view.textContent='상세';view.onclick=()=>detail(c.id);
  const modify=document.createElement('button');modify.className='btn';modify.type='button';modify.textContent='수정';modify.onclick=()=>edit(c.id);
  cell.append(view,modify);tr.append(cell);body.append(tr);
 }
 $('resultCount').textContent='전체 '+K.data.contracts.length+'건 · 조회 '+visible.length+'건';
 $('emptyState').hidden=visible.length!==0;
}

function scheduleLine(s={}){
 const row=document.createElement('div');row.className='master-schedule-row';row.dataset.id=s.id||'';
 const select=document.createElement('select');for(const [v,l] of [['receipt','입금 예정'],['billing','청구 예정'],['milestone','마일스톤']])select.add(new Option(l,v));select.value=s.type||'receipt';
 const title=document.createElement('input');title.placeholder='계약금 / 중도금 / 잔금';title.value=s.title||'';
 const date=document.createElement('input');date.type='date';date.value=s.date||'';
 const amount=document.createElement('input');amount.type='number';amount.min='0';amount.value=s.amount??'';amount.placeholder='원';
 const del=document.createElement('button');del.type='button';del.className='btn danger';del.textContent='삭제';
 const linked=s.id&&K.paid(s.id)>0;if(linked){del.disabled=true;del.title='입금이 연결된 일정은 삭제할 수 없습니다.';select.disabled=true;date.disabled=true}
 del.onclick=()=>row.remove();
 for(const element of [select,title,date,amount,del]){const box=document.createElement('div');box.className='field';box.append(element);row.append(box)}
 row.values=()=>({id:row.dataset.id||undefined,type:select.value,title:title.value.trim(),date:date.value,amount:Number(amount.value)});

 $('scheduleEntries').append(row)
}
function history(){
 const rows=K.data.histories.filter(x=>x.contractId===editId).slice().reverse();$('historyPanel').hidden=false;$('history').replaceChildren();
 for(const h of rows){const div=document.createElement('div');div.className='history-row';const lead=document.createElement('div');lead.textContent=new Date(h.at).toLocaleString('ko-KR')+' · '+h.action;div.append(lead);
 const details=document.createElement('details'),sum=document.createElement('summary');sum.textContent='변경 전·후 확인';const pre=document.createElement('pre');pre.textContent=JSON.stringify({before:h.before,after:h.after},null,2);details.append(sum,pre);div.append(details);$('history').append(div)}
}
function billingTimeline(scheduleId){
 const entries=K.data.billingEvents.filter(x=>x.scheduleId===scheduleId);
 return entries.map(e=>'<div class="history-row"><strong>'+K.esc(e.effectiveDate)+' · '+K.esc(({OPEN:'오픈',INVOICE_ISSUED:'세금계산서발행',PARTIAL_RECEIPT:'부분입금',PAID:'입금처리',SCHEDULE_UPDATED:'일정수정',SCHEDULE_REMOVED:'일정삭제',LEGACY_RECEIPT_IMPORTED:'기존 입금기록 이관',LEGACY_INVOICE_DATE_UNVERIFIED:'발행일 재확인'})[e.action]||e.action)+'</strong><span class="help"> · 기록 '+K.esc(new Date(e.at).toLocaleString('ko-KR'))+'</span><details><summary>변경 전·후 보기</summary><pre>'+K.esc(JSON.stringify({before:e.before,after:e.after},null,2))+'</pre></details></div>').join('');
}
function payments(){
 const c=K.data.contracts.find(x=>x.id===editId);$('paymentPanel').hidden=!c||c.type!=='project';if(!c||c.type!=='project')return;
 const body=$('payments');body.replaceChildren();
 for(const s of K.data.schedules.filter(x=>x.contractId===editId&&x.type==='receipt')){
  const v=BillingFlow.bill(K.data,s),stage=BillingFlow.stage(K.data,s);
  const tr=document.createElement('tr');
  for(const val of [s.title,s.date,K.money(s.amount),K.money(K.paid(s.id)),K.money(K.remaining(s)),BillingFlow.labels[stage],v?.openedOn||'—',v?.invoiceIssuedOn||'—',v?.paidOn||'—']){
   const td=document.createElement('td');td.textContent=val;tr.append(td);
  }
  const cell=document.createElement('td');
  if(stage==='open'){
   const issue=document.createElement('button');issue.type='button';issue.className='btn primary';issue.textContent='세금계산서 발행';
   issue.onclick=()=>issueModal(s);cell.append(issue);
  }else if(stage==='issued'){
   const pay=document.createElement('button');pay.type='button';pay.className='btn primary';pay.textContent='입금 등록';
   pay.onclick=()=>receiptModal(s);cell.append(pay);
  }else cell.textContent='완납';
  const historyButton=document.createElement('button');historyButton.type='button';historyButton.className='btn';historyButton.textContent='로그';
  historyButton.onclick=()=>K.openModal('청구·입금 처리 이력',billingTimeline(s.id)||'<p class="help">이력이 없습니다.</p>');
  cell.append(historyButton);tr.append(cell);body.append(tr);
 }
}
function issueModal(s){
 K.openModal('세금계산서 발행 처리','<p class="help">'+K.esc(s.title)+' · 예정금액 '+K.money(s.amount)+'</p><form id="invoiceForm"><div class="field"><label for="invoiceDate">세금계산서 발행일</label><input type="date" id="invoiceDate" value="'+new Date().toISOString().slice(0,10)+'" required></div><div class="form-actions"><button class="btn primary" type="submit">발행 처리</button></div></form>');
 document.getElementById('invoiceForm').onsubmit=e=>{e.preventDefault();try{
  BillingFlow.issue(K.data,s.id,document.getElementById('invoiceDate').value);
  K.save();K.closeModal();detail(s.contractId);K.showMessage('세금계산서 발행일과 상태를 기록했습니다.');
 }catch(error){alert(error.message)}};
}
function receiptModal(s){
 const remaining=K.remaining(s);
 K.openModal('실제 입금전표 연결','<p class="help">'+K.esc(s.title)+' · 미입금 '+K.money(remaining)+'</p><form id="receiptForm"><div class="form-grid"><div class="field"><label>입금일</label><input type="date" id="paidDate" value="'+new Date().toISOString().slice(0,10)+'" required></div><div class="field"><label>실제 입금액</label><input type="number" id="paidAmount" min="1" max="'+remaining+'" value="'+remaining+'" required></div><div class="field"><label>전표명</label><input id="paidTitle" required value="'+K.esc(s.title)+' 입금"></div></div><div class="form-actions"><button class="btn primary" type="submit">입금전표 등록</button></div></form>');
 document.getElementById('receiptForm').onsubmit=e=>{e.preventDefault();try{
  BillingFlow.receive(K.data,s.id,document.getElementById('paidDate').value,Number(document.getElementById('paidAmount').value),document.getElementById('paidTitle').value);
  K.save();K.closeModal();detail(s.contractId);K.showMessage('입금일과 입금액을 기록했습니다.');
 }catch(error){alert(error.message)}};
}
function edit(id){
 const c=K.data.contracts.find(x=>x.id===id);if(!c)return;editId=id;oldRevision=c.revision||1;fileLabel=c.fileLabel||'';setParty(K.data.parties.find(p=>p.id===c.partyId));
 for(const [key,v] of Object.entries({type:c.type,status:c.status,no:c.no,title:c.title,signed:c.signed,start:c.start,end:c.end,contractAmount:c.contractAmount,monthlyAmount:c.monthlyAmount??'',billDay:c.billingDay||10,vat:c.vat||'taxable',renew:String(!!c.autoRenew),notice:c.noticeDays??30,memo:c.memo||''})){if($(key))$(key).value=v}
 $('type').disabled=true;typeChange();$('fileName').textContent=fileLabel?'첨부 파일명: '+fileLabel:'';
 $('scheduleEntries').replaceChildren();originalSchedules=K.data.schedules.filter(x=>x.contractId===id).map(x=>({...x}));for(const s of originalSchedules)scheduleLine(s);
 $('formTitle').textContent='계약 수정 · 버전 '+oldRevision;openFormDialog();
}
$('form').onsubmit=e=>{
 e.preventDefault();
 if(!selectedParty())return formError('거래처 조회 버튼으로 거래처를 선택해주세요.');
 const type=value('type'),contractAmount=Number(value('contractAmount')),monthlyAmount=type==='maintenance'?Number(value('monthlyAmount')):null;
 if(value('end')<value('start'))return formError('계약 종료일은 시작일 이후여야 합니다.');
 if(!Number.isSafeInteger(contractAmount)||contractAmount<0||type==='maintenance'&&(!Number.isSafeInteger(monthlyAmount)||monthlyAmount<0))return formError('계약금액을 확인하세요.');
 const id=editId||K.id('ct');
 const c={id,partyId:value('partyId'),type,status:value('status'),no:value('no').trim(),title:value('title').trim(),signed:value('signed'),start:value('start'),end:value('end'),contractAmount,monthlyAmount,billingDay:type==='maintenance'?Number(value('billDay')):null,vat:value('vat'),autoRenew:value('renew')==='true',noticeDays:Number(value('notice')),memo:value('memo'),fileLabel:document.getElementById('file').files[0]?.name||fileLabel,revision:editId?oldRevision+1:1};
 if(K.data.contracts.some(x=>x.no===c.no&&x.id!==c.id))return formError('계약번호가 중복되었습니다.');
 let newSchedules=[];
 if(type==='project'){newSchedules=[...document.querySelectorAll('#scheduleEntries .master-schedule-row')].map(x=>x.values());
  if(newSchedules.some(x=>!x.title||!x.date||!Number.isSafeInteger(x.amount)||x.amount<0))return formError('프로젝트 입금 일정 입력을 확인하세요.');
  const old=K.data.schedules.filter(x=>x.contractId===id);
  for(const s of old){const next=newSchedules.find(x=>x.id===s.id),p=K.paid(s.id);if(p>0&&(!next||next.amount<p||next.date!==s.date||next.type!==s.type))return formError('실제 입금이 연결된 일정은 삭제·날짜 변경하거나 입금액보다 작게 조정할 수 없습니다.')}
 }
 const nextSchedules=type==='project'?newSchedules.map(x=>({id:x.id||K.id('sch'),contractId:id,...x})):null;
 try{if(type==='project')BillingFlow.validateReconcile(K.data,id,nextSchedules,originalSchedules)}catch(err){return formError(err.message)}
 const existingContract=K.data.contracts.find(x=>x.id===id);
 if(existingContract&&(existingContract.title!==c.title||existingContract.partyId!==c.partyId)&&
   K.data.schedules.some(schedule=>schedule.contractId===id&&
    (BillingFlow.bill(K.data,schedule)?.invoiceIssuedOn||BillingFlow.receiptTotal(K.data,schedule)>0)))
  return formError('세금계산서 발행·입금된 계약의 거래처나 계약명을 변경하려면 정정 처리 절차가 필요합니다.');
 const old=existingContract,ix=K.data.contracts.findIndex(x=>x.id===id);
 if(ix>=0)K.data.contracts[ix]=c;else K.data.contracts.push(c);
 if(type==='project')BillingFlow.reconcile(K.data,id,nextSchedules,originalSchedules);
 K.data.histories.push({id:K.id('h'),contractId:id,at:new Date().toISOString(),action:old?'UPDATE':'CREATE',before:old?{contract:old,schedules:originalSchedules}:null,after:{contract:c,schedules:K.data.schedules.filter(s=>s.contractId===id)}});
 K.save();closeFormDialog();draw();K.showMessage('계약·입금 일정·자동 청구전표를 동기화하고 변경이력을 저장했습니다.');
};
function openFormDialog(){
 formDialog.hidden=false;document.body.classList.add('master-modal-open');
 $('lookupParty').focus();
}
function closeFormDialog(){
 formDialog.hidden=true;document.body.classList.remove('master-modal-open');
 $('createBtn').focus();
}
function closeDetailDialog(){
 detailDialog.hidden=true;document.body.classList.remove('master-modal-open');
 $('createBtn').focus();
}
function detail(id){
 const c=K.data.contracts.find(x=>x.id===id);if(!c)return;
 currentDetailId=id;editId=id;
 const labels={draft:'작성 중',review:'검토 중',active:'진행 중',completed:'종료',terminated:'해지'};
 const pairs=[['계약번호',c.no],['계약명',c.title],['거래처',K.partyName(c.partyId)],['사업자등록번호',K.data.parties.find(p=>p.id===c.partyId)?.registration||'—'],['계약 유형',c.type==='maintenance'?'유지보수':'프로젝트'],
 ['계약 상태',labels[c.status]||c.status],['총 계약금액',K.money(c.contractAmount)],['계약일',c.signed],['계약 기간',c.start+' ~ '+c.end],
 ['부가세',c.vat],['자동갱신',c.autoRenew?'예':'아니오']];
 if(c.type==='maintenance')pairs.push(['월 청구금액',K.money(c.monthlyAmount)],['매월 청구일',String(c.billingDay||'—')+'일']);
 if(c.memo)pairs.push(['메모',c.memo]);
 if(c.fileLabel)pairs.push(['계약서',c.fileLabel+' (파일명만 기록)']);
 const summary=$('contractSummary');summary.replaceChildren();
 const grid=document.createElement('div');grid.className='master-info-grid';
 for(const [name,val] of pairs){const item=document.createElement('div');item.className='master-info-item';
  const label=document.createElement('small');label.textContent=name;
  const strong=document.createElement('strong');strong.textContent=val??'—';
  item.append(label,strong);grid.append(item)}
 summary.append(grid);
 history();payments();
 $('detailTitle').textContent='계약 상세조회 · '+c.no;
 detailDialog.hidden=false;document.body.classList.add('master-modal-open');$('closeDetail').focus();
}
function preventOverlayClose(el,close){
 el.addEventListener('click',e=>{if(e.target===el)close()});
 el.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();close();return}
  if(e.key!=='Tab')return;
  const items=[...el.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled])')].filter(x=>!x.closest('[hidden]'));
  if(!items.length)return;
  if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items.at(-1).focus()}
  if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0].focus()}
 });
}
preventOverlayClose(formDialog,closeFormDialog);
preventOverlayClose(detailDialog,closeDetailDialog);
$('closeForm').onclick=closeFormDialog;
$('cancelForm').onclick=closeFormDialog;
$('closeDetail').onclick=closeDetailDialog;
$('closeDetailBottom').onclick=closeDetailDialog;
$('createBtn').onclick=()=>{reset();openFormDialog()};
$('editFromDetail').onclick=()=>{const id=currentDetailId;closeDetailDialog();edit(id)};
$('searchForm').onsubmit=e=>{e.preventDefault();draw()};
$('searchTerm').oninput=draw;
$('searchType').onchange=draw;
$('searchStatus').onchange=draw;
$('sortBy').onchange=draw;
$('resetSearch').onclick=()=>{$('searchForm').reset();$('sortBy').value='latest';draw()};
$('csv').onclick=()=>K.downloadCsv('THEKLAB_계약조회.csv',[
 ['계약번호','거래처','사업자등록번호','계약명','구분','계약금액','월 청구금액','계약일','시작일','종료일','상태'],
 ...visible.map(c=>[c.no,K.partyName(c.partyId),K.data.parties.find(p=>p.id===c.partyId)?.registration||'',c.title,c.type,c.contractAmount,c.monthlyAmount||'',c.signed,c.start,c.end,c.status])
]);
$('clear').onclick=reset;$('type').onchange=typeChange;$('addSchedule').onclick=()=>scheduleLine();
document.addEventListener('demo-data-change',draw);
reset();draw();
