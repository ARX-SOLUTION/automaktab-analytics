import {expect,it,vi} from 'vitest';
import {startApi} from '../src/main.js';
import {randomUUID} from 'node:crypto';
import {sql} from 'drizzle-orm';
import {PgDialect} from 'drizzle-orm/pg-core';
import type {SourceRecord} from '@automaktab/contracts';
import {ProductStore} from '../src/db/product-store.js';
import {SchoolService,snapshotHash} from '../src/modules/schools/schools.service.js';
it('protects owner reads and exposes observed traffic only after cookie login',async()=>{
 const runtime=await startApi({APP_ENV:'synthetic',DATABASE_URL:process.env.DATABASE_URL,PORT:'18309'});
 const base='http://127.0.0.1:18309';try{
  expect((await fetch(base+'/api/v1/overview')).status).toBe(401);
  expect((await fetch(base+'/api/v1/openapi.json')).status).toBe(401);
  const response=await fetch(base+'/api/v1/auth/demo-session',{method:'POST',headers:{Origin:'http://127.0.0.1:18517'}});expect(response.status).toBe(200);
  const cookie=response.headers.get('set-cookie')!.split(';')[0]!;
  const documentation=await fetch(base+'/api/v1/openapi.json',{headers:{cookie}});expect(documentation.status).toBe(200);const api=await documentation.json();expect(api.openapi).toBe('3.1.0');expect(Object.keys(api.paths).length).toBeGreaterThan(40);
  expect(api.paths['/api/v1/billing/contracts/{id}/closes'].post.requestBody.content['application/json'].schema.required).toEqual(expect.arrayContaining(['contractId','previewId','expectedPreviewHash','expectedLedgerRevision']));
  expect(api.paths['/internal/v1/events'].post.security).toEqual([{sourceBearer:[]}]);expect(api.paths['/collect/v1/events'].post.security).toEqual([]);
  const traffic=await fetch(base+'/api/v1/traffic/summary?from=2026-10-01&to=2026-11-01&environment=synthetic',{headers:{cookie}});expect(traffic.status).toBe(200);const result=await traffic.json();expect(result.data.definitionVersion).toBe('observed-events-v1');expect(result.meta.status).toMatch(/fresh|stale|partial/);
  expect((await fetch(base+'/api/v1/traffic/summary?from=2026-10-01&to=2026-11-01&environment=production',{headers:{cookie}})).status).toBe(403);
 }finally{await runtime.close();}
});
it('reviews opening debt, receipt, credit correction and full reversal through the real protected HTTP pipeline',async()=>{
 const runtime=await startApi({APP_ENV:'synthetic',DATABASE_URL:process.env.DATABASE_URL,PORT:'18311'}),base='http://127.0.0.1:18311',origin='http://127.0.0.1:18517',company=randomUUID();
 const login=await fetch(base+'/api/v1/auth/demo-session',{method:'POST',headers:{Origin:origin}}),cookie=login.headers.get('set-cookie')!.split(';')[0]!,session=(await login.json()).data;
 const headers={cookie,Origin:origin,'X-CSRF-Token':session.csrfToken,'Content-Type':'application/json'};
 const read=async(path:string)=>{const response=await fetch(base+'/api/v1'+path,{headers:{cookie}});expect(response.status).toBe(200);return (await response.json()).data;};
 const post=async(path:string,body:unknown,key?:string)=>{const response=await fetch(base+'/api/v1'+path,{method:'POST',headers:{...headers,...(key?{'Idempotency-Key':key}:{})},body:JSON.stringify(body)});expect(response.status).toBe(201);return (await response.json()).data;};
 const submit=async(path:string,preview:Record<string,unknown>)=>{const key=randomUUID(),result=await post(path,{...preview.input as object,previewId:preview.previewId,expectedPreviewHash:preview.previewHash,expectedLedgerRevision:preview.ledgerRevision},key);await post('/commands/'+key+'/acknowledgments',{});return result;};
 try{
  await runtime.application.database.db.execute(sql`INSERT INTO analytics_schools(id,environment,name,slug,status,is_demo,deleted_at,data_through) VALUES(${company},'synthetic','Synthetic Archived Finance School',${'school-'+company},'suspended',false,now(),now())`);
  const branch=randomUUID();await runtime.application.database.db.execute(sql`INSERT INTO analytics_branches(id,environment,company_id,name,is_active,data_through) VALUES(${branch},'synthetic',${company},'Synthetic Finance Branch',true,now())`);
  expect((await fetch(base+`/api/v1/usage/summary?companyId=${randomUUID()}&branchId=${branch}`,{headers:{cookie}})).status).toBe(400);
  expect((await fetch(base+`/api/v1/schools/${company}?companyId=${randomUUID()}`,{headers:{cookie}})).status).toBe(400);
  const policy=await read('/billing/policy-status');if(policy.status!=='confirmed'){const key=randomUUID();await post('/billing/policy-confirmations',{confirmed:true,expectedPolicyHash:policy.policyHash},key);await post('/commands/'+key+'/acknowledgments',{});}
  const now=new Date(),day=new Date(now.getTime()+5*3600000).toISOString().slice(0,10),next=new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString().slice(0,10);
  const opening=await post('/billing/opening-balance-previews',{companyId:company,amount:{currency:'UZS',minor:'100000'},asOf:day,dueDate:day,reason:'Synthetic owner-confirmed opening debt'});expect(opening.canCommit).toBe(true);
  const invoice=await submit('/billing/opening-balances',opening);expect(invoice.totalMinor).toBe('100000');
  const paymentPreview=await post('/billing/payment-previews',{companyId:company,amount:{currency:'UZS',minor:'120000'},receivedAt:now.toISOString(),method:'bank_transfer',reference:'synthetic-only'});
  const payment=await submit('/billing/payments',paymentPreview);expect(payment.unallocatedMinor).toBe('20000');
  const correction=await post('/billing/invoices/'+invoice.id+'/correction-previews',{type:'credit',correctedTotalMinor:'80000',reason:'Synthetic reviewed invoice correction'});
  await submit('/billing/invoices/'+invoice.id+'/corrections',correction);
  const corrected=await read('/billing/invoices/'+invoice.id);expect(corrected.totalMinor).toBe('100000');expect(corrected.correctedTotalMinor).toBe('80000');expect(corrected.outstandingMinor).toBe('0');
  expect((await read('/billing/credits?companyId='+company)).items[0].unallocatedMinor).toBe('40000');
  const reversal=await post('/billing/payments/'+payment.id+'/reversal-previews',{reason:'Synthetic mistaken receipt reversal'});await submit('/billing/payments/'+payment.id+'/reversals',reversal);
  expect((await read('/billing/invoices/'+invoice.id)).outstandingMinor).toBe('80000');
  const overview=await read(`/overview?companyId=${company}&from=${day}&to=${next}`);expect(overview.metrics.find((metric:{key:string})=>metric.key==='debt').value).toBe('80000');expect(overview.metrics.find((metric:{key:string})=>metric.key==='collected').value).toBe('0');
  expect((await read(`/audit?companyId=${company}&from=${day}&to=${next}`)).items.some((item:{id:string})=>item.id.startsWith('billing:'))).toBe(true);
  const privateKey=randomUUID(),invalid=await fetch(base+'/api/v1/billing/payments',{method:'POST',headers:{...headers,'Idempotency-Key':privateKey},body:JSON.stringify({reference:{phone:'private-test-value'}})});expect(invalid.status).toBe(400);
  const rejected=await read('/commands/'+privateKey);expect(rejected).toMatchObject({state:'notCommitted',code:'INVALID_REQUEST'});
  const intent=await runtime.application.database.db.execute(sql`SELECT body FROM billing_http_intents WHERE intent_id=${privateKey}`);expect(intent.rows).toEqual([{body:{}}]);await post('/commands/'+privateKey+'/acknowledgments',{});
  for(const invalidBody of [[],null]){
   const invalidKey=randomUUID(),invalidResponse=await fetch(base+'/api/v1/billing/payments',{method:'POST',headers:{...headers,'Idempotency-Key':invalidKey},body:JSON.stringify(invalidBody)});expect(invalidResponse.status).toBe(400);
   expect(await read('/commands/'+invalidKey)).toMatchObject({state:'notCommitted',code:'INVALID_REQUEST'});
   expect((await read('/commands')).items.some((item:{key:string})=>item.key===invalidKey)).toBe(true);
   const invalidIntent=await runtime.application.database.db.execute(sql`SELECT body FROM billing_http_intents WHERE intent_id=${invalidKey}`);expect(invalidIntent.rows).toEqual([{body:{}}]);await post('/commands/'+invalidKey+'/acknowledgments',{});
  }
  for(const invalidDate of ['2026-13-01','2026-02-30'])expect((await fetch(base+'/api/v1/billing/invoices?from='+invalidDate+'&to=2026-11-01',{headers:{cookie}})).status).toBe(400);
 }finally{await runtime.close();}
});
it('discovers and replays a lost financial response after logout without executing a new intent',async()=>{
 const runtime=await startApi({APP_ENV:'synthetic',DATABASE_URL:process.env.DATABASE_URL,PORT:'18310'}),base='http://127.0.0.1:18310',origin='http://127.0.0.1:18517';
 const login=async()=>{const response=await fetch(base+'/api/v1/auth/demo-session',{method:'POST',headers:{Origin:origin}});return {cookie:response.headers.get('set-cookie')!.split(';')[0]!,session:(await response.json()).data};};
 try{let user=await login();const policy=(await (await fetch(base+'/api/v1/billing/policy-status',{headers:{cookie:user.cookie}})).json()).data;
  const key=randomUUID(),body={confirmed:true,expectedPolicyHash:policy.policyHash};const headers=()=>({cookie:user.cookie,Origin:origin,'X-CSRF-Token':user.session.csrfToken,'Content-Type':'application/json','Idempotency-Key':key});
  const commit=await fetch(base+'/api/v1/billing/policy-confirmations',{method:'POST',headers:headers(),body:JSON.stringify(body)});expect(commit.status).toBe(201);const original=(await commit.json()).data;
  await fetch(base+'/api/v1/auth/session',{method:'DELETE',headers:headers()});user=await login();
  const discovered=(await (await fetch(base+'/api/v1/commands?status=unresolved',{headers:{cookie:user.cookie}})).json()).data;expect(discovered.items.some((item:{key:string})=>item.key===key)).toBe(true);
  const replay=await fetch(base+'/api/v1/billing/policy-confirmations',{method:'POST',headers:headers(),body:JSON.stringify(body)});expect(replay.status).toBe(201);expect((await replay.json()).data.revisionId).toBe(original.revisionId);
  expect((await fetch(base+`/api/v1/commands/${key}/acknowledgments`,{method:'POST',headers:headers(),body:'{}'})).status).toBe(201);
  const remaining=(await (await fetch(base+'/api/v1/commands?status=unresolved',{headers:{cookie:user.cookie}})).json()).data;expect(remaining.items.some((item:{key:string})=>item.key===key)).toBe(false);
 }finally{await runtime.close();}
});

