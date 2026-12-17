import {recommendedPriority} from '@shared/priority';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import {beijingInput,planTimes,type PlanRule} from '@shared/reminders';
import PlanEditor from './components/PlanEditor';
import {useNotices} from './lib/notices';
import type {Preview} from './components/PublishConfirmDialog';
import {useMe} from './lib/queries';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { readErrorMessage,requestApi } from '@client/src/api/http';
import { Button } from '@client/src/components/ui/button';
import { Form } from '@client/src/components/ui/form';
import type {
  AssignmentExtraRecipientDto,
  AssignmentRecordDto,
  SelfTestNotifyRequest,
  VerifyRosterResponse,
} from '@shared/api.interface';

import AssignmentSkeleton from './components/AssignmentSkeleton';
import BasicInfoCard from './components/BasicInfoCard';
import ExtraRecipientPicker from './components/ExtraRecipientPicker';
import PasteNamesDialog from './components/PasteNamesDialog';
import PublishConfirmDialog from './components/PublishConfirmDialog';
import RosterPanel from './components/RosterPanel';
import TrackPicker from './components/TrackPicker';
import {
  DEFAULT_FORM_VALUES,
  assignmentSchema,
  composeDueAt,
  toSaveAssignmentRequest,
} from './lib/assignment';
import type { AssignmentFormValues } from './lib/assignment';
import {
  useAssignmentDetail,
  useNotifyChannel,
  useRoster,
  useSaveAssignment,
  useSelfTestNotify,
  useVerifyRoster,
} from './lib/queries';
import { buildRosterIndex } from './lib/rosterIndex';
import type { Person } from './types';

const AssignmentPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const copying=Boolean(searchParams.get('copy'));
  const draftId = searchParams.get('draft')??searchParams.get('edit')??searchParams.get('copy');
  const [priorityManual,setPriorityManual]=useState(false);
  const history=useNotices(draftId);
  const me=useMe();
  const [rules,setRules]=useState<PlanRule[]>([]);
  const [notify,setNotify]=useState(false);
  const [checking,setChecking]=useState(false);

  const rosterQuery = useRoster();
  const draftQuery = useAssignmentDetail(draftId);
  const editing=!copying && draftQuery.data?.status==='published';
  const locked=editing && Boolean(draftQuery.data?.completion.submittedCount);
  const saveMutation = useSaveAssignment();
  const selfTestMutation = useSelfTestNotify();
  const verifyMutation = useVerifyRoster();
  const [verifyResult, setVerifyResult] = useState<VerifyRosterResponse | null>(
    null,
  );
  const channelQuery = useNotifyChannel();
  const channel = channelQuery.data ?? null;

  const roster = useMemo(
    () => buildRosterIndex(rosterQuery.data ?? []),
    [rosterQuery.data],
  );

  const [activeL3Ids, setActiveL3Ids] = useState<string[]>([]);
  const [selectedPersonIds, setSelectedPersonIds] = useState<string[]>([]);
  const [pickedExtras, setExtraRecipients] = useState<
    AssignmentExtraRecipientDto[]
  >([]);
  const inRoster=new Set((rosterQuery.data??[]).filter(r=>selectedPersonIds.includes(r.personKey)).map(r=>r.accountId));
  const directory=useQuery({
    queryKey:['directory',pickedExtras.map(r=>r.userId)],enabled:pickedExtras.some(r=>!r.name),
    queryFn:async()=> (await requestApi<Pick<Preview,'extraRecipients'>>({method:'POST',url:'/api/assignments/preview',data:toSaveAssignmentRequest({values:DEFAULT_FORM_VALUES,l3Ids:[],personKeys:[],extraRecipientUserIds:pickedExtras.map(r=>r.userId),status:'draft'})})).extraRecipients,
    staleTime:60000,retry:false,
  });
  const extraRecipients=(directory.data??pickedExtras).filter(r=>!inRoster.has(r.userId));
  const extraRecipientIds=extraRecipients.map(e=>e.userId);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [peopleError, setPeopleError] = useState<string | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, setPending] = useState<Preview | null>(null);
  const loadedDraftRef = useRef<string | null>(null);

  const form = useForm<AssignmentFormValues>({
    resolver: zodResolver(assignmentSchema),
    defaultValues: DEFAULT_FORM_VALUES,
    mode: 'onSubmit',
  });

  const selectedIdSet = useMemo(
    () => new Set(selectedPersonIds),
    [selectedPersonIds],
  );
  const selectedPeople = useMemo(
    () => roster.getPeopleByIds(selectedPersonIds),
    [roster, selectedPersonIds],
  );
  const panelGroups = useMemo(
    () => roster.getPanelGroups(activeL3Ids, selectedIdSet),
    [roster, activeL3Ids, selectedIdSet],
  );
  const trackCounts = useMemo(
    () => roster.getTrackCounts(selectedPeople, activeL3Ids),
    [roster, selectedPeople, activeL3Ids],
  );
  const copyText = [...selectedPeople.map(p=>p.name),...extraRecipients.map(e=>e.name||e.userId)].join('\n');
  useEffect(()=>{setVerifyResult(null)},[selectedPersonIds,pickedExtras]);
  const missingEmailCount = useMemo(
    () => selectedPeople.filter((person: Person) => !person.email).length,
    [selectedPeople],
  );
  const rosterMissingCount = useMemo(
    () => roster.people.filter((person: Person) => !person.email).length,
    [roster],
  );
  useEffect(() => {
    const record: AssignmentRecordDto | undefined = draftQuery.data;
    if (!record || !history.data) return;
    if (loadedDraftRef.current === record.id) return;
    loadedDraftRef.current = record.id;
    setPriorityManual(copying?false:record.priorityManual);
    setRules(copying?[]:history.data.flatMap(j=>j.rule&&(j.state==='waiting'||j.state==='draft')?[j.rule]:[]));
    if(!copying)setEditingId(record.id);
    setActiveL3Ids(record.l3Ids);
    setSelectedPersonIds(record.personKeys);
    setExtraRecipients(record.extraRecipients);
    form.reset({
      title: record.title === '未命名作业' ? '' : record.title,
      period: copying?'':record.period,
      dueDate: !copying && record.dueAt ? new Date(beijingInput(record.dueAt)) : null,
      dueTime: !copying && record.dueAt
        ? beijingInput(record.dueAt).slice(-5)
        : DEFAULT_FORM_VALUES.dueTime,
      category: record.category,
      priority: record.priority,
      formLink: copying?'':record.formLink,
    });

  }, [draftQuery.data, form,history.data]);

  const toggleL3 = (l3Id: string) => {
    const active = activeL3Ids.includes(l3Id);
    setActiveL3Ids(
      active
        ? activeL3Ids.filter((id: string) => id !== l3Id)
        : [...activeL3Ids, l3Id],
    );
    if (active) {
      const keeping=new Set(activeL3Ids.filter(id=>id!==l3Id).flatMap(roster.getL3MemberIds));
      const removing = new Set(roster.getL3MemberIds(l3Id).filter(id=>!keeping.has(id)));
      setSelectedPersonIds((prev) =>
        prev.filter((id: string) => !removing.has(id)),
      );
    }
    setPeopleError(null);
  };

  const toggleGroup = (groupId: string) => {
    const members = roster.getGroupMemberIds(groupId);
    const allSelected =
      members.length > 0 && members.every((id: string) => selectedIdSet.has(id));
    const retained=new Set(panelGroups.filter(g=>g.id!==groupId&&roster.getGroupSelection(g.id,selectedIdSet).state==='all').flatMap(g=>roster.getGroupMemberIds(g.id)));
    setSelectedPersonIds((prev) =>
      allSelected
        ? prev.filter((id: string) => !members.includes(id)||retained.has(id))
        : Array.from(new Set([...prev, ...members])),
    );
    setPeopleError(null);
  };

  const togglePerson = (personId: string) => {
    setSelectedPersonIds((prev) =>
      prev.includes(personId)
        ? prev.filter((id: string) => id !== personId)
        : [...prev, personId],
    );
    setPeopleError(null);
  };

  const addPeople = (personIds: string[]) => {
    setSelectedPersonIds((prev) =>
      Array.from(new Set([...prev, ...personIds])),
    );
    const l3Ids = personIds.flatMap((personId: string) => {
      const person = roster.getPeopleByIds([personId])[0];
      if (!person) return [];
      return roster
        .getPersonGroups(person)
        .map((group) => group.l3Id);
    });
    setActiveL3Ids((prev) => Array.from(new Set([...prev, ...l3Ids])));
    setPeopleError(null);
  };

  const removeExtraRecipient = (userId: string) => {
    setExtraRecipients((prev) =>
      prev.filter((item: AssignmentExtraRecipientDto) => item.userId !== userId),
    );
    setPeopleError(null);
  };

  const handleExtraRecipientsChange = (userIds: string[]) => {
    setExtraRecipients((prev) => {
      const names = new Map<string, string>(
        prev.map((item: AssignmentExtraRecipientDto) => [item.userId, item.name]),
      );
      return userIds.map((userId: string) => ({
        userId,
        name: names.get(userId) ?? '',
      }));
    });
    setPeopleError(null);
  };

  const handleSaveDraft = () => {
    const payload = toSaveAssignmentRequest({
      values: form.getValues(),
      l3Ids: activeL3Ids,
      personKeys: selectedPersonIds,
      extraRecipientUserIds: extraRecipientIds,
      status: 'draft',
    });
    payload.reminders=rules;
    payload.priorityManual=priorityManual;
    saveMutation.mutate(
      { id: editingId, payload },
      {
        onSuccess: (record: AssignmentRecordDto) => {
          loadedDraftRef.current = record.id;
          setEditingId(record.id);
          setExtraRecipients(record.extraRecipients);
          toast.success('草稿已保存', {
            description: '已存入作业记录，可在作业记录里继续编辑。',
          });
        },
        onError: (error: Error) => {
          toast.error('草稿保存失败', {
            description: readErrorMessage(error, '请稍后重试'),
          });
        },
      },
    );
  };

  const handlePublish = () => {
    if (selectedPersonIds.length + extraRecipientIds.length === 0) {
      setPeopleError('请先选择至少 1 位填报名单成员');
      return;
    }
    setPeopleError(null);
    void form.handleSubmit(async values=>{
      if(checking||saveMutation.isPending)return;
      setChecking(true);
      try{
        const payload={...toSaveAssignmentRequest({values,l3Ids:activeL3Ids,personKeys:selectedPersonIds,extraRecipientUserIds:extraRecipientIds,status:'published'}),priority:priorityManual?values.priority:recommendedPriority(composeDueAt(values.dueDate,values.dueTime)),priorityManual,notifyOnPublish:!editing&&notify,reminders:rules};
        const times=planTimes(rules,new Date(payload.dueAt!),Date.now());
        const data=await requestApi<Omit<Preview,'times'|'payload'>>({url:'/api/assignments/preview',method:'POST',data:payload});
        setPending({...data,payload:{...payload,expectedKeys:data.keys,expectedIdentities:data.identities},times});
        setConfirmOpen(true);
      } catch(error) {toast.error(readErrorMessage(error,(error as Error).message||'请核对名单和提醒时间'))}
      finally {setChecking(false)}
    })();
  };
  const handleConfirmPublish=()=>{
    if(!pending||saveMutation.isPending)return;
    saveMutation.mutate({id:editingId,payload:pending.payload},{
      onSuccess:record=>{
        const message=editing?'已保存修改':'作业已发布';
        if(!editing && pending.payload.notifyOnPublish && record.notify.status!=='sent') toast.warning(message,{description:record.notify.message||'请到作业记录核对发送结果'});
        else toast.success(message,{description:editing?'不会重发首次通知':record.notify.message??record.title});
        navigate(editing?'/records':'/');
      },
      onError:error=>{setConfirmOpen(false);toast.error(readErrorMessage(error,'请稍后重试'))}
    })
  };

  const handleSelfTest = () => {
    const values = form.getValues();
    const payload: SelfTestNotifyRequest = {
      title: values.title?.trim() || undefined,
      period: values.period?.trim() || undefined,
      dueAt: composeDueAt(values.dueDate, values.dueTime) ?? undefined,
      priority: values.priority,
      formLink: values.formLink?.trim() || undefined,
    };
    selfTestMutation.mutate(payload, {
      onSuccess: (result) => {
        if (result.success) {
          toast.success('测试消息已发送给你本人', {
            description: `收件人：${result.recipientName || result.recipientId}`,
          });
          return;
        }
        toast.error('测试消息发送失败', {
          description: result.error ?? '插件返回失败，请稍后重试',
        });
      },
      onError: (error: Error) => {
        toast.error('测试消息发送失败', {
          description: readErrorMessage(error, '请稍后重试'),
        });
      },
    });
  };

  const handleVerify = () => {
    if (selectedPersonIds.length === 0 && !extraRecipients.length) {
      toast.warning('请先勾选要校验的成员', {
        description: '校验只查询已选成员。',
      });
      return;
    }
    verifyMutation.mutate(
      { personKeys: [...selectedPersonIds],extraRecipientUserIds:extraRecipientIds },
      {
        onSuccess: (result: VerifyRosterResponse) => {
          setVerifyResult(result);
          if (result.unmatchedCount === 0) {
            toast.success(`校验通过：${result.matched} 人全部精确匹配`);
            return;
          }
          toast.warning(
            `匹配 ${result.matched}/${result.total} 人，${result.unmatchedCount} 人未匹配`,
          );
        },
        onError: (error: Error) => {
          toast.error('名单校验失败', {
            description: readErrorMessage(error, '请稍后重试'),
          });
        },
      },
    );
  };

  if (rosterQuery.isLoading || (draftId && (draftQuery.isLoading||history.isLoading||me.isLoading))) {
    return <AssignmentSkeleton />;
  }

  if(draftId && (history.isError||!draftQuery.data||draftQuery.data.createdByUserId!==me.data?.userId)){
    return <div className="workbench-panel p-5">无法载入作业，或你不是发布人。<Button type="button" variant="ghost" onClick={()=>navigate('/records')}>返回作业记录</Button></div>
  }
  if (rosterQuery.isError) {
    return (
      <div className="workbench-panel rise px-6 py-12 text-center">
        <p className="font-display text-[15px]">名册读取失败</p>
        <p className="mx-auto mt-1 max-w-[360px] text-[13px] break-words text-muted-foreground">
          {readErrorMessage(rosterQuery.error, '请检查网络后重试。')}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-4"
          onClick={() => void rosterQuery.refetch()}
        >
          重新加载
        </Button>
      </div>
    );
  }

  return (
    <Form {...form}>
      <div className="pb-6">
        <header className="workbench-heading mb-5 flex flex-wrap items-end justify-between gap-3 p-5 sm:p-6">
          <div className="min-w-0">
            <h1 className="workbench-title truncate">{editing?'编辑作业':'发布作业'}</h1>
            <p className="mt-1 text-[12px] break-words text-muted-foreground">
              {editing?'保存后不会重发首次通知。':'选择成员，再核对最终名单和通知时间。'}
            </p>
          </div>
          {editingId ? (
            <span className="shrink-0 rounded-sm border border-border bg-card px-2 py-0.5 text-[11px] text-muted-foreground">
              {editing?'已发布':'正在编辑草稿'}
            </span>
          ) : null}
        </header>

        {rosterMissingCount > 0 ? (
          <div className="mb-4 flex flex-wrap items-center gap-2 rounded-md border border-status-mid/40 bg-status-mid/5 px-4 py-2.5">
            <p className="text-[12px] break-words text-status-mid">
              名册里有 {rosterMissingCount} 人缺少企业邮箱，请在校验名单时核对账号。
            </p>
          </div>
        ) : null}

        {draftQuery.isError ? (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/40 bg-destructive/5 px-4 py-2.5">
            <p className="text-[12px] break-words text-destructive">
              草稿读取失败：
              {readErrorMessage(draftQuery.error, '请返回作业记录重试。')}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7"
              onClick={() => void draftQuery.refetch()}
            >
              重新读取
            </Button>
          </div>
        ) : null}

        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            handlePublish();
          }}
          className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_380px]"
        >
          <div className="min-w-0 space-y-4">
            <BasicInfoCard form={form} priorityManual={priorityManual} setPriorityManual={setPriorityManual} />
            {locked?<p className="workbench-panel p-4 text-sm">已有成员确认，填报名单已锁定。</p>:<>
            <TrackPicker
              roster={roster}
              activeL3Ids={activeL3Ids}
              selectedIds={selectedIdSet}
              onToggleL3={toggleL3}
              onToggleGroup={toggleGroup}
            />
            <ExtraRecipientPicker
              recipients={pickedExtras}
              onChange={handleExtraRecipientsChange}
              onRemove={removeExtraRecipient}
              disabled={saveMutation.isPending}
            />
            </>}
            {pickedExtras.length>extraRecipients.length&&<p className="text-xs text-muted-foreground">通讯录与赛道重合 {pickedExtras.length-extraRecipients.length} 人，已自动合并。</p>}
            <PlanEditor rules={rules} change={setRules} notify={notify} onNotify={setNotify} editing={editing}/>
          </div>
          <RosterPanel editing={editing} locked={locked}
            roster={roster}
            peopleCount={selectedPersonIds.length + extraRecipientIds.length}
            rosterCount={selectedPersonIds.length}
            extraRecipients={extraRecipients}
            groups={panelGroups}
            selectedIds={selectedIdSet}
            trackCounts={trackCounts}
            copyText={copyText}
            peopleError={peopleError}
            channel={channel}
            missingEmailCount={missingEmailCount}
            saving={saveMutation.isPending||checking}
            selfTesting={selfTestMutation.isPending}
            verifying={verifyMutation.isPending}
            verifyResult={verifyResult}
            onTogglePerson={togglePerson}
            onToggleGroup={toggleGroup}
            onRemoveExtra={removeExtraRecipient}
            onOpenPaste={() => setPasteOpen(true)}
            onSaveDraft={handleSaveDraft}
            onPublish={handlePublish}
            onSelfTest={handleSelfTest}
            onVerify={handleVerify}
          />
        </form>
      </div>

      <PasteNamesDialog
        roster={roster}
        open={pasteOpen}
        onOpenChange={setPasteOpen}
        selectedIds={selectedPersonIds}
        onAddPeople={addPeople}
      />
      <PublishConfirmDialog pending={confirmOpen?pending:null} editing={editing} saving={saveMutation.isPending} close={()=>setConfirmOpen(false)} submit={handleConfirmPublish}/>
    </Form>
  );
};

export default AssignmentPage;
