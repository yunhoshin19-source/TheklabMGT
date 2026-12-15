/* Standalone counterparties demo page: filter, detail and modal CRUD. */
const K=window.KLAB;
const $=id=>document.getElementById(id);
let editing=null, visible=[], lastFocus=null, attachmentRemoved=false;
let previewObjectURL=null, previewReturnFocus=null;
const dialog=$('partyDialog');
const normalize=s=>String(s??'').toLocaleLowerCase('ko-KR').replace(/\s+/g,' ').trim();
const digits=s=>String(s??'').replace(/\D/g,'');
const linked=p=>K.data.contracts.filter(c=>c.partyId===p.id);
const typeLabel=type=>type==='business'?'사업자':'개인';
const extraFields=['address','corporateNumber','businessType','businessItem','representative','mainPhone','contactPhone','taxEmail'];
const fileDialog=$('filePreview');
function closeFilePreview(){
 if(fileDialog.hidden)return;
 fileDialog.hidden=true;document.body.classList.remove('party-file-preview-open');
 $('filePreviewBody').replaceChildren();
 if(previewObjectURL){URL.revokeObjectURL(previewObjectURL);previewObjectURL=null}
 if(previewReturnFocus?.isConnected)previewReturnFocus.focus();
}
function openFilePreview(title,file,kind,party){
 closeFilePreview();
 previewReturnFocus=document.activeElement;
 $('filePreviewTitle').textContent='사업자등록증 미리보기';
 $('filePreviewHelp').textContent=title;
 const body=$('filePreviewBody');
 body.replaceChildren();
 const warning=document.createElement('p');warning.className='party-preview-warning';
 warning.textContent='공개 데모용 미리보기 · 실제 사업자등록증이나 개인정보가 포함된 파일은 사용하지 마세요.';
 body.append(warning);
 if(file){
  previewObjectURL=URL.createObjectURL(file);
  if(kind.startsWith('image/')){
   const img=document.createElement('img');img.src=previewObjectURL;img.alt=title+' 미리보기';img.className='party-document-image';body.append(img);
  }else if(kind==='application/pdf'){
   const frame=document.createElement('iframe');frame.src=previewObjectURL;
   frame.title=title+' PDF 미리보기';frame.className='party-document-pdf';
   body.append(frame);
   const link=document.createElement('a');link.href=previewObjectURL;link.target='_blank';link.rel='noopener noreferrer';link.className='btn';
   link.textContent='PDF 새 탭에서 보기';body.append(link);
  }else throw Error('미리보기 불가능한 파일 형식입니다.');
 }else if(party&&party.id==='party-a'&&party.licenseFileName==='sample-license.pdf'){
  // Seeded example has no real original PDF, show an unambiguous fictitious preview.
  const sample=document.createElement('div');sample.className='party-sample-document';
  const heading=document.createElement('h3');heading.textContent='사업자등록증 · DEMO SAMPLE';
  const description=document.createElement('p');description.textContent='실제 발급 문서가 아닌 화면 시연용 가상 서식입니다.';
  sample.append(heading,description);
  for(const [key,val] of [['회사명',party.name],['등록번호',party.registration],['대표자명',party.representative||'예시 대표자'],['주소',party.address||'가상 주소'],['업태 / 종목',[party.businessType,party.businessItem].filter(Boolean).join(' / ')]]){
   const line=document.createElement('div');line.className='party-preview-sample-row';
   const label=document.createElement('span');label.textContent=key;const value=document.createElement('strong');value.textContent=val;
   line.append(label,value);sample.append(line)
  }
  const mark=document.createElement('div');mark.className='party-sample-watermark';mark.textContent='SAMPLE / NOT VALID';
  sample.append(mark);body.append(sample);
 }else{
  const missing=document.createElement('div');missing.className='party-preview-missing';
  missing.textContent='등록된 파일명만 있고 원본 파일이 없습니다. 거래처 수정에서 테스트용 PDF 또는 이미지를 다시 선택하면 미리 볼 수 있습니다.';
  body.append(missing);
 }
 fileDialog.hidden=false;document.body.classList.add('party-file-preview-open');
 $('closeFilePreview').focus();
}
async function previewAttachment(partyId,pendingFile=null){
 try{
  if(pendingFile){
   const metadata=window.PartyAttachments.validate(pendingFile);
   openFilePreview(pendingFile.name,pendingFile,metadata.kind,null);return;
  }
  const party=K.data.parties.find(p=>p.id===partyId);
  if(!party?.licenseFileName)return;
  const stored=await window.PartyAttachments.get(partyId);
  if(stored?.file){
   const metadata=window.PartyAttachments.validate(stored.file);
   openFilePreview(stored.name||party.licenseFileName,stored.file,stored.kind||metadata.kind,null);
  }else openFilePreview(party.licenseFileName,null,null,party);
 }catch(e){K.showMessage('미리보기를 열 수 없습니다: '+e.message,false)}
}
$('closeFilePreview').onclick=closeFilePreview;
$('closeFilePreviewBottom').onclick=closeFilePreview;
fileDialog.addEventListener('click',e=>{if(e.target===fileDialog)closeFilePreview()});
fileDialog.addEventListener('keydown',e=>{
 if(e.key==='Escape'){e.stopPropagation();closeFilePreview();return}
 if(e.key!=='Tab')return;
 const focusable=[...fileDialog.querySelectorAll('button:not([disabled]),a[href]')];
 const first=focusable[0],last=focusable.at(-1);
 if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
 else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeFilePreview()});
