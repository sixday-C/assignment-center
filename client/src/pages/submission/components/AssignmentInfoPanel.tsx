import {UniversalLink} from '@lark-apaas/client-toolkit/components/UniversalLink';
import AssignmentCompletion from '@client/src/components/AssignmentCompletion';
import type { AssignmentRecordDto,SubmissionDto } from '@shared/api.interface';
import {formatSubmissionTime,isDueOverdue} from '../lib/submission';

interface Props {
  assignment:AssignmentRecordDto;
  mySubmission:SubmissionDto|null;
  recipientName:string|null;
  canSubmit:boolean;
}
export default function AssignmentInfoPanel({assignment,mySubmission,recipientName,canSubmit}:Props){
 return <section className="workbench-panel space-y-4 p-4 sm:p-5">
   <h2 className="workbench-card-title">填报进度</h2>
   <AssignmentCompletion completion={assignment.completion}/>
   <div className="space-y-2 border-t pt-3 text-[13px]">
   {canSubmit?<><p>填报人　{recipientName}</p>
      {mySubmission?<p>首次确认　{formatSubmissionTime(mySubmission.submittedAt)}</p>:isDueOverdue(assignment.dueAt)?<p className="text-status-mid">已过截止时间，仍可确认，系统将标记逾期。</p>:null}
     </>:assignment.formLink?<UniversalLink to={assignment.formLink} target="_blank" rel="noopener noreferrer" className="text-primary">查看外部填报链接</UniversalLink>:<p>尚未提供外部链接</p>}
   </div>
 </section>
}
