import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const here=new URL('.',import.meta.url);
const pages=['index','dashboard','parties','contracts','vouchers','tax','reports','users'];
for(const page of pages){
 const file=new URL('./'+page+'.html',here),html=readFileSync(file,'utf8');
 assert.match(html,/<html lang="ko">/);
 assert.match(html,/\.\/demo\.css/);
 assert.match(html,/\.\/demo\.js/);
 assert.match(html,new RegExp('\\.\\/pages/'+(page==='index'?'login':page)+'\\.js'));
 assert.ok(existsSync(new URL('./pages/'+(page==='index'?'login':page)+'.js',here)),page+' missing script');
 if(page==='index'){assert.match(html,/데모 로그인/);assert.doesNotMatch(html,/\/api\/login/)}
 console.log('PASS preview page:',page);
}
console.log('PASS all independent preview HTML and dependencies');

// Counterparty page must remain list-first with a separate registration modal.
const partyHtml=readFileSync(new URL('./parties.html',here),'utf8');
const partyJs=readFileSync(new URL('./pages/parties.js',here),'utf8');
for(const id of ['searchForm','searchType','searchTerm','resetSearch','sortBy','exportCsv','partyDialog','addParty','partyDialogTitle','rows','resultCount']){
 assert.match(partyHtml,new RegExp('id="'+id+'"'),'Missing counterparty control: '+id);
}
assert.match(partyHtml,/role="search"/);
assert.match(partyHtml,/role="dialog"/);
assert.match(partyJs,/function detail\(/);
assert.match(partyJs,/function openParty\(/);
assert.match(partyJs,/function draw\(/);
assert.match(partyJs,/K\.save\(\)/);
console.log('PASS counterparty modal and search feature wiring');

// Dedicated parties stylesheet overrides global layout and uses a cache-busting URL.
assert.match(partyHtml,/pages\/parties\.css\?v=20261215-3/);
const partyCss=readFileSync(new URL('./pages/parties.css',here),'utf8');
assert.match(partyCss,/grid-template-columns:180px minmax\(250px,1fr\) auto/);
assert.match(partyCss,/font-size:13px/);
console.log('PASS counterparties search layout and control sizing');

// Expanded counterparty fields: protected RRN is explicitly read-only and excluded from persistence.
for(const id of ['address','registration','corporateNumber','businessType','businessItem','representative','contact','mainPhone','contactPhone','email','taxEmail','residentNumber','licenseFile']){
 assert.match(partyHtml,new RegExp('id="'+id+'"'),'Missing company field: '+id);
}
assert.match(partyHtml,/id="residentNumber"[^>]*readonly/);
assert.match(partyHtml,/accept="\.pdf,\.png,\.jpg,\.jpeg,\.webp"/);
assert.match(partyJs,/licenseFileName/);
assert.doesNotMatch(partyJs,/residentNumber\)\.value/);
console.log('PASS expanded company information and safe demo file / RRN handling');

// Document preview must work from the list, detail modal and edit form.
const attachJs=readFileSync(new URL('./pages/party-attachments.js',here),'utf8');
const loginHtml=readFileSync(new URL('./index.html',here),'utf8');
const loginJs=readFileSync(new URL('./pages/login.js',here),'utf8');
for(const id of ['filePreview','filePreviewTitle','filePreviewBody','closeFilePreview','closeFilePreviewBottom','previewFormAttachment','removeFormAttachment']){
 assert.ok(partyHtml.includes('id="'+id+'"'),'Missing document preview control '+id);
}
for(const snippet of ['첨부파일</th>','party-attachments.js?v=20261215-3']){
 assert.ok(partyHtml.includes(snippet),'Missing preview HTML: '+snippet);
}
for(const snippet of ['previewAttachment(p.id)','previewDetailAttachment','party-attachment-button','URL.createObjectURL','URL.revokeObjectURL','SAMPLE / NOT VALID']){
 assert.ok(partyJs.includes(snippet),'Missing preview logic: '+snippet);
}
for(const snippet of ['indexedDB.open','5*1024*1024','application/pdf']){
 assert.ok(attachJs.includes(snippet),'Missing local file storage: '+snippet);
}
assert.ok(!attachJs.includes('fetch('),'Attachments must not be sent over network');
assert.ok(loginHtml.includes('party-attachments.js'));
assert.ok(loginJs.includes('PartyAttachments.clear('));
console.log('PASS document previews, local-only IndexedDB and reset wiring');


// Contract and voucher masters use the same list-first pattern as counterparties.
for(const page of ['contracts','vouchers']){
 const html=readFileSync(new URL('./'+page+'.html',here),'utf8');
 const js=readFileSync(new URL('./pages/'+page+'.js',here),'utf8');
 const shared=readFileSync(new URL('./pages/master-layout.css',here),'utf8');
 for(const id of ['searchForm','searchType','searchTerm','resetSearch','sortBy','csv','createBtn','rows','resultCount','emptyState','formDialog','closeForm','cancelForm','form','detailDialog','closeDetail','closeDetailBottom','editFromDetail','detailTitle']){
  assert.ok(html.includes('id="'+id+'"'),page+': missing '+id);
 }
 assert.ok(html.includes('master-layout.css'),page+': missing shared layout');
 assert.ok(html.includes('role="search"'),page+': missing search landmark');
 assert.ok(html.includes('aria-modal="true"'),page+': missing modal landmark');
 assert.ok(js.includes("function draw()"),page+': missing list search implementation');
 assert.ok(js.includes("function detail("),page+': missing detail implementation');
 assert.ok(js.includes("function edit("),page+': missing edit implementation');
 assert.ok(js.includes("closeForm"),page+': missing close handler');
 assert.ok(js.includes("K.save()"),page+': missing demo save');
 assert.ok(shared.includes(".master-search"),'missing search layout styles');
 assert.ok(shared.includes(".master-form-modal"),'missing responsive modal styles');
 console.log('PASS '+page+' query/list and modal flow wiring');
}
const cJs=readFileSync(new URL('./pages/contracts.js',here),'utf8');
const cHtml=readFileSync(new URL('./contracts.html',here),'utf8');
for(const feature of ['receiptModal','payments()','history()','master-schedule-row','BillingFlow.receive','K.data.histories']){
 assert.ok(cJs.includes(feature),'Contract feature missing: '+feature);
}
for(const id of ['scheduleEntries','paymentPanel','historyPanel','contractSummary']){
 assert.ok(cHtml.includes('id="'+id+'"'),'Contract details missing '+id);
}
const vHtml=readFileSync(new URL('./vouchers.html',here),'utf8');
for(const id of ['month','voucherSummary','partyId','contractId','receiptFile']){
 assert.ok(vHtml.includes('id="'+id+'"'),'Voucher field missing '+id);
}
console.log('PASS preserved installments, allocations, change history and voucher form');

// Only one global message element; forms have independent error feedback.
for(const page of ['contracts','vouchers']){
 const html=readFileSync(new URL('./'+page+'.html',here),'utf8');
 assert.equal((html.match(/id="message"/g)||[]).length,1,page+': duplicate status element');
 assert.equal((html.match(/id="formMessage"/g)||[]).length,1,page+': modal error element missing');
 const js=readFileSync(new URL('./pages/'+page+'.js',here),'utf8');
 assert.ok(js.includes('function formError('),page+': modal validation feedback missing');
}
console.log('PASS separate inline form errors and global status messaging');

// Contract counterparty selection is a lookup dialog, not a dropdown.
const contractHtml=readFileSync(new URL('./contracts.html',here),'utf8');
const contractJs=readFileSync(new URL('./pages/contracts.js',here),'utf8');
for(const id of ['partyLookupDialog','partyLookupTerm','partyLookupType','partyLookupRows','partyLookupCount','partyLookupEmpty','lookupParty','partyName','partyRegistration','partyId']){
 assert.ok(contractHtml.includes('id="'+id+'"'),'Missing party selector: '+id);
}
assert.ok(contractHtml.includes('<input type="hidden" id="partyId">'));
assert.ok(!contractHtml.includes('<select id="partyId"'));
assert.ok(contractHtml.includes('<th>사업자등록번호</th>'));
for(const func of ['function openPartyLookup()','function closePartyLookup()','function drawPartyLookup()','function setParty(p)','function selectedParty()']){
 assert.ok(contractJs.includes(func),'Missing party lookup flow: '+func);
}
assert.ok(contractJs.includes("if(!selectedParty())"),'Contract must require selected master party');
assert.ok(contractJs.includes("registration||''"),'Contract search should include business number');
console.log('PASS lookup-select counterparty and business number column');


// Voucher contract link is opt-in and scoped to the selected counterparty.
const voucherPickerHtml=readFileSync(new URL('./vouchers.html',here),'utf8');
const voucherPickerJs=readFileSync(new URL('./pages/vouchers.js',here),'utf8');
for(const id of ['contractId','contractName','lookupContract','clearContract','contractLookupDialog','contractLookupTerm','contractLookupRows','contractLookupCount','contractLookupNone']){
 assert.ok(voucherPickerHtml.includes('id="'+id+'"'),'Voucher contract picker missing '+id);
}
assert.ok(voucherPickerHtml.includes('<input type="hidden" id="contractId">'));
assert.ok(!voucherPickerHtml.includes('<select id="contractId"'));
for(const snippet of ['function setContract(contract)','function drawContractLookup()','function openContractLookup()',
 'c.partyId===partyId','setContract(null)','partyId===$(','선택한 연계계약이 거래처와 일치하지 않습니다']){
 assert.ok(voucherPickerJs.includes(snippet),'Voucher party-filtered optional picker missing '+snippet);
}
console.log('PASS voucher counterparty-based optional contract lookup');

// Manual voucher registration offers billing/expense/payment only; historical receipts remain searchable.
const manualVoucherForm=voucherPickerHtml.match(/<select id="type">([\s\S]*?)<\/select>/)?.[1]||'';
assert.ok(manualVoucherForm.includes('value="billing"'));
assert.ok(manualVoucherForm.includes('value="expense"'));
assert.ok(manualVoucherForm.includes('value="payment"'));
assert.ok(!manualVoucherForm.includes('value="receipt"'),'Manual entry must not offer receipt');
assert.ok(voucherPickerHtml.includes('<option value="receipt">입금</option>'),'Existing receipts must remain queryable');
assert.ok(voucherPickerJs.includes("if(type==='receipt')return formError("),'Reject forged manual receipt submissions');
assert.ok(voucherPickerJs.includes("v.type==='receipt'"),'Existing receipt entries must be read-only');
console.log('PASS manual receipt type removed, historical payment entries preserved');

 // Dashboard is an in-place workflow, not cross-page navigation.
const dashboardHtml=readFileSync(new URL('./dashboard.html',here),'utf8');
const dashboardJs=readFileSync(new URL('./pages/dashboard.js',here),'utf8');
const dashboardCss=readFileSync(new URL('./pages/dashboard.css',here),'utf8');
assert.ok(dashboardHtml.includes('pages/dashboard.css'));
for(const snippet of ['function openContract(', 'function openSchedule(', 'function openVoucher(', 'function voucherForm(', 'function openBillingAction(', 'function dayDialog(', 'function listDialog(', 'function render(', 'B.reconcile(', 'B.issue(', 'B.receive(', 'K.data.voucherEvents.push', 'K.save()', 'onclick=()=>voucherForm(null,date)']){
 assert.ok(dashboardJs.includes(snippet),'Dashboard inline workflow missing '+snippet);
}
assert.ok(!dashboardJs.includes('location.href='));
assert.ok(!dashboardJs.includes('location.replace('));
assert.ok(dashboardHtml.includes('id="message"'));
assert.ok(dashboardCss.includes('.dashboard-blank-action'));
console.log('PASS inline dashboard editing, calendar detail and blank-date voucher workflows');