function refreshAttachmentActions(p){
 const pending=$('licenseFile').files[0];
 const hasPrevious=!!p?.licenseFileName&&!attachmentRemoved;
 $('previewFormAttachment').hidden=!(pending||hasPrevious);
 $('removeFormAttachment').hidden=!(pending||hasPrevious);
}
$('licenseFile').onchange=()=>{
 attachmentRemoved=false;
 const file=$('licenseFile').files[0];
 if(file){
  try{window.PartyAttachments.validate(file);$('licenseHint').textContent='선택한 파일: '+file.name+' (이 브라우저에만 저장 · 실제 파일 사용 금지)'}
  catch(e){$('formMessage').textContent=e.message;$('licenseFile').value=''}
 }
 refreshAttachmentActions(editing?K.data.parties.find(p=>p.id===editing):null);
};
$('previewFormAttachment').onclick=()=>{
 const file=$('licenseFile').files[0];
 if(file)previewAttachment(null,file);
 else if(editing)previewAttachment(editing);
};
$('removeFormAttachment').onclick=()=>{
 attachmentRemoved=true;$('licenseFile').value='';
 $('licenseHint').textContent='첨부 삭제가 선택되었습니다. 저장 버튼을 누르면 반영됩니다.';
 refreshAttachmentActions(null);
};
function fieldValues(p){
 $('kind').value=p?.type||'business';$('name').value=p?.name||'';
 $('registration').value=p?.registration||'';$('contact').value=p?.contact||'';
 $('email').value=p?.email||'';$('note').value=p?.note||'';
 for(const id of extraFields)$(id).value=p?.[id]||'';
 // Existing saved demo contacts used 'phone'; retain compatibility on edit.
 if(!p?.contactPhone)$('contactPhone').value=p?.phone||'';
 $('licenseFile').value='';
 attachmentRemoved=false;
 $('licenseHint').textContent=p?.licenseFileName
   ?'데모 첨부 파일명: '+p.licenseFileName+' (파일 자체는 보관하지 않음)'
   :'데모에서는 파일 내용 없이 파일명만 표시합니다. 실제 사업자등록증은 첨부하지 마세요.';
 toggleType();refreshAttachmentActions(p);
}
function toggleType(){
 const individual=$('kind').value==='individual';
 document.querySelectorAll('#partyDialog .business-only').forEach(el=>{
  el.hidden=individual;el.querySelectorAll('input').forEach(input=>input.disabled=individual);
 });
 document.querySelectorAll('#partyDialog .individual-only').forEach(el=>{el.hidden=!individual});
}
function openParty(id=null){
 const p=id?K.data.parties.find(x=>x.id===id):null;
 if(id&&!p)return;
 lastFocus=document.activeElement;editing=p?.id||null;
 $('form').reset();fieldValues(p);
 $('partyDialogTitle').textContent=p?'거래처 수정':'거래처 등록';
 $('saveParty').textContent=p?'변경사항 저장':'거래처 저장';
 $('formMessage').textContent='';
 dialog.hidden=false;document.body.classList.add('party-modal-open');
 $('kind').focus();
}
function closeParty(){
 if(dialog.hidden)return;
 dialog.hidden=true;document.body.classList.remove('party-modal-open');editing=null;
 if(lastFocus&&lastFocus.isConnected&&typeof lastFocus.focus==='function')lastFocus.focus();
 else $('addParty').focus();
}
function detail(id){
 const p=K.data.parties.find(x=>x.id===id);if(!p)return;
 const contracts=linked(p);
 const value=x=>K.esc(x||'—');
 const row=(name,v)=>'<div class="party-detail-row"><span>'+name+'</span><strong>'+value(v)+'</strong></div>';
 const cList=contracts.length?'<div class="party-contracts">'+contracts.map(c=>'<div class="party-contract-item"><b>'+K.esc(c.title)+'</b><span>'+K.esc(c.no||'')+' · '+(c.type==='maintenance'?'유지보수':'프로젝트')+'</span></div>').join('')+'</div>':'<p class="help">연결된 계약이 없습니다.</p>';
 K.openModal('거래처 상세 조회','<div class="party-detail">'
 +row('구분',typeLabel(p.type))+row('회사명 / 성명',p.name)+row('주소',p.address)
 +(p.type==='business'?row('사업자등록번호',p.registration)+row('법인등록번호',p.corporateNumber)
 +row('업태',p.businessType)+row('종목',p.businessItem)+row('대표자명',p.representative):row('주민등록번호','보안상 프리뷰 조회 불가'))
 +row('담당자명',p.contact)+row('대표연락처',p.mainPhone||p.phone)
 +row('담당자연락처',p.contactPhone||p.phone)+row('담당자 Email 1',p.email)
 +row('세금계산서 Email',p.taxEmail)
 +(p.type==='business'?row('사업자등록증',p.licenseFileName||'첨부 없음')
  +(p.licenseFileName?'<div class="party-attachment-detail"><button type="button" class="btn primary" id="previewDetailAttachment">📄 첨부파일 미리보기</button><span class="help">브라우저 데모 저장 파일 또는 샘플 문서</span></div>':''):'')
 +row('메모',p.note)+'<h3>연결 계약 ('+contracts.length+'건)</h3>'+cList
 +'<div class="form-actions"><button class="btn" type="button" id="closeDetail">닫기</button><button class="btn primary" type="button" id="editFromDetail">수정</button></div></div>');
 $('closeDetail').onclick=K.closeModal;
 if($('previewDetailAttachment'))$('previewDetailAttachment').onclick=()=>previewAttachment(p.id);
 $('editFromDetail').onclick=()=>{K.closeModal();openParty(p.id)};
}
function draw(){
 const type=$('searchType').value,term=normalize($('searchTerm').value),queryDigits=digits(term);
 visible=K.data.parties.filter(p=>{
  if(type&&p.type!==type)return false;
  if(!term)return true;
  const fields=[p.name,p.contact,p.registration,p.email,p.phone,p.address,p.corporateNumber,p.businessType,p.businessItem,p.representative,p.mainPhone,p.contactPhone,p.taxEmail,p.note].map(normalize);
  return fields.some(x=>x.includes(term))||(queryDigits.length>=3&&[p.registration,p.corporateNumber,p.phone,p.mainPhone,p.contactPhone].some(x=>digits(x).includes(queryDigits)));
 });
 const sort=$('sortBy').value;
 visible.sort((a,b)=>sort==='contracts'?linked(b).length-linked(a).length||a.name.localeCompare(b.name,'ko')
  :sort==='type'?typeLabel(a.type).localeCompare(typeLabel(b.type),'ko')||a.name.localeCompare(b.name,'ko')
  :a.name.localeCompare(b.name,'ko'));
 const body=$('rows');body.replaceChildren();
 for(const p of visible){
  const tr=document.createElement('tr');
  const values=[typeLabel(p.type),p.name,p.type==='business'?(p.registration||'—'):'—',p.contact||'—',p.email||'—',p.contactPhone||p.phone||'—',linked(p).length+'건'];
  values.forEach((v,i)=>{const td=document.createElement('td');if(i===1){const b=document.createElement('button');b.className='party-name-link';b.type='button';b.textContent=v;b.onclick=()=>detail(p.id);td.append(b)}else td.textContent=v;tr.append(td)});
  const cell=document.createElement('td');cell.className='party-actions';
  const view=document.createElement('button');view.type='button';view.className='btn';view.textContent='상세';view.onclick=()=>detail(p.id);
  const edit=document.createElement('button');edit.type='button';edit.className='btn';edit.textContent='수정';edit.onclick=()=>openParty(p.id);
  const attachmentCell=document.createElement('td');
  if(p.type==='business'&&p.licenseFileName){
   const previewBtn=document.createElement('button');previewBtn.type='button';
   previewBtn.className='btn party-attachment-button';previewBtn.textContent='📄 미리보기';
   previewBtn.title=p.licenseFileName;previewBtn.onclick=()=>previewAttachment(p.id);
   const fileName=document.createElement('small');fileName.className='party-file-name';fileName.textContent=p.licenseFileName;
   attachmentCell.append(previewBtn,fileName);
  }else{attachmentCell.className='muted';attachmentCell.textContent='첨부 없음'}
  tr.append(attachmentCell);
  cell.append(view,edit);tr.append(cell);body.append(tr);
 }
 $('resultCount').textContent='전체 '+K.data.parties.length.toLocaleString('ko-KR')+'건 · 조회 '+visible.length.toLocaleString('ko-KR')+'건';
 $('emptyState').hidden=visible.length>0;
}
$('form').onsubmit=async e=>{
 e.preventDefault();
 if(!$('form').reportValidity())return;
 const prior=editing?K.data.parties.find(x=>x.id===editing):null;
 const isBusiness=$('kind').value==='business';
 const selected=$('licenseFile').files[0];
 if(selected&&selected.size>5*1024*1024){$('formMessage').textContent='데모 파일 선택은 5MB 이하만 가능합니다.';return}
 const allowed=/\.(pdf|png|jpg|jpeg|webp)$/i;
 if(selected&&!allowed.test(selected.name)){$('formMessage').textContent='PDF 또는 이미지 파일만 선택할 수 있습니다.';return}
 const p={
   id:editing||K.id('party'),type:$('kind').value,name:$('name').value.trim(),
   address:$('address').value.trim(),
   registration:isBusiness?$('registration').value.trim():'',
   corporateNumber:isBusiness?$('corporateNumber').value.trim():'',
   businessType:isBusiness?$('businessType').value.trim():'',
   businessItem:isBusiness?$('businessItem').value.trim():'',
   representative:isBusiness?$('representative').value.trim():'',
   contact:$('contact').value.trim(),
   mainPhone:$('mainPhone').value.trim(),
   contactPhone:$('contactPhone').value.trim(),
   phone:$('contactPhone').value.trim(), // legacy contracts/filters compatibility
   email:$('email').value.trim(),
   taxEmail:$('taxEmail').value.trim(),
   licenseFileName:isBusiness?(selected?selected.name:(!attachmentRemoved&&prior?.type==='business'?prior.licenseFileName||'':'')):'',
   note:$('note').value.trim()
 };
 // Deliberately never read/store a resident registration number or actual upload bytes.

 if(!p.name){$('formMessage').textContent='거래처명을 입력해주세요.';return}
 if(p.type==='business'&&digits(p.registration)&&K.data.parties.some(x=>x.id!==p.id&&digits(x.registration)===digits(p.registration))){
  $('formMessage').textContent='같은 사업자등록번호가 이미 등록되어 있습니다.';return;
 }
 // Store demo document only in the local browser, never in localStorage or network.
 try{
  if(isBusiness&&selected)await window.PartyAttachments.put(p.id,selected);
  else if(!isBusiness||attachmentRemoved)await window.PartyAttachments.remove(p.id);
 }catch(err){$('formMessage').textContent='첨부파일 로컬 저장 실패: '+err.message;return}
 const exists=K.data.parties.findIndex(x=>x.id===p.id);
 if(exists>=0)K.data.parties[exists]=p;else K.data.parties.push(p);
 K.save();closeParty();draw();K.showMessage(exists>=0?'거래처 정보를 수정했습니다.':'거래처를 등록했습니다.');
};
$('addParty').onclick=()=>openParty();
$('closePartyDialog').onclick=closeParty;$('cancelParty').onclick=closeParty;
$('kind').onchange=toggleType;
dialog.addEventListener('click',e=>{if(e.target===dialog)closeParty()});
dialog.addEventListener('keydown',e=>{
 if(e.key==='Escape'){e.stopPropagation();closeParty();return}
 if(e.key!=='Tab')return;
 const focusable=[...dialog.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled])')].filter(el=>!el.closest('[hidden]'));
 const first=focusable[0],last=focusable.at(-1);
 if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
 else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
});
$('searchForm').onsubmit=e=>{e.preventDefault();draw()};
$('searchTerm').oninput=draw;$('searchType').onchange=draw;$('sortBy').onchange=draw;
$('resetSearch').onclick=()=>{$('searchForm').reset();$('sortBy').value='name';draw();$('searchTerm').focus()};
$('exportCsv').onclick=()=>K.downloadCsv('THEKLAB_거래처조회.csv',[
 ['구분','회사명 / 성명','주소','사업자등록번호','법인등록번호','업태','종목','대표자명','담당자명','대표연락처','담당자연락처','담당자 Email 1','세금계산서 Email','사업자등록증 파일명','관련계약수','메모'],
 ...visible.map(p=>[typeLabel(p.type),p.name,p.address||'',p.registration||'',p.corporateNumber||'',p.businessType||'',p.businessItem||'',p.representative||'',p.contact||'',p.mainPhone||'',p.contactPhone||p.phone||'',p.email||'',p.taxEmail||'',p.licenseFileName||'',linked(p).length,p.note||''])
]);
document.addEventListener('demo-data-change',draw);
draw();
