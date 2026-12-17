import {recommendedPriority} from '@shared/priority';
import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PG_DATABASE, type PostgresJsDatabase } from '@lark-apaas/fullstack-nestjs-core';
import { and, asc, desc, eq, inArray, isNull, lt, lte } from 'drizzle-orm';
import { assignment, assignmentRecipient, assignmentSubmission } from '@server/database/schema';
import { notice } from '@server/database/notices';
import { isAssignmentPriority } from '@shared/api.interface';
import { planTimes, type Delivery, type NotificationJob, type PlanRule } from '@shared/reminders';
import { buildSubmissionUrl } from './app-url';
import { parseNotifyResults } from './assignment.mapper';
import { buildNotifyBody } from './notify-message';
import { PluginNotifyService } from './plugin-notify.service';
import type { AssignmentActor, AssignmentExecutor, AssignmentTx } from './types';

type Task = typeof assignment.$inferSelect;
type Job = typeof notice.$inferSelect;
const MAX_IDLE = 10*60_000;
const asDto = (job:Job):NotificationJob => ({
  id:job.id, kind:job.kind, state:job.state, rule:job.rule, runAt:job.runAt.toISOString(),
  updatedAt:job.updatedAt.toISOString(), results:job.results,
});
const targets = (db:AssignmentExecutor,id:string) => db.select({
  key:assignmentRecipient.recipientKey, name:assignmentRecipient.name, userId:assignmentRecipient.userId,
  submittedAt:assignmentSubmission.submittedAt,
}).from(assignmentRecipient).leftJoin(assignmentSubmission,eq(assignmentSubmission.recipientId,assignmentRecipient.id))
.where(eq(assignmentRecipient.assignmentId,id)).orderBy(asc(assignmentRecipient.recipientKey));

@Injectable()
export class ReminderService {
  private readonly logger = new Logger(ReminderService.name);
  constructor(@Inject(PG_DATABASE) private readonly db:PostgresJsDatabase, private readonly plugin:PluginNotifyService) {}

  async history(id:string) {
    const rows=await this.db.select().from(notice).where(eq(notice.assignmentId,id)).orderBy(desc(notice.runAt));
    return rows.map(asDto);
  }

  private async lock(tx:AssignmentTx,id:string,actor?:AssignmentActor) {
    const [task]=await tx.select().from(assignment).where(eq(assignment.id,id)).for('update');
    if(!task) throw new NotFoundException('作业不存在');
    if(actor && (!actor.userId || actor.userId!==task.createdBy)) throw new ForbiddenException('只有发布人可以催报或补发');
    if(task.status!=='published' || task.ended) throw new BadRequestException('草稿不能发送消息');
    return task;
  }

  // 由作业保存事务调用。未执行的计划整批替换，执行记录永不覆盖。
  async configure(tx:AssignmentTx,task:Task,actor:AssignmentActor,initial:boolean,rules:PlanRule[]|undefined) {
    const id=task.id;
    const [active]=await tx.select().from(notice).where(and(eq(notice.assignmentId,id),eq(notice.state,'running'))).limit(1);
    if(active) throw new ConflictException('正在发送通知，请稍后再修改');
    const [immediate]=await tx.select().from(notice).where(and(eq(notice.assignmentId,id),eq(notice.state,'waiting'),inArray(notice.kind,['manual','initial']))).limit(1);
    if(immediate)throw new ConflictException('正在等待发送，请稍后再修改');
    const detailUrl=buildSubmissionUrl(actor.origin,id);
    const old=await tx.select().from(notice).where(and(eq(notice.assignmentId,id),eq(notice.kind,'scheduled'),inArray(notice.state,['waiting','draft'])));
    const plans=rules??old.flatMap(j=>j.rule?[j.rule]:[]);
    let times:Date[];
    try { times=planTimes(plans,task.dueAt,Date.now(),task.status==='draft'); }
    catch(error) { throw new BadRequestException((error as Error).message); }
    const unchanged=plans.length===old.length && old.every(j=>j.state===(task.status==='draft'?'draft':'waiting')&&
     times.some((time,i)=>time.getTime()===j.runAt.getTime()&&plans[i].mode===j.rule?.mode));
    if(unchanged && !initial)return;
    if(old.length) await tx.update(notice).set({state:'cancelled', updatedAt:new Date()}).where(inArray(notice.id,old.map(j=>j.id)));
    if(plans.length) await tx.insert(notice).values(plans.map((rule,i):typeof notice.$inferInsert=>({
      assignmentId:id,kind:'scheduled',state:task.status==='draft'?'draft':'waiting',detailUrl,rule,runAt:times[i],updatedAt:new Date(),results:[],
    })));
    if(!initial || task.status!=='published') return;
    const [job]=await tx.insert(notice).values({assignmentId:id,kind:'initial',state:'waiting',runAt:new Date(),updatedAt:new Date(),detailUrl,results:[]}).returning();
    return job.id;
  }