it('reads billing subjects with one source quality inspection and preserves protected scope and source states',async()=>{
 const runtime=await startApi({APP_ENV:'synthetic',DATABASE_URL:process.env.DATABASE_URL,PORT:'18312'});
 const base='http://127.0.0.1:18312/api/v1',source='crm-subjects-'+randomUUID(),company=randomUUID(),other=randomUUID(),branch=randomUUID(),otherBranch=randomUUID(),archived=randomUUID(),oldBranch=randomUUID();
 const first=company+'-1',second=company+'-2',oldSubject=archived+'-1',cutover='2026-08-31T19:00:00Z',asOf=new Date().toISOString();
 const schools=runtime.app.get(SchoolService),store=runtime.app.get(ProductStore),db=runtime.application.database.db;
 // Bind only this isolated Nest instance to a unique synthetic source, leaving seed source crm untouched.
 schools.options.trustedSource=source;
 const records:SourceRecord[]=[
  ...[company,other,archived].map(id=>({aggregate_type:'company' as const,aggregate_id:id,aggregate_version:'0',company_id:id,properties:{name:'Synthetic School',slug:'school-'+id,status:'active',is_demo:false,created_at:cutover,deleted_at:id===archived?cutover:null}})),
  ...[[branch,company],[otherBranch,other],[oldBranch,archived]].map(([id,owner])=>({aggregate_type:'branch' as const,aggregate_id:id!,aggregate_version:'0',company_id:owner!,properties:{name:'Synthetic Branch',company_id:owner,is_active:id!==oldBranch,created_at:cutover,deleted_at:id===oldBranch?cutover:null}})),
  ...[[first,company,branch],[second,company,branch],[oldSubject,archived,oldBranch]].map(([id,owner,branchId])=>({aggregate_type:'student' as const,aggregate_id:id!,aggregate_version:'0',company_id:owner!,properties:{company_id:owner,branch_id:branchId,status:id===oldSubject?'dropped':'active',billing_subject_id:id,created_at:cutover,deleted_at:id===oldSubject?cutover:null}}))
 ];
 const snapshot={schema_version:1,source,environment:'synthetic',cutover_at:cutover,as_of:asOf,barrier_version:'0',records,heads:records.map(({aggregate_type,aggregate_id,aggregate_version})=>({aggregate_type,aggregate_id,aggregate_version})),signal_heads:[],snapshot_hash:snapshotHash(records),baseline_records:records,baseline_hash:snapshotHash(records)};
 const path='/schools/'+company+'/billing-subjects',scope='?companyId='+company+'&from=2026-09-01&to=2026-09-02';
 try{
  await schools.acceptSnapshot(snapshot,'Bearer '+runtime.application.config.ingestToken);
  expect((await fetch(base+path+scope)).status).toBe(401);
  const login=await fetch(base+'/auth/demo-session',{method:'POST',headers:{Origin:'http://127.0.0.1:18517'}});expect(login.status).toBe(200);
  const cookie=login.headers.get('set-cookie')!.split(';')[0]!,get=(url:string)=>fetch(base+url,{headers:{cookie}});
  const read=async(url:string)=>{const response=await get(url);expect(response.status).toBe(200);return response.json();};
  const spy=vi.spyOn(store,'query');let inspections:number;
  try{
   const result=await read(path+scope+'&limit=1');
   expect(result.data).toEqual({items:[{id:first,sourceId:first,branchId:branch,status:'active',eligibleFrom:'2026-09-01',eligibleTo:null}],nextCursor:first});
   expect(result.meta).toMatchObject({status:'fresh',dataThrough:asOf,coverageFrom:cutover.replace('Z','.000Z'),warnings:[]});
   const dialect=new PgDialect();inspections=spy.mock.calls.filter(([,query])=>dialect.sqlToQuery(query).sql.includes('SELECT manifest,as_of,cutover_at,content_hash FROM analytics_barriers')).length;
  }finally{spy.mockRestore();}
  expect((await read(path+scope+'&branchId='+branch+'&cursor='+first)).data).toEqual({items:[{id:second,sourceId:second,branchId:branch,status:'active',eligibleFrom:'2026-09-01',eligibleTo:null}],nextCursor:null});
  expect((await read('/schools/'+archived+'/billing-subjects?companyId='+archived+'&from=2026-09-01&to=2026-09-02')).data).toMatchObject({items:[{id:oldSubject,status:'dropped',eligibleTo:'2026-09-01'}]});
  expect((await get(path+scope+'&environment=production')).status).toBe(403);
  expect((await get(path+scope+'&branchId='+otherBranch)).status).toBe(400);
  expect((await get(path+'?companyId='+other)).status).toBe(400);
  expect((await get(path+scope+'&limit=101')).status).toBe(400);
  expect((await get('/schools/invalid%20id/billing-subjects')).status).toBe(400);
  expect((await get('/schools/'+randomUUID()+'/billing-subjects')).status).toBe(404);
  const unproved=randomUUID();await db.execute(sql`INSERT INTO analytics_schools(id,environment,name,slug,status,is_demo,data_through) VALUES(${unproved},'synthetic','Unproved Synthetic School',${'school-'+unproved},'active',false,now())`);
  expect((await get('/schools/'+unproved+'/billing-subjects')).status).toBe(404);
  const old=new Date(Date.now()-3*60000).toISOString();
  await db.execute(sql`UPDATE analytics_barriers SET as_of=${old}::timestamptz,manifest=${JSON.stringify({...snapshot,as_of:old})}::jsonb WHERE source=${source} AND environment='synthetic'`);
  expect((await read(path+scope)).meta).toMatchObject({status:'stale',dataThrough:old,warnings:['SOURCE_BARRIER_STALE']});
  expect((await read(path+'?companyId='+company+'&from=2026-08-30&to=2026-09-02')).meta).toMatchObject({status:'partial',warnings:expect.arrayContaining(['COVERAGE_UNKNOWN','SOURCE_BARRIER_STALE'])});
  await db.execute(sql`UPDATE analytics_barriers SET manifest='{}'::jsonb WHERE source=${source} AND environment='synthetic'`);
  expect((await read(path+scope)).meta).toMatchObject({status:'partial',dataThrough:null,warnings:['SOURCE_MANIFEST_INVALID']});
  await db.execute(sql`DELETE FROM analytics_barriers WHERE source=${source} AND environment='synthetic'`);
  const missing=await read(path+scope);expect(missing.data.items).toHaveLength(2);expect(missing.meta).toMatchObject({status:'partial',dataThrough:null,warnings:['SOURCE_BARRIER_MISSING']});
  // The previous detail guard executed an entire redundant inspection before wrap's inspection.
  expect(inspections).toBe(1);
 }finally{await runtime.close();}
});
