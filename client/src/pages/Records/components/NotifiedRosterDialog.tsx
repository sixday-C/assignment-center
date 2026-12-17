import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Bell, Pencil } from 'lucide-react';
import { readErrorMessage, requestApi } from '@client/src/api/http';
import { fetchRecipientStatuses } from '@client/src/api/submissions';
import { Button } from '@client/src/components/ui/button';
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogContent } from '@client/src/components/ui/dialog';
import { Input } from '@client/src/components/ui/input';
import AssignmentCompletion from '@client/src/components/AssignmentCompletion';
import { useNotices } from '../../Assignment/lib/notices';
import { useAssignmentDetail, useMe } from '../../Assignment/lib/queries';
import { formatRecordTime } from '../../Assignment/lib/format';
import type {AssignmentRecordDto} from '@shared/api.interface';
import type {NotificationJob} from '@shared/reminders';

const kinds={initial:'首次通知',manual:'手动催报',scheduled:'定时催报'};
const states={draft:'草稿',waiting:'待执行',running:'发送中',done:'已执行',cancelled:'已取消'};
const statuses={failed:'失败',sent:'成功',skipped:'已跳过',sending:'发送中',unknown:'结果未知',queued:'待处理'};
interface Props {
  open:boolean;
  onOpenChange:(open:boolean)=>void;
  record:AssignmentRecordDto|null;
}
async function fetchAll(id:string) {
 const pageSize=50;
 const first=await fetchRecipientStatuses(id,{page:1,pageSize});
 const rest=await Promise.all(Array.from({length:Math.ceil(first.total/pageSize)-1},(_,i)=>fetchRecipientStatuses(id,{page:i+2,pageSize})));
 return [...first.items,...rest.flatMap(page=>page.items)];
}
function Progress({item}:{item:AssignmentRecordDto}){
 const id=item.id,cache=useQueryClient();
 const record=useAssignmentDetail(id).data??item;
 const owner=useMe().data?.userId===record.createdByUserId;
 const history=useNotices(id,true);
 const people=useQuery({queryKey:['recipient-statuses',id,'all'],queryFn:()=>fetchAll(id),refetchInterval:15000});
 const [historyView,setHistory]=useState(false);
 const [excluded,setExcluded]=useState<string[]>([]);
 const [search,setSearch]=useState('');
 const [busy,setBusy]=useState(false);
 const [selection,setSelection]=useState<{keys:string[],requestId:string}|null>(null);
 const [onlyPending,setOnlyPending]=useState(true);
 const lastSent=new Map<string,string>();
 for(const job of [...(history.data??[])].reverse()) if(job.kind!=='initial') for(const result of job.results) if(result.status==='sent'&&result.at) lastSent.set(result.key,result.at);
 const pending=(people.data??[]).filter(r=>!r.submittedAt);
 const chosen=record.ended?[]:pending.filter(r=>!excluded.includes(r.recipientKey));
 const visible=(onlyPending?pending:people.data??[]).filter(r=>[r.name,...r.groupNames,r.department,r.recipientKey].join(' ').includes(search.trim()));
 const jobs=history.data??[];
 const run=async (jobId?:string)=>{
   if(busy||(!jobId&&!selection))return;
   setBusy(true);
   try{
    const legacy=jobId==='legacy';
    const url=`/api/assignments/${id}/`+(legacy?'notify':jobId?`notices/${jobId}/retry`:'notices');
    const job=await requestApi<NotificationJob>({method:'POST',url,data:jobId?{}:selection});
    setSelection(null);setHistory(true);
    if(!legacy&&job.results.some(r=>r.status==='failed'||r.status==='unknown')) toast.warning('请核对本次发送结果');
    else toast.success(jobId?'补发请求已处理':'催报请求已处理');
   }catch(error){toast.error(readErrorMessage(error,'请求未完成，请先核对通知记录'))}
   finally{
    await Promise.all(['notices','assignments','recipient-statuses'].map(k=>cache.invalidateQueries({queryKey:[k]})));
    setBusy(false);
   }
 };
 return <>
  <DialogHeader><DialogTitle className="break-words pr-6">{record.title}</DialogTitle>
   <DialogDescription>第 {record.period} 期 · 数据来自成员本人确认</DialogDescription>
  </DialogHeader>
  <AssignmentCompletion completion={record.completion}/>
  {owner&&<div className="flex gap-2"><Button size="sm" variant="outline" disabled={busy} onClick={async()=>{if(!window.confirm(record.ended?'重新开启这份作业？':'结束后停止确认和催报，取消未执行的计划。确定结束？'))return;setBusy(true);try{await requestApi({url:`/api/assignments/${id}/${record.ended?'reopen':'end'}`,method:'POST'});await cache.invalidateQueries();toast.success(record.ended?'已重新开启':'已结束')}catch(e){toast.error(readErrorMessage(e,'操作失败'))}finally{setBusy(false)}}}>{record.ended?'重新开启':'结束作业'}</Button><Button asChild variant="outline" size="sm"><Link to={`/publish?copy=${id}`}>复制作业</Link></Button></div>}
  <div className="flex flex-wrap items-center gap-2 border-b pb-3">
   <Button size="sm" variant={!historyView?'default':'ghost'} onClick={()=>setHistory(false)}>填报名单</Button>
   <Button size="sm" variant={historyView?'default':'ghost'} onClick={()=>{setHistory(true);setSelection(null)}}>通知记录</Button>
   {owner&&<Button size="sm" className="ml-auto" variant="outline" asChild><Link to={`/publish?edit=${id}`}><Pencil/>编辑作业</Link></Button>}
  </div>
  {historyView?<div className="max-h-[54dvh] space-y-3 overflow-y-auto text-[13px]">
   {history.isError?<Button variant="ghost" onClick={()=>void history.refetch()}>读取失败，重试</Button>:history.isLoading?'正在读取…':<>
    {!jobs.some(j=>j.kind==='initial')&&<div className="rounded-lg border bg-card p-3">
      <p>{record.notify.message||'未发送首次通知'}</p>
      {record.notify.recipients.map(r=><p key={r.personKey}>{r.name} · {statuses[r.status]} {r.error}</p>)}
      {owner&&record.notify.failedCount>0&&<Button disabled={busy} size="sm" onClick={()=>void run('legacy')}>仅补发失败成员</Button>}
    </div>}
    {jobs.map(job=><details className="rounded-lg border bg-card p-3" key={job.id}>
      <summary className="cursor-pointer">
       <b>{kinds[job.kind]}</b> · {formatRecordTime(job.runAt)} · {states[job.state]}
       {job.rule?.mode==='before'&&` · 截止前 ${job.rule.hours} 小时`}
       {job.state==='done'&&<p className="mt-1 text-muted-foreground">{job.results.length?`成功 ${job.results.filter(r=>r.status==='sent').length} 人 · 失败 ${job.results.filter(r=>r.status==='failed').length} 人 · 跳过 ${job.results.filter(r=>r.status==='skipped').length} 人 · 未知 ${job.results.filter(r=>r.status==='unknown').length} 人`:'无人需要催报'}</p>}
      </summary>
      {job.results.map(r=><div key={r.key} className="mt-2 flex flex-wrap items-center gap-2 border-t pt-2">
       <b>{r.name}</b><span>{statuses[r.status]}</span><span className="text-xs text-muted-foreground">{r.at?formatRecordTime(r.at):''} · 尝试 {r.attempts} 次</span>
       {r.error&&<p className="w-full break-all text-xs text-status-mid">{r.error}</p>}
      </div>)}
      {job.state==='done'&&owner&&job.results.some(r=>r.status==='failed')&&<Button className="mt-3" size="sm" disabled={busy} onClick={()=>void run(job.id)}>仅补发失败成员</Button>}
    </details>)}
   </>}
  </div>:<>
   <div className="flex flex-wrap items-center gap-3 text-[13px]">
    <Input className="h-8 min-w-32 flex-1" placeholder="搜索姓名或小组" value={search} onChange={e=>setSearch(e.target.value)}/>
    <label className="flex items-center gap-1"><input type="checkbox" checked={onlyPending} onChange={e=>setOnlyPending(e.target.checked)}/>仅待填报</label>
    {owner&&<button className="text-primary" disabled={!!selection} onClick={()=>setExcluded(chosen.length?pending.map(r=>r.recipientKey):[])}>{chosen.length?'全部取消':'全选待填报'}</button>}
   </div>
   <div className="max-h-[38dvh] divide-y overflow-y-auto rounded-lg border bg-card px-3 text-[13px]">
    {people.isError?<Button variant="ghost" onClick={()=>void people.refetch()}>名单加载失败，请重试</Button>:people.isLoading?'正在读取…':!visible.length?<p className="p-4 text-center text-muted-foreground">没有符合条件的成员</p>:visible.map(r=>
     <label key={r.recipientKey} className="flex items-center gap-2 py-3">
      {owner&&<input aria-label={`催报 ${r.name}`} type="checkbox" className="size-4 shrink-0 accent-primary" disabled={record.ended||!!r.submittedAt||!!selection||busy}
       checked={!r.submittedAt&&!excluded.includes(r.recipientKey)} onChange={e=>setExcluded(e.target.checked?excluded.filter(k=>k!==r.recipientKey):[...excluded,r.recipientKey])}/>}
      <span className="min-w-0 flex-1"><b>{r.name}</b><small className="block break-words text-muted-foreground">{r.groupNames.join('、')||'通讯录'}{lastSent.get(r.recipientKey)?` · 上次催报 ${formatRecordTime(lastSent.get(r.recipientKey)!)}`:''}</small></span>
      {!r.identityMapped?<span className="text-status-mid">账号待核对</span>:r.submittedAt?<span className="text-right text-status-published">{r.late?'逾期确认':'已填报'}<small className="block">{formatRecordTime(r.submittedAt)}</small></span>:'待填报'}
     </label>)}
   </div>
   {owner&&(selection?<div className="space-y-2 text-sm"><p className="max-h-24 overflow-auto break-words">将发送飞书提醒给 {pending.filter(p=>selection.keys.includes(p.recipientKey)).map(p=>p.name).join('、')||'0 人'}。已确认者自动跳过。</p>
    <div className="flex justify-end gap-2"><Button size="sm" variant="outline" disabled={busy} onClick={()=>setSelection(null)}>返回调整</Button><Button size="sm" disabled={busy} onClick={()=>void run()}>{busy?'发送中…':'确认发送催报'}</Button></div></div>:
    <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-muted-foreground">仅催未确认者，可取消勾选</span>
     <Button size="sm" disabled={!chosen.length||people.isError} onClick={()=>{const next={keys:chosen.map(r=>r.recipientKey),requestId:crypto.randomUUID()};setSelection(next);void (async()=>{setBusy(true);try{const job=await requestApi<NotificationJob>({method:'POST',url:`/api/assignments/${id}/notices`,data:next});setSelection(null);setHistory(true);if(job.results.some(r=>r.status==='failed'||r.status==='unknown'))toast.warning('请核对发送结果');else toast.success('催报完成')}catch(e){toast.error(readErrorMessage(e,'请核对通知记录'))}finally{await cache.invalidateQueries();setBusy(false)}})()}}><Bell/>催报 {chosen.length} 人</Button></div>)}
  </>}
 </>;
}
export default function NotifiedRosterDialog({record,open,onOpenChange}:Props){
 return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-h-[92dvh] gap-3 overflow-y-auto bg-card p-4 sm:max-w-[650px] sm:p-6">
 {open&&record&&<Progress key={record.id} item={record}/>}
 </DialogContent></Dialog>
}
