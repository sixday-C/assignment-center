import {Button} from '@client/src/components/ui/button';
import {Dialog,DialogContent,DialogDescription,DialogFooter,DialogHeader,DialogTitle} from '@client/src/components/ui/dialog';
import {ASSIGNMENT_PRIORITY_CODES,ASSIGNMENT_CATEGORY_LABELS,type AssignmentPersonDto,type AssignmentExtraRecipientDto,type SaveAssignmentRequest} from '@shared/api.interface';
import {beijingInput} from '@shared/reminders';

export interface Preview {
 people:AssignmentPersonDto[];
 extraRecipients:AssignmentExtraRecipientDto[];
 keys:string[];identities:string[];
 payload:SaveAssignmentRequest;
 times:Date[];
}
export default function PublishConfirmDialog({pending,editing,saving,close,submit}:{pending:Preview|null;editing:boolean;saving:boolean;close:()=>void;submit:()=>void}){
 if(!pending)return null;
 const {payload:p,people,extraRecipients,times}=pending;
 return <Dialog open onOpenChange={v=>{if(!v&&!saving)close()}}>
  <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[560px]">
   <DialogHeader><DialogTitle>{editing?'核对修改':'确认发布'}</DialogTitle>
    <DialogDescription>{p.title} · 第 {p.period} 期 · {ASSIGNMENT_CATEGORY_LABELS[p.category??'other']} · {ASSIGNMENT_PRIORITY_CODES[p.priority]}</DialogDescription></DialogHeader>
   <div className="space-y-2 text-sm">
    <p>截止时间　{beijingInput(p.dueAt!).replace('T',' ')}（北京）</p>
    <p className="break-all text-xs text-muted-foreground">{p.formLink}</p>
   </div>
   <div className="space-y-2"><strong className="text-sm">最终填报名单 · {pending.keys.length} 人</strong>
    <div className="max-h-[30dvh] divide-y overflow-y-auto rounded-lg border px-3 text-[13px]">
     {people.map(person=><p key={person.personKey} className="flex justify-between gap-2 py-2"><b>{person.name}</b><span className="text-right text-muted-foreground">{person.groupNames.join('、')} · {person.personKey}</span></p>)}
     {extraRecipients.map(person=><p key={person.userId} className="flex justify-between gap-2 py-2"><b>{person.name}</b><span className="text-muted-foreground">通讯录 · {person.userId}</span></p>)}
    </div>
   </div>
   <div className="space-y-1 rounded-lg bg-accent p-3 text-[13px] text-accent-foreground">
    <p>{p.notifyOnPublish?`立即通知 ${pending.keys.length} 人`:editing?'保存修改不会重发首次通知':'不发送首次通知'}</p>
    {times.length?times.map(t=><p key={t.toISOString()}>定时催报　{beijingInput(t).replace('T',' ')}</p>):<p>未开启定时催报</p>}
   </div>
   <DialogFooter><Button type="button" variant="outline" disabled={saving} onClick={close}>返回调整</Button>
    <Button type="button" disabled={saving} onClick={submit}>{saving?'处理中…':editing?'确认修改':p.notifyOnPublish?'发布并通知':'确认发布'}</Button></DialogFooter>
  </DialogContent>
 </Dialog>
}
