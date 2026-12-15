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
for(const snippet of ['사업자등록증</th>','party-attachments.js?v=20261215-3']){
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
