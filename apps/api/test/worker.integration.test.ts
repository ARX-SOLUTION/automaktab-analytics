import {afterAll,expect,test} from 'vitest';
import {randomUUID} from 'node:crypto';
import {sql} from 'drizzle-orm';
import {ProductStore,type ProductExecutor} from '../src/db/product-store.js';
import {createFoundationApplication} from '../src/application/index.js';
import {createCollectionRuntime} from '../src/modules/collection/worker.js';
import {snapshotHash} from '../src/modules/schools/schools.service.js';
import type {SourceRecord} from '@automaktab/contracts';
const application=createFoundationApplication({APP_ENV:'synthetic',DATABASE_URL:process.env.DATABASE_URL});
afterAll(()=>application.close());
test('competing workers project an unlinked platform lead with a durable nullable-school checkpoint',async()=>{
 const source='crm-'+randomUUID(),token='synthetic-source',id=randomUUID(),now=new Date().toISOString();
 const first=createCollectionRuntime(application.database,{environment:'synthetic',trustedToken:token,trustedSource:source});
 const second=createCollectionRuntime(application.database,{environment:'synthetic',trustedToken:token,trustedSource:source});
 const event={event_id:randomUUID(),schema_version:1,name:'lead.created',source,environment:'synthetic',occurred_at:now,effective_at:now,aggregate_type:'lead',aggregate_id:id,aggregate_version:'1',properties:{lead_id:id,anonymous_id:randomUUID(),utm_source:'synthetic'}};
 expect((await first.collector.admit({events:[event]},'trusted','Bearer '+token)).events[0]?.status).toBe('accepted');
 await Promise.all([first.processBatch(),second.processBatch()]);
 expect(await first.worker.checkpoint(source,'lead',id)).toMatchObject({version:'1',companyId:null});
 expect((await first.collector.admit({events:[event]},'trusted','Bearer '+token)).events[0]?.status).toBe('duplicate');
});
test('lifecycle delivery before bootstrap waits for the immutable v0 baseline instead of inventing history',async()=>{
 const source='crm-'+randomUUID(),token='synthetic-bootstrap',company=randomUUID(),now=new Date().toISOString(),cutover='2026-08-31T19:00:00Z';
 const runtime=createCollectionRuntime(application.database,{environment:'synthetic',trustedToken:token,trustedSource:source});
 const baseline:SourceRecord={aggregate_type:'company',aggregate_id:company,aggregate_version:'0',company_id:company,properties:{name:'Synthetic Initial School',slug:'school-'+company,status:'active',is_demo:false,created_at:cutover,deleted_at:null}};
 const event={...baseline,event_id:randomUUID(),schema_version:1,name:'company.updated',source,environment:'synthetic',occurred_at:now,effective_at:'2026-09-02T00:00:00Z',aggregate_version:'1',properties:{...baseline.properties,name:'Synthetic Changed School'}};
 await runtime.collector.admit({events:[event]},'trusted','Bearer '+token);await runtime.processBatch();
 expect(await runtime.worker.checkpoint(source,'company',company)).toBeNull();
 const current:SourceRecord={...baseline,aggregate_version:'1',properties:event.properties};
 await runtime.collector.acceptSnapshot({schema_version:1,source,environment:'synthetic',cutover_at:cutover,as_of:now,barrier_version:'1',snapshot_hash:snapshotHash([current]),records:[current],heads:[{aggregate_type:'company',aggregate_id:company,aggregate_version:'1'}],signal_heads:[],baseline_records:[baseline],baseline_hash:snapshotHash([baseline])},'Bearer '+token);
 await runtime.processBatch();expect(await runtime.worker.checkpoint(source,'company',company)).toMatchObject({version:'1'});
 expect(await runtime.schools.detail({id:'synthetic-founder',environment:'synthetic'},company)).toMatchObject({name:'Synthetic Changed School'});
});

