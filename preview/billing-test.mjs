import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
const ctx={window:{},Date,Math,JSON,Number,String,Error};
runInNewContext(readFileSync(new URL('./billing-flow.js',import.meta.url),'utf8'),ctx);
const flow=ctx.window.BillingFlow;
assert.ok(flow,'BillingFlow is loaded');
const data={
 contracts:[{id:'c1',partyId:'p1',title:'고객사 프로젝트',type:'project'}],
 parties:[{id:'p1',name:'고객사'}],vouchers:[],schedules:[],allocations:[],histories:[],billingEvents:[]
};
const s1={id:'s1',contractId:'c1',title:'계약금',type:'receipt',date:'2026-12-20',amount:1000000};
flow.reconcile(data,'c1',[s1],[]);
assert.equal(data.schedules.length,1);
assert.equal(data.vouchers.length,1);
assert.equal(data.vouchers[0].type,'billing');
assert.equal(data.vouchers[0].status,'draft');
assert.equal(flow.stage(data,s1),'open');
assert.equal(data.billingEvents[0].action,'OPEN');
assert.match(data.billingEvents[0].effectiveDate,/^\d{4}-\d{2}-\d{2}$/);
assert.equal(data.billingEvents[0].after.scheduledDate,s1.date);
assert.equal(flow.ensureAll(data),false,'idempotent initialization');
assert.equal(data.vouchers.length,1,'no duplicate billing voucher');
console.log('PASS automatically generated unique OPEN billing voucher with created-at log');

const amended={...s1,title:'1차 계약금',date:'2026-12-22',amount:1200000};
flow.validateReconcile(data,'c1',[amended],[s1]);
flow.reconcile(data,'c1',[amended],[s1]);
assert.equal(data.schedules[0].date,'2026-12-22');
assert.equal(data.vouchers[0].date,'2026-12-22');
assert.equal(data.vouchers[0].amount,1200000);
assert.equal(data.vouchers[0].title,'고객사 프로젝트 · 1차 계약금 청구');
const amendmentLog=data.billingEvents.find(e=>e.action==='SCHEDULE_UPDATED');
assert.equal(amendmentLog.before.date,'2026-12-20');
assert.equal(amendmentLog.after.date,'2026-12-22');
assert.equal(amendmentLog.before.amount,1000000);
assert.equal(amendmentLog.after.amount,1200000);
assert.ok(data.histories.some(x=>x.action==='BILLING_SCHEDULE_UPDATED'));
console.log('PASS contract amendment synchronizes linked invoice and records before/after log');

const issued=flow.issue(data,'s1','2026-12-23');
assert.equal(issued.invoiceIssuedOn,'2026-12-23');
assert.equal(issued.status,'approved');
assert.equal(flow.stage(data,amended),'issued');
assert.equal(data.billingEvents.at(-1).effectiveDate,'2026-12-23');
assert.equal(data.billingEvents.at(-1).action,'INVOICE_ISSUED');
assert.throws(()=>flow.issue(data,'s1','2026-12-24'),/이미/);
assert.throws(()=>flow.validateReconcile(data,'c1',[{...amended,date:'2026-12-24'}],[amended]),/정정/);
assert.throws(()=>flow.validateReconcile(data,'c1',[],[amended]),/삭제/);
console.log('PASS dated tax invoice issuance and protected issued schedules');

const partial=flow.receive(data,'s1','2026-12-25',250000,'계약금 부분 입금');
assert.equal(partial.type,'receipt');
assert.equal(flow.receiptTotal(data,amended),250000);
assert.equal(flow.stage(data,amended),'issued');
assert.equal(data.billingEvents.at(-1).action,'PARTIAL_RECEIPT');
assert.equal(data.billingEvents.at(-1).effectiveDate,'2026-12-25');
assert.throws(()=>flow.receive(data,'s1','2026-12-25',1000000),/미입금액/);
flow.receive(data,'s1','2026-12-27',950000,'잔여 입금');
assert.equal(flow.stage(data,amended),'paid');
assert.equal(issued.paidOn,'2026-12-27');
assert.equal(data.billingEvents.at(-1).effectiveDate,'2026-12-27');
assert.equal(data.billingEvents.at(-1).action,'PAID');
assert.equal(data.allocations.length,2);
assert.equal(data.vouchers.filter(v=>v.type==='billing').length,1);
assert.equal(data.vouchers.filter(v=>v.type==='receipt').length,2);
assert.throws(()=>flow.receive(data,'s1','2026-12-28',1),/미입금액/);
console.log('PASS partial receipt, fully paid stage, dated logs, and overpayment prevention');

const s2={id:'s2',contractId:'c1',title:'잔금',type:'receipt',date:'2027-01-15',amount:500000};
flow.reconcile(data,'c1',[amended,s2],[amended]);
assert.equal(data.vouchers.filter(v=>v.type==='billing').length,2);
flow.reconcile(data,'c1',[amended],[amended,s2]);
assert.equal(data.vouchers.filter(v=>v.type==='billing').length,1);
assert.ok(data.billingEvents.some(e=>e.scheduleId==='s2'&&e.action==='SCHEDULE_REMOVED'));
console.log('PASS new schedule insertion and unissued schedule removal do not create orphan invoices');
console.log('ALL CONTRACT BILLING WORKFLOW TESTS PASSED');


// Legacy sample receipts have no verified tax invoice issuance event.
const legacy={
 contracts:[{id:'cl',partyId:'pl',title:'이관 계약',type:'project'}],
 parties:[{id:'pl',name:'이관 거래처'}],
 schedules:[{id:'sl',contractId:'cl',title:'선수금',type:'receipt',date:'2026-11-10',amount:800000}],
 vouchers:[{id:'legacy-receipt',date:'2026-11-12',type:'receipt',amount:300000,status:'approved'}],
 allocations:[{id:'al-legacy',scheduleId:'sl',voucherId:'legacy-receipt',amount:300000}],histories:[],billingEvents:[]
};
assert.equal(flow.ensureAll(legacy),true);
const migrated=flow.bill(legacy,legacy.schedules[0]);
assert.equal(migrated.invoiceIssuedOn,null,'do not invent an invoice date from historic receipt');
assert.equal(flow.stage(legacy,legacy.schedules[0]),'open','needs verified invoice issue');
assert.ok(legacy.billingEvents.some(e=>e.action==='LEGACY_RECEIPT_IMPORTED'&&e.effectiveDate==='2026-11-12'));
flow.issue(legacy,'sl','2026-12-28');
assert.equal(flow.stage(legacy,legacy.schedules[0]),'issued');
assert.equal(flow.receiptTotal(legacy,legacy.schedules[0]),300000,'preserve actual historical payment allocation');
console.log('PASS preserve legacy payments without inventing invoice issue dates');

const another={id:'s-unissued',contractId:'cl',title:'정산',type:'receipt',date:'2027-01-01',amount:10000};
flow.reconcile(legacy,'cl',[legacy.schedules[0],another],[legacy.schedules[0]]);
const changed={...another,type:'milestone'};
flow.reconcile(legacy,'cl',[legacy.schedules[0],changed],[legacy.schedules[0],another]);
assert.equal(flow.bill(legacy,changed),undefined);
assert.ok(legacy.billingEvents.some(x=>x.scheduleId===changed.id&&x.action==='SCHEDULE_UPDATED'));
console.log('PASS schedule type change removes unissued auto-billing and records modification');
