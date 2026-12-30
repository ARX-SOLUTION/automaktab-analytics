import {BillingService} from '../src/modules/billing/billing.service.js';
import {calculateBilling} from '../src/modules/billing/domain/calculate.js';
import {afterAll,expect,test} from 'vitest';
import {randomUUID} from 'node:crypto';
import {createFoundationApplication} from '../src/application/index.js';
import {ProductStore} from '../src/db/product-store.js';
import {createCollectionRuntime} from '../src/modules/collection/worker.js';
import {snapshotHash} from '../src/modules/schools/schools.service.js';
import type {SourceRecord} from '@automaktab/contracts';
const application=createFoundationApplication({APP_ENV:'synthetic',DATABASE_URL:process.env.DATABASE_URL});
const store=new ProductStore(application.database);
afterAll(()=>application.close());
test('source-issued cutover seeds v0, worker waits for missing versions, and barrier proof catches up atomically',async()=>{
 const source='crm-'+randomUUID(),company=randomUUID(),branch=randomUUID(),student=randomUUID(),token='synthetic-fixture';
 const runtime=createCollectionRuntime(store,{environment:'synthetic',trustedSource:source,trustedToken:token});
 const cutover='2026-08-31T19:00:00Z',now=new Date().toISOString();
 const baseline:SourceRecord[]=[
  {aggregate_type:'company',aggregate_id:company,aggregate_version:'0',company_id:company,properties:{name:'Synthetic School',slug:'synthetic-'+company,status:'active',is_demo:false,created_at:cutover,deleted_at:null}},
  {aggregate_type:'branch',aggregate_id:branch,aggregate_version:'0',company_id:company,properties:{name:'Synthetic Branch',company_id:company,is_active:true,created_at:cutover,deleted_at:null}},
  {aggregate_type:'student',aggregate_id:student,aggregate_version:'0',company_id:company,properties:{company_id:company,branch_id:branch,status:'active',created_at:cutover,deleted_at:null,billing_subject_id:student}}
 ];
 const snapshot=(records:SourceRecord[],barrier:string)=>({schema_version:1,source,environment:'synthetic',cutover_at:cutover,as_of:now,barrier_version:barrier,snapshot_hash:snapshotHash(records),records,heads:records.map(({aggregate_type,aggregate_id,aggregate_version})=>({aggregate_type,aggregate_id,aggregate_version})),signal_heads:[],baseline_records:baseline,baseline_hash:snapshotHash(baseline)});
 await runtime.collector.acceptSnapshot(snapshot(baseline,'0'),'Bearer '+token);
 const event=(version:string,status:string)=>({event_id:randomUUID(),schema_version:1,name:'student.updated',source,environment:'synthetic',occurred_at:now,effective_at:'2026-09-'+(version==='1'?'10':'20')+'T00:00:00Z',aggregate_type:'student',aggregate_id:student,aggregate_version:version,company_id:company,properties:{...baseline[2]!.properties,status}});
 const second=event('2','completed');await runtime.collector.admit({events:[second]},'trusted','Bearer '+token);
 expect((await runtime.processBatch()).deferred).toBeGreaterThanOrEqual(1);
 expect(await store.transaction(tx=>runtime.schools.getBasis(tx,company,'2026-09-01','2026-10-01','synthetic'))).toMatchObject({complete:false,blockers:expect.arrayContaining(['VERSION_GAP'])});
 const first=event('1','suspended');await runtime.collector.admit({events:[first]},'trusted','Bearer '+token);
 await runtime.processBatch();await runtime.processBatch();
 const current=baseline.map(record=>record.aggregate_id===student?{...record,aggregate_version:'2',properties:second.properties}:record);
 expect((await store.transaction(tx=>runtime.schools.getBasis(tx,company,'2026-09-01','2026-10-01','synthetic'))).blockers).toContain('SOURCE_HEADS_MISMATCH');
 await runtime.collector.acceptSnapshot(snapshot(current,'2'),'Bearer '+token);
 const basis=await store.transaction(tx=>runtime.schools.getBasis(tx,company,'2026-09-01','2026-10-01','synthetic'));
 expect(basis.complete).toBe(true);expect(basis.intervals.map(interval=>interval.status)).toEqual(['active','suspended','completed']);
 expect(await runtime.schools.detail({id:'synthetic-founder',environment:'synthetic'},company)).toMatchObject({id:company,activeStudents:0});
 await expect(runtime.collector.acceptSnapshot({...snapshot(current,'2'),baseline_hash:'wrong'},'Bearer '+token)).rejects.toThrow('SNAPSHOT_HASH_MISMATCH');
 const unknown={...event('3','active'),schema_version:2,properties:{phone:'998901234567'}};
 expect((await runtime.collector.admit({events:[unknown]},'trusted','Bearer '+token)).events[0]?.status).toBe('rejected');
 expect((await store.transaction(tx=>runtime.schools.getBasis(tx,company,'2026-09-01','2026-10-01','synthetic'))).blockers).toContain('UNKNOWN_SCHEMA');
});
test('a source proof is required for aliases and revocation makes the current basis incomplete',async()=>{
 const source='crm-'+randomUUID(),token='synthetic-alias',company=randomUUID(),branch=randomUUID(),original=randomUUID(),replacement=randomUUID(),now=new Date().toISOString(),cutover='2026-08-31T19:00:00Z';
 const runtime=createCollectionRuntime(store,{environment:'synthetic',trustedSource:source,trustedToken:token});
 const baseline:SourceRecord[]=[
  {aggregate_type:'company',aggregate_id:company,aggregate_version:'0',company_id:company,properties:{name:'Synthetic Alias School',slug:'alias-'+company,status:'suspended',is_demo:false,created_at:cutover,deleted_at:null}},
  {aggregate_type:'branch',aggregate_id:branch,aggregate_version:'0',company_id:company,properties:{name:'Synthetic Branch',company_id:company,is_active:true,created_at:cutover,deleted_at:null}},
  {aggregate_type:'student',aggregate_id:original,aggregate_version:'0',company_id:company,properties:{company_id:company,branch_id:branch,status:'active',created_at:cutover,deleted_at:null,billing_subject_id:original}}
 ];
 const snapshot=(records:SourceRecord[],version:string)=>({schema_version:1,source,environment:'synthetic',cutover_at:cutover,as_of:now,barrier_version:version,snapshot_hash:snapshotHash(records),records,heads:records.map(({aggregate_type,aggregate_id,aggregate_version})=>({aggregate_type,aggregate_id,aggregate_version})),signal_heads:[],baseline_records:baseline,baseline_hash:snapshotHash(baseline)});
 await runtime.collector.acceptSnapshot(snapshot(baseline,'0'),'Bearer '+token);
 const suspendedBasis=await store.transaction(tx=>runtime.schools.getBasis(tx,company,'2026-09-01','2026-10-01','synthetic'));expect(suspendedBasis.complete).toBe(true);expect(suspendedBasis.intervals[0]).toMatchObject({status:'active',deleted:false});
 const properties={...baseline[2]!.properties},effective='2026-09-10T00:00:00Z';
 const event={event_id:randomUUID(),schema_version:1,name:'student.updated',source,environment:'synthetic',occurred_at:now,effective_at:effective,aggregate_type:'student',aggregate_id:replacement,aggregate_version:'1',company_id:company,properties};
 await runtime.collector.admit({events:[event]},'trusted','Bearer '+token);await runtime.processBatch();
 expect((await store.transaction(tx=>runtime.schools.getBasis(tx,company,'2026-09-01','2026-10-01','synthetic'))).blockers).toContain('ALIAS_NOT_VERIFIED');
 const proofId=randomUUID();await runtime.schools.verifyAlias({source,environment:'synthetic',companyId:company,subjectId:replacement,canonicalId:original,effectiveAt:effective,proofId},'Bearer '+token);
 await runtime.processBatch();
 const current:SourceRecord[]=[...baseline,{aggregate_type:'student',aggregate_id:replacement,aggregate_version:'1',company_id:company,properties}];
 await runtime.collector.acceptSnapshot(snapshot(current,'1'),'Bearer '+token);
 expect(await runtime.schools.detail({id:'synthetic-founder',environment:'synthetic'},company)).toMatchObject({activeStudents:1});
 await runtime.schools.revokeAlias({source,environment:'synthetic',companyId:company,proofId,revokedAt:'2026-09-20T00:00:00Z'},'Bearer '+token);
 expect((await store.transaction(tx=>runtime.schools.getBasis(tx,company,'2026-09-01','2026-10-01','synthetic'))).blockers).toContain('ALIAS_NOT_VERIFIED');
 expect(await runtime.schools.qualitySummary({id:'synthetic-founder',environment:'synthetic'},{companyId:company})).toMatchObject({status:'partial',warnings:expect.arrayContaining(['ALIAS_NOT_VERIFIED'])});
});

