const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {createLocal}=require('./app.cjs');
let app;
before(async()=>{app=await createLocal()});
after(async()=>{await app?.close()});
async function api(path='',data,user='100',method=data?'POST':'GET',expected=200){
 const result=await fetch(app.url+'/api/assignments'+path,{method,headers:{'Content-Type':'application/json','x-demo-user':user},body:data?JSON.stringify(data):undefined});
 const value=await result.json();
 if(expected===200&&result.ok)return value;
 assert.equal(result.status,expected,JSON.stringify(value).slice(0,310));return value;
}
const future=h=>new Date(Date.now()+3600000*h).toISOString();
const payload=(extra={})=>({title:'运营提报',period:'01',priority:'high',category:'promotion',dueAt:future(36),formLink:'https://example.test/form',personKeys:['p101','p102','p102'],l3Ids:['t0'],extraRecipientUserIds:['102','109'],status:'published',...extra});
const create=async changes=>(await api('',payload(changes))).item;
const edit=(id,changes,code=200)=>api('/'+id,payload(changes),'100','PUT',code);
const remind=(id,keys,user='100',requestId=randomUUID(),code=200)=>api('/'+id+'/notices',{keys,requestId},user,'POST',code);
const confirm=(id,user,code=200)=>api('/'+id+'/filled',{},user,'POST',code);
const history=id=>api('/'+id+'/notices');
const dueNow=async id=>app.pg.query("update assignment_notice set run_at=now()-interval '1 minute' where id=$1",[id]);

test('预览、快照、应填人数与跨来源账号一致，缺省不发',async()=>{
 const p=await api('/preview',payload());
 assert.deepEqual(p.keys,['p101','p102','extra:109']);
 const r=await create({expectedKeys:p.keys});
 assert.equal(r.notifiedCount,3);assert.equal(r.completion.expectedCount,3);
 assert.equal(app.outbox.length,0);assert.deepEqual(await history(r.id),[]);
 await api('/'+r.id+'/notify',{},'100','POST',400);
 await api('',payload({expectedKeys:['p101']}),'100','POST',409);
 assert.equal((await api('/'+r.id,undefined,'110')).item.title,r.title);
});
test('发布校验、计划碰撞和事务回滚',async()=>{
 const count=(await api()).items.length;
 for(const bad of [{formLink:''},{formLink:'javascript:test'},{title:' '},{dueAt:future(-1)},{personKeys:['unknown']},{reminders:[{mode:'at',at:future(-1)}]},{reminders:[{mode:'before',hours:1},{mode:'before',hours:1}]}])
 await api('',payload(bad),'100','POST',400);
 assert.equal((await api()).items.length,count);
});
test('草稿不触发消息，继续编辑后才发布，修改不重发',async()=>{
 const start=app.outbox.length;
 const draft=await create({status:'draft',formLink:'',notifyOnPublish:true,reminders:[{mode:'before',hours:1}]});
 assert.equal(draft.completion.expectedCount,0);
 const [saved]=await history(draft.id);assert.equal(saved.state,'draft');
 await dueNow(saved.id);await app.reminders.tick();assert.equal(app.outbox.length,start);
 await edit(draft.id,{notifyOnPublish:true,reminders:[]});
 assert.equal(app.outbox.length-start,3);
 assert.ok(app.outbox.at(-1).formUrl.endsWith('/assignments/'+draft.id+'/submit'));
 await edit(draft.id,{personKeys:['p103'],extraRecipientUserIds:[]});
 assert.equal(app.outbox.length-start,3);
 await edit(draft.id,{status:'draft'},409);
});
test('访问详情不确认，非本人不可代填；重复确认保留时间，确认后锁名单',async()=>{
 const r=await create(), id=r.id;
 assert.equal((await api('/'+id+'/submission-context',undefined,'101')).mySubmission,null);
 await confirm(id,'110',403);
 const [a,b]=await Promise.all([confirm(id,'101'),confirm(id,'101')]);
 assert.equal(a.item.submittedAt,b.item.submittedAt);
 assert.equal(a.completion.submittedCount,1);
 assert.equal((await api('/'+id+'/submissions',undefined,'110')).total,1);
 await edit(id,{personKeys:['p103']},409);
 await edit(id,{title:'已调整',reminders:[{mode:'before',hours:2}]});
 assert.equal((await api('/my?submissionStatus=submitted',undefined,'101')).items.find(x=>x.assignment.id===id).assignment.completion.rate,33.3);
 await api('/'+id,payload(),'110','PUT',403);
});
test('催报限定发布人，剔除已确认和取消勾选者，相同请求幂等',async()=>{
 const {id}=await create();
 await confirm(id,'101');const start=app.outbox.length;
 await remind(id,['p102'],'101',randomUUID(),403);
 await remind(id,['bogus'],'100',randomUUID(),400);
 const token=randomUUID();
 const jobs=await Promise.all([0,1].map(()=>remind(id,['p101','p102'],'100',token)));
 assert.equal(jobs[0].id,jobs[1].id);
 assert.deepEqual(app.outbox.slice(start).map(m=>m.recipient),['102']);
});
test('多时间、改期、取消、并发调度，只发一次且只催未填',async()=>{
 const {id}=await create({reminders:[{mode:'at',at:future(1)},{mode:'before',hours:2}]});
 const old=await history(id);assert.equal(old.length,2);
 const deadline=future(16);
 await edit(id,{dueAt:deadline,reminders:[{mode:'before',hours:2}]});
 const latest=await history(id);
 assert.equal(latest.filter(j=>j.state==='cancelled').length,2);
 const job=latest.find(j=>j.state==='waiting');
 assert.equal(Date.parse(deadline)-Date.parse(job.runAt),7200000);
 await confirm(id,'102');
 const start=app.outbox.length;
 for(const j of latest)await dueNow(j.id);
 await Promise.all([app.reminders.tick(),app.reminders.tick()]);await app.reminders.tick();
 assert.deepEqual(app.outbox.slice(start).map(m=>m.recipient).sort(),['101','109']);
 assert.equal((await history(id)).find(j=>j.id===job.id).state,'done');
});
test('首次失败补发只重试明确失败，未知和成功不重发',async()=>{
 app.failures.add('101');app.unknown.add('102');
 const r=await create({notifyOnPublish:true});
 app.failures.clear();app.unknown.clear();
 const [job]=await history(r.id);
 assert.deepEqual(job.results.map(item=>item.status).sort(),['failed','sent','unknown']);
 const start=app.outbox.length;
 await api('/'+r.id+'/notices/'+job.id+'/retry',{},'100');
 assert.deepEqual(app.outbox.slice(start).map(m=>m.recipient),['101']);
 await api('/'+r.id+'/notify',{},'100','POST',400);
});
test('手动催报失败，补发前再次排除已确认者',async()=>{
 const {id}=await create();app.failures.add('102');
 const job=await remind(id,['p101','p102']);app.failures.clear();
 const start=app.outbox.length;await confirm(id,'102');
 const retried=await api('/'+id+'/notices/'+job.id+'/retry',{});
 assert.equal(retried.results.find(r=>r.key==='p102').status,'skipped');
 assert.equal(app.outbox.length,start);
});