  async manual(id:string,actor:AssignmentActor,keys:string[],requestId:string) {
    const job=await this.db.transaction(async tx=>{
      await this.lock(tx,id,actor);
      const [existing]=await tx.select().from(notice).where(and(eq(notice.assignmentId,id),eq(notice.requestId,requestId)));
      if(existing) return existing;
      const recipients=await targets(tx,id);
      const selected=new Set(keys);
      const filtered=recipients.filter(r=>selected.has(r.key));
      if(!filtered.length||filtered.length!==selected.size) throw new BadRequestException('名单已变化，请重新核对');
      if(!filtered.some(r=>!r.submittedAt)) throw new BadRequestException('所选成员都已确认，无需催报');
      const [created]=await tx.insert(notice).values({
        assignmentId:id,kind:'manual',state:'waiting',runAt:new Date(),updatedAt:new Date(),requestId,
        detailUrl:buildSubmissionUrl(actor.origin,id),
        results:filtered.map(({key,name}):Delivery=>({key,name,status:'queued',attempts:0})),
      }).returning();
      return created;
    });
    return this.run(job.id);
  }

  async retry(id:string, actor:AssignmentActor, jobId?:string) {
    const job=await this.db.transaction(async tx=>{
      const task=await this.lock(tx,id,actor);
      const [previous]=await tx.select().from(notice).where(and(eq(notice.assignmentId,id),jobId?eq(notice.id,jobId):eq(notice.kind,'initial'))).for('update');
      if(previous && previous.state!=='done') throw new ConflictException('当前批次还未结束');
      if(!previous && jobId) throw new NotFoundException('未找到发送记录');
      const legacy=parseNotifyResults(task.notifyResults);
      const delivered=new Set(legacy.filter(r=>r.status==='sent').map(r=>r.recipientId).filter(Boolean));
      const old=previous?.results??legacy.map((r):Delivery=>({
        key:r.personKey,name:r.name,status:r.recipientId&&delivered.has(r.recipientId)?'sent':r.status,attempts:1,
      }));
      if(!old.some(r=>r.status==='failed')) throw new BadRequestException('没有可补发的失败记录');
      const results=old.map((r):Delivery=>r.status==='failed'?{...r,status:'queued',error:undefined}:r);
      const updatedAt=new Date();
      if(previous) {
        await tx.update(notice).set({state:'waiting',results,updatedAt}).where(eq(notice.id,previous.id));
        return previous.id;
      }
      const [imported]=await tx.insert(notice).values({
        assignmentId:id,kind:'initial',state:'waiting',runAt:updatedAt,updatedAt,detailUrl:buildSubmissionUrl(actor.origin,id),results,
      }).returning();
      return imported.id;
    });
    return this.run(job);
  }

  // 行锁只覆盖领取，网络调用在事务外。单个批次仅有一个执行者。
  private async claim(job:Job) {
    return this.db.transaction(async tx=>{
      const task=await this.lock(tx,job.assignmentId);
      const [claimed]=await tx.update(notice).set({state:'running',updatedAt:new Date()})
        .where(and(eq(notice.id,job.id),eq(notice.state,'waiting'),lte(notice.runAt,new Date()))).returning();
      if(!claimed) return;
      const members=await targets(tx,task.id);
      if(!claimed.results.length) claimed.results=members.filter(r=>claimed.kind==='initial'||!r.submittedAt)
        .map(({key,name})=>({key,name,status:'queued',attempts:0}));
      await tx.update(notice).set({results:claimed.results}).where(eq(notice.id,job.id));
      return {task,claimed,members};
    });
  }

