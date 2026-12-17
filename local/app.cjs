// 仅本地测试入口。真实控制器和服务，替换数据库、平台身份、通讯录与消息通道。
require('reflect-metadata');
const fs=require('node:fs');
const path=require('node:path');
const swc=require('@swc/core');
const {PGlite}=require('@electric-sql/pglite');
const {drizzle}=require('drizzle-orm/pglite');
const {Module, Global, ValidationPipe}=require('@nestjs/common');
const {NestFactory}=require('@nestjs/core');
const {PG_DATABASE,AuthNPaasService,CapabilityService}=require('@lark-apaas/fullstack-nestjs-core');
const users=require('./directory.json');
const root=path.join(__dirname,'..');
const build=path.join(root,'.cache','local');
for(const folder of ['server','shared']){
 for(const file of fs.readdirSync(path.join(root,folder),{recursive:true})){
  if(!file.endsWith('.ts')||file.endsWith('.d.ts')) continue;
  const input=path.join(root,folder,file), output=path.join(build,folder,file.slice(0,-3)+'.js');
  fs.mkdirSync(path.dirname(output),{recursive:true});
  const source=fs.readFileSync(input,'utf8').replace(/(['"])@(server|shared)\//g,(_,q,prefix)=>q+path.join(build,prefix)+'/');
  fs.writeFileSync(output,swc.transformSync(source,{swcrc:false,configFile:false,
    jsc:{parser:{syntax:'typescript',decorators:true},target:'es2022',transform:{legacyDecorator:true,decoratorMetadata:true}},
    module:{type:'commonjs'}}).code);
 }
}
const business=name=>require(path.join(build,'server/modules/assignments',name));
const {AssignmentsModule}=business('assignments.module');
const {ReminderService}=business('reminder.service');
const {AssignmentsService}=business('assignments.service');
const {AssignmentFilledService}=business('assignment-filled.service');

async function createLocal({seed=false,port=0,persist=false}={}){
 if(persist)fs.mkdirSync(path.join(root,'.local'),{recursive:true});
 const pg=new PGlite(persist?path.join(root,'.local','preview-db'):undefined);
 const sqlFile=rel=>pg.exec(fs.readFileSync(path.join(root,rel),'utf8'));
 const fresh=!(await pg.query("select to_regclass('assignment') as table_name")).rows[0].table_name;
 if(fresh){
  await sqlFile('local/bootstrap.sql');
  for(const name of ['submission','external-confirmation','completion-counts','reminders']){
    await sqlFile('server/database/migrations/assignment-'+name+'.sql');
  }
  const groups=[['手机数码','手机整机',[101,102,103]],['手机数码','智能配件',[102,104,105]],['大家电','冰箱洗衣机',[106,108,100]],['大家电','空调厨电',[107,103,100]]];
  for(const [id,name] of Object.entries(users).slice(0,9)){
   await pg.query('insert into roster_person(person_key,name,email,sort_order,miaoda_user_id) values ($1,$2,$3,$4,$5)',['p'+id,name,id+'@example.test',Number(id),id]);
  }
  for(const [i,[track,group,ids]] of groups.entries()) for(const id of ids)
   await pg.query('insert into roster_entry(person_key,track_l3_id,track_l3_name,track_group_id,track_group_name,department,sort_order) values ($1,$2,$3,$4,$5,$6,$7)',['p'+id,'t'+Math.floor(i/2),track,'g'+i,group,'电商运营',i]);
 }
 const outbox=[], failures=new Set(),unknown=new Set();
 const db=drizzle(pg);
 const platform=[
  {provide:PG_DATABASE,useValue:db},
  {provide:AuthNPaasService,useValue:{listUsersByIds:async ids=>ids.map(id=>users[id]?{miaodaUserID:id,name:{zh_cn:users[id]}}:null)}},
  {provide:CapabilityService,useValue:{load:()=>({call:async(_,params)=>{
   outbox.push(params);
   if(unknown.has(params.recipient))return {};
   return {success:!failures.has(params.recipient)};
  }})}},
 ];
 class LocalPlatform{}
 Global()(LocalPlatform);
 Module({providers:platform,exports:platform.map(p=>p.provide)})(LocalPlatform);
 class LocalApp{}
 Module({imports:[LocalPlatform,AssignmentsModule]})(LocalApp);
 const app=await NestFactory.create(LocalApp,{logger:['error'],abortOnError:false});
 app.use((req,res,next)=>{
  const id=req.headers['x-demo-user']||'100';
  if(!Object.hasOwn(users,id))return res.status(401).end();
  req.userContext={userId:id,userName:users[id]};
  next();
 });
 app.useGlobalPipes(new ValidationPipe({transform:true,whitelist:true,forbidNonWhitelisted:true}));
 app.useGlobalFilters({catch(error,host){
  const status=error.getStatus?.()||500;
  if(status===500) console.error(error);
  const why=error.getResponse?.().message||error.message;
  host.switchToHttp().getResponse().status(status).json({error:{message:Array.isArray(why)?why.join('，'):why}});
 }});
 await app.listen(port,'127.0.0.1');
 const reminders=app.get(ReminderService);
 if(fresh&&seed) {
  const ass=app.get(AssignmentsService),filled=app.get(AssignmentFilledService);
  const titles=['年货节重点商品提报','核心货品库存盘点','新品首发资源申报','重点城市品牌覆盖调研','周度经营复盘','跨年活动会场素材收集'];
  const cats=['promotion','supply','special','city_research','other','promotion'];
  for(const [i,title] of titles.entries()){
   const ids=[100,101,102,103,104,105,106,107,108].slice(0,5+i%4);
   const due=new Date(Date.now()+86400000*(i+1)); due.setHours(18,0,0,0);
   const actor={userId:i===0||i===2?'100':'104',origin:'http://127.0.0.1:4173'};
   const {item}=await ass.create({title,period:'0'+(i+1),category:cats[i],priority:['high','medium','medium','low','low','medium'][i],status:'published',formLink:(process.env.ASSIGNMENT_ORIGIN||'http://127.0.0.1:4173')+'/demo-form',dueAt:due.toISOString(),personKeys:ids.map(id=>'p'+id),l3Ids:['t0','t1'],extraRecipientUserIds:[]},actor);
   for(const id of ids.slice(i%2?0:1,Math.min(ids.length,i+3))){
    await filled.markFilled(item.id,{...actor,userId:String(id)});
   }
  }
 }
 return {pg,app,outbox,failures,unknown,reminders,url:await app.getUrl(),close:async()=>{await app.close();await pg.close();}};
}
module.exports={createLocal};