test.each(['chain','cycle','repaired','revoked','superseded','microseconds','future','direct'] as const)('active invoice validates alias history: %s',async scenario=>{
 const source='crm-'+randomUUID(),companyId=randomUUID(),branch=randomUUID(),a=randomUUID(),b=randomUUID(),c=randomUUID();
 const environment='synthetic' as const,token='synthetic-alias',auth='Bearer '+token,actor={id:'billing-test-owner',environment};
 const runtime=createCollectionRuntime(store,{environment,trustedSource:source,trustedToken:token});
 const cutover='2026-08-31T19:00:00Z',now=new Date().toISOString(),first='2026-09-05T00:00:00Z',second='2026-09-10T00:00:00Z',repair='2026-09-20T00:00:00Z';
 const baseline:SourceRecord[]=[
  {aggregate_type:'company',aggregate_id:companyId,aggregate_version:'0',company_id:companyId,properties:{name:'Synthetic School',slug:'school-'+companyId,status:'active',is_demo:false,created_at:cutover,deleted_at:null}},
  {aggregate_type:'branch',aggregate_id:branch,aggregate_version:'0',company_id:companyId,properties:{name:'Synthetic Branch',company_id:companyId,is_active:true,created_at:cutover,deleted_at:null}},
  ...[a,b,c].map(id=>({aggregate_type:'student' as const,aggregate_id:id,aggregate_version:'0',company_id:companyId,properties:{company_id:companyId,branch_id:branch,status:'active',created_at:cutover,deleted_at:null,billing_subject_id:id}}))
 ];
 const records=[...baseline];
 const snapshot=(version:string)=>runtime.collector.acceptSnapshot({schema_version:1,source,environment,cutover_at:cutover,as_of:now,barrier_version:version,snapshot_hash:snapshotHash(records),records,heads:records.map(({aggregate_type,aggregate_id,aggregate_version})=>({aggregate_type,aggregate_id,aggregate_version})),signal_heads:[],baseline_records:baseline,baseline_hash:snapshotHash(baseline)},auth);
 await snapshot('0');
 const proof=(subjectId:string,canonicalId:string,effectiveAt:string,proofId=randomUUID())=>runtime.schools.verifyAlias({source,environment,companyId,subjectId,canonicalId,effectiveAt,proofId},auth);
 const change=async(id:string,target:string,effective_at:string,version='1')=>{
  const index=records.findIndex(r=>r.aggregate_id===id),previous=records[index]!;
  const record={...previous,aggregate_version:version,properties:{...previous.properties,billing_subject_id:target}};
  await runtime.collector.admit({events:[{...record,event_id:randomUUID(),schema_version:1,name:'student.updated',source,environment,occurred_at:now,effective_at}]},'trusted',auth);
  await runtime.processBatch();
  records[index]=record;
 };
 const proofId=randomUUID(),target=scenario==='cycle'?a:c;
 await proof(a,b,first,proofId);
 if(scenario==='cycle')await proof(b,target,second);
 await change(a,b,first);
 if(scenario==='revoked'){
  await runtime.schools.revokeAlias({source,environment,companyId,proofId,revokedAt:second},auth);
  await proof(a,b,repair);
 }else if(scenario==='superseded'){
  await proof(a,b,repair);
  await proof(a,c,second); // Backdated change hidden by the latest proof.
 }else if(scenario==='future'){
  await proof(a,c,'2099-01-01T00:00:00Z');
 }else if(scenario!=='direct'){
  if(scenario!=='cycle')await proof(b,target,second);
  await change(b,target,scenario==='microseconds'?'2026-09-10T00:00:00.000900Z':second);
  if(scenario==='microseconds')await change(b,b,'2026-09-10T00:00:00.000100Z','2');
  if(scenario==='repaired')await change(b,b,repair,'2');
 }
 await snapshot('1');
 const billing=new BillingService(store,runtime.schools.getBasis.bind(runtime.schools),()=>new Date('2026-10-08T12:00:00Z'));
 const policy=await billing.policyStatus(actor);
 const confirmed=await billing.confirmPolicy(actor,{confirmed:true,expectedPolicyHash:policy.policyHash},randomUUID());
 const bind=(p:{previewId:string;previewHash:string;ledgerRevision:string;input:Record<string,unknown>})=>({...p.input,previewId:p.previewId,expectedPreviewHash:p.previewHash,expectedLedgerRevision:p.ledgerRevision});
 const draft=await billing.previewContract(actor,{action:'create',companyId,planType:'active_student',amountMinor:'30000',currency:'UZS',businessTimezone:'Asia/Tashkent',effectiveFrom:'2026-09-01',policyRevisionId:confirmed.revisionId});
 const contract=await billing.createContract(actor,bind(draft),randomUUID());
 const activation=await billing.previewContract(actor,{action:'confirm',contractId:contract.id,expectedRevision:contract.revision});
 await billing.confirmContract(actor,contract.id,bind(activation),randomUUID());
 const preview=await billing.previewInvoice(actor,contract.id,{periodStart:'2026-09-01',periodEnd:'2026-10-01'});
 const close=billing.closeInvoice(actor,contract.id,bind(preview),randomUUID());
 if(scenario==='direct'||scenario==='future'){
  expect(preview.canClose).toBe(true);
  await expect(close).resolves.toMatchObject({totalMinor:preview.totalMinor});
 }else{
  await expect(close).rejects.toMatchObject({code:'SOURCE_NOT_READY'});
  expect(preview).toMatchObject({canClose:false,totalMinor:null,blockers:expect.arrayContaining(['ALIAS_NOT_VERIFIED'])});
 }
});

