/* Shared demo billing workflow. All changes are local-only and logged in one save. */
(function(global){
'use strict';
const now=()=>new Date().toISOString();
const today=()=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day};
const clone=x=>JSON.parse(JSON.stringify(x));
const key=(s)=>String(s.id);
function init(db){db.billingEvents??=[];db.schedules??=[];db.vouchers??=[];db.allocations??=[];db.histories??=[];}
function bill(db,s){return db.vouchers.find(v=>v.type==='billing'&&v.sourceScheduleId===s.id)}
function receiptTotal(db,s){return db.allocations.filter(a=>a.scheduleId===s.id).reduce((v,a)=>v+Number(a.amount||0),0)}
function stage(db,s){
 const v=bill(db,s),paid=receiptTotal(db,s);
 if(v?.invoiceIssuedOn&&paid>=Number(s.amount)&&Number(s.amount)>0)return 'paid';
 if(v?.invoiceIssuedOn)return 'issued';
 return 'open';
}
const labels={open:'오픈',issued:'세금계산서발행',paid:'입금처리'};
function log(db,s,action,before,after,effectiveDate){
 const at=now(),entry={id:'be-'+Math.random().toString(36).slice(2),scheduleId:s.id,contractId:s.contractId,action,at,effectiveDate:effectiveDate||today(),before:clone(before??null),after:clone(after??null)};
 db.billingEvents.push(entry);
 db.histories.push({id:'bh-'+Math.random().toString(36).slice(2),contractId:s.contractId,at,action:'BILLING_'+action,before:entry.before,after:entry.after,effectiveDate:entry.effectiveDate});
 return entry;
}
function ensureBilling(db,s,{record=true}={}){
 init(db);
 if(s.type!=='receipt')return null;
 const c=db.contracts.find(c=>c.id===s.contractId);
 if(!c)return null;
 let v=bill(db,s);
 if(!v){
  v={id:'bill-'+s.id,sourceScheduleId:s.id,contractId:s.contractId,partyId:c.partyId,type:'billing',title:c.title+' · '+s.title+' 청구',date:s.date,amount:s.amount,vat:0,invoice:false,openedOn:today(),invoiceIssuedOn:null,status:'draft',receipt:'',memo:'계약 입금일정 자동 생성',billingStage:'open'};
  db.vouchers.push(v);
  if(record)log(db,s,'OPEN',null,{stage:'open',scheduledDate:s.date,amount:s.amount,voucherId:v.id},today());
 }
 return v;
}
function validateReconcile(db,contractId,nextSchedules,previousSchedules){
 init(db);
 const original=previousSchedules||db.schedules.filter(x=>x.contractId===contractId);
 const nextIds=new Set(nextSchedules.map(x=>x.id).filter(Boolean));
 for(const old of original){
  if(nextIds.has(old.id))continue;
  const v=bill(db,old);
  if(v?.invoiceIssuedOn||receiptTotal(db,old)>0)throw Error('세금계산서 발행 또는 입금 후에는 일정을 삭제할 수 없습니다.');
 }
 for(const candidate of nextSchedules){
  const old=original.find(x=>x.id===candidate.id);
  if(!old)continue;
  const changed=['title','date','amount','type'].some(k=>String(old[k]??'')!==String(candidate[k]??''));
  if(changed){
   const v=bill(db,old);
   if(v?.invoiceIssuedOn||receiptTotal(db,old)>0)throw Error('발행 또는 입금 처리된 일정은 직접 수정할 수 없습니다. 정정 발행 절차가 필요합니다.');
  }
 }

}
function reconcile(db,contractId,nextSchedules,previousSchedules){
 init(db);
 const original=previousSchedules||db.schedules.filter(x=>x.contractId===contractId);
 const nextIds=new Set(nextSchedules.map(x=>x.id).filter(Boolean));
 validateReconcile(db,contractId,nextSchedules,original);
 // Called only after validation: mutate schedule, linked voucher and append logs in one state commit.
 for(const old of original){
  if(nextIds.has(old.id))continue;
  const voucher=bill(db,old);
  if(voucher)db.vouchers.splice(db.vouchers.indexOf(voucher),1);
  log(db,old,'SCHEDULE_REMOVED',old,null);
 }
 db.schedules=db.schedules.filter(s=>s.contractId!==contractId);
 for(const s of nextSchedules)db.schedules.push({...s,contractId});
 for(const s of nextSchedules){
  const old=original.find(x=>x.id===s.id);
  if(s.type!=='receipt'){
   const oldVoucher=bill(db,s);
   if(oldVoucher)db.vouchers.splice(db.vouchers.indexOf(oldVoucher),1);
   if(old&&['title','date','amount','type'].some(k=>String(old[k]??'')!==String(s[k]??'')))
    log(db,s,'SCHEDULE_UPDATED',old,{...s,autoBillingRemoved:!!oldVoucher});
   continue;
  }
  const v=ensureBilling(db,s);
  if(!v)continue;
  const c=db.contracts.find(c=>c.id===contractId);
  const before=old?clone({title:old.title,date:old.date,amount:old.amount,type:old.type,voucher:{date:v.date,title:v.title,amount:v.amount}}):null;
  v.partyId=c?.partyId||null;
  v.contractId=contractId;
  v.title=(c?.title||'계약')+' · '+s.title+' 청구';
  v.date=s.date;v.amount=s.amount;
  v.billingStage=stage(db,s);
  if(old&&['title','date','amount','type'].some(k=>String(old[k]??'')!==String(s[k]??'')))
   log(db,s,'SCHEDULE_UPDATED',before,{title:s.title,date:s.date,amount:s.amount,type:s.type,voucher:{date:v.date,title:v.title,amount:v.amount}});
 }
}
function ensureAll(db){
 init(db);
 let changed=false;
 for(const s of db.schedules){
  if(s.type!=='receipt')continue;
  const existing=bill(db,s);
  if(existing){
   if(!existing.openedOn){
    existing.openedOn=db.billingEvents.find(e=>e.scheduleId===s.id&&e.action==='OPEN')?.effectiveDate||today();
    changed=true;
   }
   // Previous preview builds guessed an invoice date from a legacy receipt.
   // Remove only unverified guessed dates; genuine invoice events are preserved.
   if(existing.invoiceIssuedOn&&!db.billingEvents.some(e=>e.scheduleId===s.id&&e.action==='INVOICE_ISSUED')){
    const oldDate=existing.invoiceIssuedOn;
    existing.invoiceIssuedOn=null;existing.invoice=false;existing.status='draft';existing.billingStage='open';delete existing.paidOn;
    log(db,s,'LEGACY_INVOICE_DATE_UNVERIFIED',{guessedInvoiceDate:oldDate},{invoiceIssueDate:'미확인',note:'재확인 필요'});
    changed=true;
   }
   continue;
  }
  const v=ensureBilling(db,s,{record:true});
  if(v){
   const paid=receiptTotal(db,s);
   if(paid>0){
    // Older demo receipt records contain no verified invoice issue date.
    // Preserve cash receipts without claiming a tax invoice was issued.
    v.billingStage=stage(db,s);
    const related=db.allocations.filter(a=>a.scheduleId===s.id);
    const dates=related.map(a=>db.vouchers.find(x=>x.id===a.voucherId)?.date).filter(Boolean).sort();
    log(db,s,'LEGACY_RECEIPT_IMPORTED',null,{paid,invoiceIssueDate:'미확인',receiptDates:dates},dates.at(-1)||now().slice(0,10));
   }
   changed=true;
  }
 }
 return changed;
}
function issue(db,scheduleId,date){
 init(db);const s=db.schedules.find(s=>key(s)===String(scheduleId));
 if(!s||s.type!=='receipt')throw Error('청구 대상 입금 일정이 없습니다.');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('발행일자를 입력해주세요.');
 const v=ensureBilling(db,s);
 if(v.invoiceIssuedOn)throw Error('이미 세금계산서가 발행된 일정입니다.');
 v.invoiceIssuedOn=date;v.invoice=true;v.status='approved';v.billingStage='issued';
 log(db,s,'INVOICE_ISSUED',{stage:'open'}, {stage:'issued',issuedOn:date,voucherId:v.id},date);
 const alreadyPaid=receiptTotal(db,s);
 if(alreadyPaid>=s.amount&&Number(s.amount)>0){
  const entries=db.allocations.filter(a=>a.scheduleId===s.id);
  const receiptDates=entries.map(a=>db.vouchers.find(x=>x.id===a.voucherId)?.date).filter(Boolean).sort();
  const completedOn=receiptDates.at(-1)||date;
  v.paidOn=completedOn;v.billingStage='paid';
  log(db,s,'PAID',{stage:'issued',paid:alreadyPaid},{stage:'paid',paid:alreadyPaid,receiptDate:completedOn,legacy:true},completedOn);
 }
 return v;
}
function receive(db,scheduleId,date,amount,title){
 init(db);const s=db.schedules.find(s=>key(s)===String(scheduleId));
 if(!s||s.type!=='receipt')throw Error('입금 일정이 없습니다.');
 const v=ensureBilling(db,s);
 if(!v.invoiceIssuedOn)throw Error('먼저 세금계산서 발행 상태로 변경해주세요.');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('입금일자를 입력해주세요.');
 const amountN=Number(amount),remaining=Number(s.amount)-receiptTotal(db,s);
 if(!Number.isSafeInteger(amountN)||amountN<=0||amountN>remaining)throw Error('입금액은 미입금액 이하의 양의 정수여야 합니다.');
 const c=db.contracts.find(c=>c.id===s.contractId);
 const receipt={id:'paid-'+Math.random().toString(36).slice(2),date,type:'receipt',title:title||s.title+' 입금',partyId:c?.partyId||null,contractId:s.contractId,sourceScheduleId:s.id,amount:amountN,vat:0,invoice:false,receipt:'',status:'approved',memo:'프로젝트 입금일정 연결'};
 db.vouchers.push(receipt);
 db.allocations.push({id:'al-'+Math.random().toString(36).slice(2),scheduleId:s.id,voucherId:receipt.id,amount:amountN});
 const paid=receiptTotal(db,s),full=paid>=s.amount;
 v.billingStage=full?'paid':'issued';
 if(full)v.paidOn=date;
 log(db,s,full?'PAID':'PARTIAL_RECEIPT',{stage:'issued',paid:paid-amountN},{stage:v.billingStage,paid,amount:amountN,receiptVoucherId:receipt.id,receiptDate:date},date);
 return receipt;
}
global.BillingFlow={init,bill,stage,labels,today,validateReconcile,reconcile,ensureAll,issue,receive,receiptTotal,log};
})(typeof window!=='undefined'?window:globalThis);