  async run(id:string):Promise<NotificationJob> {
    const [job]=await this.db.select().from(notice).where(eq(notice.id,id));
    if(!job) throw new NotFoundException('未找到发送记录');
    if(job.state!=='waiting') return asDto(job);
    const data=await this.claim(job);
    if(!data) {
      const [current]=await this.db.select().from(notice).where(eq(notice.id,id));
      return asDto(current);
    }
    const {task,claimed,members}=data;
    const initial=claimed.kind==='initial';
    const byKey=new Map(members.map(r=>[r.key,r]));
    const body=(initial?'':'**作业催报**：请填写后回到作业中心确认。\n')+buildNotifyBody({
      title:task.title,period:task.period,priority:task.priorityManual?(isAssignmentPriority(task.priority)?task.priority:'medium'):recommendedPriority(task.dueAt),dueAt:task.dueAt,
    });
    const pending=claimed.results.filter(item=>item.status==='queued');
    const resolved=await this.plugin.resolvePeople(pending.flatMap(item=>{
      const r=byKey.get(item.key);
      return r?[{personKey:r.key,name:r.name,email:null,miaodaUserId:r.userId,openId:null}]:[];
    }));
    // 每组调用前重查本人确认。先落下发送中标记，进程中断后不会自动重发未知结果。
    for(let offset=0;offset<pending.length;offset+=5){
      const slice=pending.slice(offset,offset+5);
      const current=await this.db.select({key:assignmentRecipient.recipientKey}).from(assignmentRecipient)
        .leftJoin(assignmentSubmission,eq(assignmentSubmission.recipientId,assignmentRecipient.id))
        .where(and(eq(assignmentRecipient.assignmentId,task.id),inArray(assignmentRecipient.recipientKey,slice.map(r=>r.key)),
          initial?undefined:isNull(assignmentSubmission.id)));
      const eligible=new Set(current.map(r=>r.key));
      for(const item of slice) {
        item.at=new Date().toISOString();
        const resolution=resolved.get(item.key);
        if(!eligible.has(item.key) || (claimed.kind==='scheduled' && task.dueAt && task.dueAt.getTime()<=Date.now())) {
          item.status='skipped'; item.error='已确认、已移出名单或定时计划已过截止时间';
        } else if(!claimed.detailUrl) {
          item.status='failed';item.error='作业详情链接缺失，请编辑作业后重新设置提醒';
        } else if(!resolution?.userId || byKey.get(item.key)?.userId!==resolution.userId) {
          item.status='failed'; item.error=resolution?.error||'请核对成员账号';
        } else {
          item.status='sending'; item.attempts+=1;
        }
      }
      await this.persist(claimed);
      await Promise.all(slice.filter(item=>item.status==='sending').map(async item=>{
        const result=await this.plugin.sendCard(resolved.get(item.key)!.userId!,body,claimed.detailUrl);
        item.status=result.ok?'sent':result.unknown?'unknown':'failed';
        item.error=result.error??undefined;
      }));
      await this.persist(claimed);
    }
    return this.finish(claimed);
  }

  private async persist(job:Job) {
    const [row]=await this.db.update(notice).set({results:job.results,updatedAt:new Date()})
      .where(and(eq(notice.id,job.id),eq(notice.state,'running'))).returning({id:notice.id});
    if(!row) throw new ConflictException('发送批次已关闭');
  }

  private async finish(job:Job,stale=false) {
    return this.db.transaction(async tx=>{
      const now=new Date();
      const [saved]=await tx.update(notice).set({results:job.results,state:'done',updatedAt:now})
        .where(and(eq(notice.id,job.id),eq(notice.state,'running'),stale?eq(notice.updatedAt,job.updatedAt):undefined)).returning();
      if(!saved) return asDto(job);
      if(job.kind==='initial') {
        const success=job.results.filter(r=>r.status==='sent').length;
        const failed=job.results.filter(r=>r.status==='failed').length;
        const uncertain=job.results.filter(r=>r.status==='unknown').length;
        await tx.update(assignment).set({
          notifyStatus:success===job.results.length?'sent':success?'partial':'failed',
          notifyResults:job.results.map(r=>({personKey:r.key,name:r.name,status:r.status==='sent'||r.status==='failed'?r.status:'skipped',error:r.error??null})),
          notifyChannel:'app_bot',notifySuccessCount:success,notifyFailedCount:failed,notifySentAt:now,
          notifyMessage:`首次通知成功 ${success} 人，失败 ${failed} 人`+(uncertain?`，结果未知 ${uncertain} 人`:''),
        }).where(eq(assignment.id,job.assignmentId));
      }
      return asDto(saved);
    });
  }

  async tick() {
    const stalled=await this.db.select().from(notice).where(and(eq(notice.state,'running'),lt(notice.updatedAt,new Date(Date.now()-MAX_IDLE))));
    for(const job of stalled){
      for(const item of job.results) {
        if(item.status==='sending'){item.status='unknown';item.error='发送中断，请人工核实送达情况';}
        if(item.status==='queued'){item.status='failed';item.error='发送中断，尚未调用通道';}
      }
      await this.finish(job,true);
    }
    const jobs=await this.db.select({id:notice.id}).from(notice).where(and(eq(notice.state,'waiting'),lte(notice.runAt,new Date()))).orderBy(asc(notice.runAt)).limit(50);
    for(const job of jobs) {
      try {await this.run(job.id);} catch(error) {this.logger.error(`提醒批次 ${job.id} 未完成`,error);}
    }
    return {due:jobs.length};
  }
}