// XAM-972: the close-readiness decision must not depend on a cosmetic fact's timestamp.
// Compare both variants via the same public collection/proof/basis path, not private intervals().
test('alias validation is invariant to a branch name update within the same business day',async()=>{
 const environment='synthetic' as const,token='synthetic-alias',auth='Bearer '+token;
 const periodStart='2026-09-01',periodEnd='2026-10-01',cutover='2026-08-31T19:00:00Z',now=new Date().toISOString();
 async function fixture(branchTime:string,gap:boolean,transient=false){
  const source='crm-'+randomUUID(),companyId=randomUUID(),branch=randomUUID(),a=randomUUID(),b=randomUUID(),c=randomUUID();
  const runtime=createCollectionRuntime(store,{environment,trustedSource:source,trustedToken:token});
  const baseline:SourceRecord[]=[
   {aggregate_type:'company',aggregate_id:companyId,aggregate_version:'0',company_id:companyId,properties:{name:'Synthetic School',slug:'school-'+companyId,status:'active',is_demo:false,created_at:cutover,deleted_at:null}},
   {aggregate_type:'branch',aggregate_id:branch,aggregate_version:'0',company_id:companyId,properties:{name:'Synthetic Branch',company_id:companyId,is_active:true,created_at:cutover,deleted_at:null}},
   ...[a,b,c].map(id=>({aggregate_type:'student' as const,aggregate_id:id,aggregate_version:'0',company_id:companyId,properties:{company_id:companyId,branch_id:branch,status:'active',created_at:cutover,deleted_at:null,billing_subject_id:id}}))
  ];
  const records=[...baseline];
  const snapshot=(version:string)=>runtime.collector.acceptSnapshot({schema_version:1,source,environment,cutover_at:cutover,as_of:now,barrier_version:version,snapshot_hash:snapshotHash(records),records,heads:records.map(({aggregate_type,aggregate_id,aggregate_version})=>({aggregate_type,aggregate_id,aggregate_version})),signal_heads:[],baseline_records:baseline,baseline_hash:snapshotHash(baseline)},auth);
  await snapshot('0');
  const proofId=randomUUID(),aliasStart=transient?'2026-09-10T08:00:00Z':'2026-09-02T00:00:00Z';
  const verify=(effectiveAt:string,id:string)=>runtime.schools.verifyAlias({source,environment,companyId,subjectId:a,canonicalId:b,effectiveAt,proofId:id},auth);
  const change=async(id:string,version:string,effective_at:string,properties:Record<string,unknown>)=>{
   const index=records.findIndex(record=>record.aggregate_id===id);
   const previous=records[index]!;
   const record={...previous,aggregate_version:version,properties:{...previous.properties,...properties}};
   const admitted=await runtime.collector.admit({events:[{...record,event_id:randomUUID(),schema_version:1,name:record.aggregate_type+'.updated',source,environment,occurred_at:now,effective_at}]},'trusted',auth);
   expect(admitted.events[0]?.status).toBe('accepted');
   await runtime.processBatch();
   records[index]=record;
  };
  await verify(aliasStart,proofId);
  await change(a,'1',aliasStart,{billing_subject_id:b});
  if(gap){
   await runtime.schools.revokeAlias({source,environment,companyId,proofId,revokedAt:'2026-09-10T10:00:00Z'},auth);
   if(!transient)await verify('2026-09-10T12:00:00Z',randomUUID());
  }
  // A later version retains the billed alias, or resolves a same-day-only alias.
  await change(a,'2','2026-09-10T13:00:00Z',{billing_subject_id:transient?a:b});
  await change(branch,'1',branchTime,{name:'Synthetic Renamed Branch'});
  await snapshot('1');
  const basis=await store.transaction(tx=>runtime.schools.getBasis(tx,companyId,periodStart,periodEnd,environment));
  const fixed=await store.transaction(tx=>runtime.schools.getBasis(tx,companyId,periodStart,periodEnd,environment,'fixed'));
  // Arithmetic computed on intervals is a diagnostic, never a real close when the basis is incomplete.
  const calculation=calculateBilling({planType:'active_student',amountMinor:'30000',contractFrom:periodStart,contractTo:null,periodStart,periodEnd,intervals:basis.intervals});
  expect(calculation.lines.every(line=>line.branchId===branch)).toBe(true);
  const label=(id:string|undefined)=>{if(id===a)return 'A';if(id===b)return 'B';if(id===c)return 'C';throw new Error('Unexpected synthetic billing subject');};
  return {complete:basis.complete,blockers:[...basis.blockers].sort(),fixedComplete:fixed.complete,fixedBlockers:[...fixed.blockers].sort(),total:calculation.totalMinor,lines:calculation.lines.map(line=>({...line,subjectId:label(line.subjectId),branchId:'branch'})).sort((x,y)=>x.subjectId.localeCompare(y.subjectId))};
 }
 const early='2026-09-10T09:30:00Z',late='2026-09-10T15:00:00Z';
 const validEarly=await fixture(early,false),validLate=await fixture(late,false);
 expect(validEarly).toEqual(validLate);
 expect(validEarly).toMatchObject({complete:true,blockers:[],fixedComplete:true,fixedBlockers:[],total:'61000'});
 expect(validEarly.lines.map(({subjectId,days,amountMinor})=>({subjectId,days,amountMinor}))).toEqual([{subjectId:'A',days:1,amountMinor:'1000'},{subjectId:'B',days:30,amountMinor:'30000'},{subjectId:'C',days:30,amountMinor:'30000'}]);
 const gapEarly=await fixture(early,true),gapLate=await fixture(late,true);
 // A repaired proof gap within a continuous billed alias span remains a blocker.
 // The decision, fixed-plan controls and identical diagnostic charge must agree for cosmetic changes.
 expect(gapEarly).toMatchObject({complete:false,blockers:['ALIAS_NOT_VERIFIED'],fixedComplete:true,fixedBlockers:[],total:'61000',lines:validEarly.lines});
 expect(gapLate).toMatchObject({complete:false,blockers:['ALIAS_NOT_VERIFIED'],fixedComplete:true,fixedBlockers:[],total:'61000',lines:validEarly.lines});
 expect(gapEarly).toEqual(gapLate);
 const sameDayEarly=await fixture(early,true,true),sameDayLate=await fixture(late,true,true);
 expect(sameDayEarly).toEqual(sameDayLate);
 expect(sameDayEarly).toMatchObject({complete:true,blockers:[],fixedComplete:true,fixedBlockers:[],total:'90000'});
 expect(sameDayEarly.lines.map(({subjectId,days,amountMinor})=>({subjectId,days,amountMinor}))).toEqual([{subjectId:'A',days:30,amountMinor:'30000'},{subjectId:'B',days:30,amountMinor:'30000'},{subjectId:'C',days:30,amountMinor:'30000'}]);
});