test('结束阻止确认和催报，取消计划，重新开启不恢复旧计划',async()=>{
 const {id}=await create({reminders:[{mode:'before',hours:2}]});
 await api('/'+id+'/end',{},'110','POST',403);
 await api('/'+id+'/end',{},'100');
 await confirm(id,'101',403);
 await remind(id,['p101'],'100',randomUUID(),400);
 assert.equal((await history(id))[0].state,'cancelled');
 await api('/'+id+'/reopen',{},'100');
 await confirm(id,'101');
 assert.equal((await history(id))[0].state,'cancelled');
});
test('优先级按截止自动计算，手动设置不随时间变化',async()=>{
 const automatic=await create({dueAt:future(24),priority:'low',priorityManual:false});
 assert.equal(automatic.priority,'high');
 const manual=await create({dueAt:future(24),priority:'low',priorityManual:true});
 assert.equal(manual.priority,'low');
});
test('迁移旧版计划及发送记录，重复迁移不会复制',async()=>{
 const fs=require('node:fs');
 await app.pg.exec(fs.readFileSync('local/legacy-fixture.sql','utf8'));
 const r=await create();
 const rule=randomUUID(),batch=randomUUID();
 const when=future(3);
 await app.pg.query("update assignment set reminder_rules=$1,submission_url=$2 where id=$3",[JSON.stringify([{id:rule,mode:'before_due',hoursBeforeDue:2,scheduledAt:when,status:'pending'}]),'https://example.test/app',r.id]);
 await app.pg.query("insert into assignment_reminder_batch(id,assignment_id,request_key,source,status,scheduled_at,rule_id) values ($1,$2,'r1','scheduled','pending',$3,$4)",[batch,r.id,when,rule]);
 const migration=fs.readFileSync('server/database/migrations/import-legacy-reminders.sql','utf8');
 await app.pg.exec(migration);await app.pg.exec(migration);
 const migrated=(await history(r.id)).filter(j=>j.id===batch);
 assert.equal(migrated.length,1);assert.equal(migrated[0].state,'waiting');assert.equal(migrated[0].rule.hours,2);
});