// Development-tagged fixtures run in the same disposable synthetic checks database,
// separated from the synthetic-tagged workers used by the other integration cases.
class ObservedStore extends ProductStore {
 calls=0;
 constructor(readonly failAt?:number){super(application.database);}
 override transaction<T>(work:(tx:ProductExecutor)=>Promise<T>):Promise<T>{
  return super.transaction(tx=>work(new Proxy(tx,{get:(target,key)=>key==='execute'?(...args:unknown[])=>{
   this.calls++;
   if(this.calls===this.failAt)throw new Error('SYNTHETIC_INTERRUPTION');
   return Reflect.apply(target.execute,target,args);
  }:Reflect.get(target,key)})));
 }
}
function publicEvent(source:string,id:string){return {event_id:id,schema_version:1,name:'page.view',source,environment:'development',occurred_at:'2026-12-01T00:00:00Z',anonymous_id:'visitor-'+id,session_id:'session-'+id,properties:{path:'/pricing',surface:'marketing'}};}
async function addInbox(source:string,entries:{id:string;payload:unknown;environment?:string;trust?:string;blocker?:string;attempts?:number}[]){
 await application.database.db.execute(sql`INSERT INTO analytics_inbox(source,environment,event_id,payload,content_hash,trust,blocker,attempts) VALUES ${sql.join(entries.map(entry=>sql`(${source},${entry.environment??'development'},${entry.id},${JSON.stringify(entry.payload)}::jsonb,${'synthetic-'+entry.id},${entry.trust??'public'},${entry.blocker??null},${entry.attempts??0})`),sql`,`)}`);
}
async function inboxRows(source:string){return (await application.database.db.execute(sql`SELECT event_id,state,blocker,attempts,applied_at,environment FROM analytics_inbox WHERE source=${source} ORDER BY id`)).rows;}
async function eventRows(source:string){return (await application.database.db.execute(sql`SELECT event_id,name,company_id,branch_id,anonymous_id,session_id,properties FROM analytics_events WHERE source=${source} ORDER BY id`)).rows;}
async function cleanRows(source:string){
 await application.database.db.execute(sql`DELETE FROM analytics_inbox WHERE source=${source}`);
 await application.database.db.execute(sql`DELETE FROM analytics_events WHERE source=${source}`);
}
test('a full public batch uses three database statements and preserves every event in order',async()=>{
 const source='worker-public-'+randomUUID(),store=new ObservedStore(),worker=createCollectionRuntime(store,{environment:'development'}).worker;
 const entries=Array.from({length:100},(_,index)=>{const id='public-'+index;return {id,payload:publicEvent(source,id)};});
 try{
  await addInbox(source,entries);
  expect(await worker.processBatch()).toEqual({processed:100,applied:100,deferred:0,quarantined:0});
  expect((await eventRows(source)).map(row=>row.event_id)).toEqual(entries.map(entry=>entry.id));
  expect((await inboxRows(source)).every(row=>row.state==='applied'&&row.blocker===null&&row.applied_at!==null)).toBe(true);
  expect(store.calls).toBe(3);
 }finally{await cleanRows(source);}
});
test('public dispatch keeps a preexisting event, quarantines only invalid stored rows and isolates environments',async()=>{
 const source='worker-public-'+randomUUID(),store=new ObservedStore(),worker=createCollectionRuntime(store,{environment:'development'}).worker;
 const old=publicEvent(source,'existing');
 try{
  await application.database.db.execute(sql`INSERT INTO analytics_events(source,environment,event_id,name,occurred_at,properties) VALUES(${source},'development','existing','page.view',${old.occurred_at}::timestamptz,'{"path":"/existing"}'::jsonb)`);
  await addInbox(source,[{id:'existing',payload:old,blocker:'OLD_BLOCKER',attempts:2},{id:'invalid',payload:{...publicEvent(source,'invalid'),company_id:'forged'},attempts:3},{id:'valid',payload:publicEvent(source,'valid')},{id:'other-environment',payload:{...publicEvent(source,'other-environment'),environment:'synthetic'},environment:'synthetic'}]);
  expect(await worker.processBatch()).toEqual({processed:3,applied:2,deferred:0,quarantined:1});
  const rows=await inboxRows(source);
  expect(rows).toMatchObject([{event_id:'existing',state:'applied',blocker:null,attempts:2},{event_id:'invalid',state:'quarantined',blocker:'INVALID_STORED_EVENT',attempts:4,applied_at:null},{event_id:'valid',state:'applied',blocker:null,attempts:0},{event_id:'other-environment',state:'pending',blocker:null,applied_at:null}]);
  expect(await eventRows(source)).toMatchObject([{event_id:'existing',properties:{path:'/existing'}},{event_id:'valid',company_id:null,branch_id:null,anonymous_id:'visitor-valid',session_id:'session-valid',properties:{path:'/pricing',surface:'marketing'}}]);
 }finally{await cleanRows(source);}
});
test('competing public workers and interruption before settlement preserve exactly-once results',async()=>{
 const source='worker-public-'+randomUUID(),entries=Array.from({length:100},(_,index)=>{const id='public-'+index;return {id,payload:publicEvent(source,id)};});
 try{
  await addInbox(source,entries);
  const interrupted=createCollectionRuntime(new ObservedStore(3),{environment:'development'}).worker;
  await expect(interrupted.processBatch()).rejects.toThrow('SYNTHETIC_INTERRUPTION');
  expect(await eventRows(source)).toHaveLength(0);
  expect((await inboxRows(source)).every(row=>row.state==='pending')).toBe(true);
  const first=createCollectionRuntime(application.database,{environment:'development'}).worker,second=createCollectionRuntime(application.database,{environment:'development'}).worker;
  const results=await Promise.all([first.processBatch(50),second.processBatch(50)]);
  expect(results).toEqual([{processed:50,applied:50,deferred:0,quarantined:0},{processed:50,applied:50,deferred:0,quarantined:0}]);
  expect(new Set((await eventRows(source)).map(row=>row.event_id))).toEqual(new Set(entries.map(entry=>entry.id)));
  expect(await first.processBatch()).toEqual({processed:0,applied:0,deferred:0,quarantined:0});
 }finally{await cleanRows(source);}
});
test('a mixed trusted/public selection keeps the original trusted projection and public attribution boundary',async()=>{
 const source='worker-mixed-'+randomUUID(),store=new ObservedStore(),worker=createCollectionRuntime(store,{environment:'development'}).worker,leadId=randomUUID(),id=randomUUID();
 const trusted={event_id:id,schema_version:1,name:'lead.created',source,environment:'development',occurred_at:'2026-12-01T00:00:00Z',effective_at:'2026-12-01T00:00:00Z',aggregate_type:'lead',aggregate_id:leadId,aggregate_version:'1',properties:{lead_id:leadId,anonymous_id:'synthetic-visitor'}};
 try{
  await addInbox(source,[{id:'public-first',payload:publicEvent(source,'public-first')},{id,payload:trusted,trust:'trusted'},{id:'public-last',payload:publicEvent(source,'public-last')}]);
  expect(await worker.processBatch()).toEqual({processed:3,applied:3,deferred:0,quarantined:0});
  expect(await worker.checkpoint(source,'lead',leadId)).toMatchObject({version:'1',companyId:null});
  expect(await eventRows(source)).toMatchObject([{event_id:'public-first',company_id:null,branch_id:null},{event_id:id,name:'lead.created'},{event_id:'public-last',company_id:null,branch_id:null}]);
 }finally{await cleanRows(source);}
});
test('duplicate identities within stored public payloads retain the first event without losing settlement',async()=>{
 const source='worker-duplicate-'+randomUUID(),worker=createCollectionRuntime(application.database,{environment:'development'}).worker;
 try{
  await addInbox(source,[{id:'stored-first',payload:publicEvent(source,'duplicate-payload')},{id:'stored-second',payload:{...publicEvent(source,'duplicate-payload'),properties:{path:'/second'}}}]);
  expect(await worker.processBatch()).toEqual({processed:2,applied:2,deferred:0,quarantined:0});
  expect(await eventRows(source)).toMatchObject([{event_id:'duplicate-payload',properties:{path:'/pricing',surface:'marketing'}}]);
  expect((await inboxRows(source)).map(row=>row.state)).toEqual(['applied','applied']);
 }finally{await cleanRows(source);}
});
