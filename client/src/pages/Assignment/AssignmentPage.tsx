import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import dayjs from 'dayjs';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { readErrorMessage } from '@client/src/api/http';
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

interface PendingPublish {
  values: AssignmentFormValues;
  personKeys: string[];
}

const AssignmentPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const draftId = searchParams.get('draft');

  const rosterQuery = useRoster();
  const draftQuery = useAssignmentDetail(draftId);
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
  const [extraRecipients, setExtraRecipients] = useState<
    AssignmentExtraRecipientDto[]
  >([]);
  const extraRecipientIds = useMemo(
    () =>
      extraRecipients.map(
        (item: AssignmentExtraRecipientDto) => item.userId,
      ),
    [extraRecipients],
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [peopleError, setPeopleError] = useState<string | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, setPending] = useState<PendingPublish | null>(null);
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
  const pendingPeople = useMemo(
    () => (pending ? roster.getPeopleByIds(pending.personKeys) : []),
    [roster, pending],
  );
  const pendingGroups = useMemo(
    () =>
      pending
        ? roster.getPanelGroups(activeL3Ids, new Set(pending.personKeys))
        : [],
    [roster, pending, activeL3Ids],
  );
  const copyText = useMemo(() => {
    const seen = new Set<string>();
    const names: string[] = [];
    panelGroups.forEach((group) => {
      roster.getGroupMembers(group.id).forEach((person: Person) => {
        if (!selectedIdSet.has(person.id) || seen.has(person.id)) return;
        seen.add(person.id);
        names.push(person.name);
      });
    });
    return names.join('\n');
  }, [roster, panelGroups, selectedIdSet]);

  const missingEmailCount = useMemo(
    () => selectedPeople.filter((person: Person) => !person.email).length,
    [selectedPeople],
  );
  const rosterMissingCount = useMemo(
    () => roster.people.filter((person: Person) => !person.email).length,
    [roster],
  );
  const pendingMissingCount = useMemo(
    () => pendingPeople.filter((person: Person) => !person.email).length,
    [pendingPeople],
  );

  const notifyResultText = (record: AssignmentRecordDto): string => {
    const { notify } = record;
    if (notify.status === 'sent') {
      return `已发送 ${notify.successCount} 人`;
    }
    if (notify.status === 'partial') {
      return `成功 ${notify.successCount} 人，失败 ${notify.failedCount} 人`;
    }
    if (notify.status === 'channel_unavailable') {
      return '发送通道未开通，仅保存名单';
    }
    if (notify.status === 'no_recipient') {
      return '没有可发送的飞书账号，仅保存名单';
    }
    return `${notify.failedCount} 人发送失败`;
  };

  useEffect(() => {
    const record: AssignmentRecordDto | undefined = draftQuery.data;
    if (!record || record.status !== 'draft') return;
    if (loadedDraftRef.current === record.id) return;
    loadedDraftRef.current = record.id;
    setEditingId(record.id);
    setActiveL3Ids(record.l3Ids);
    setSelectedPersonIds(record.personKeys);
    setExtraRecipients(record.extraRecipients);
    form.reset({
      title: record.title === '未命名作业' ? '' : record.title,
      period: record.period,
      dueDate: record.dueAt ? new Date(record.dueAt) : null,
      dueTime: record.dueAt
        ? dayjs(record.dueAt).format('HH:mm')
        : DEFAULT_FORM_VALUES.dueTime,
      category: record.category,
      priority: record.priority,
      formLink: record.formLink,
    });
    toast.info('已载入草稿', { description: '继续编辑后可以再次保存或发布。' });
  }, [draftQuery.data, form]);

  const toggleL3 = (l3Id: string) => {
    const active = activeL3Ids.includes(l3Id);
    setActiveL3Ids(
      active
        ? activeL3Ids.filter((id: string) => id !== l3Id)
        : [...activeL3Ids, l3Id],
    );
    if (active) {
      const removing = new Set(roster.getL3MemberIds(l3Id));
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
    setSelectedPersonIds((prev) =>
      allSelected
        ? prev.filter((id: string) => !members.includes(id))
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
    void form.handleSubmit((values) => {
      setPending({ values, personKeys: [...selectedPersonIds] });
      setConfirmOpen(true);
    })();
  };

  const handleConfirmPublish = () => {
    if (!pending) return;
    const payload = toSaveAssignmentRequest({
      values: pending.values,
      l3Ids: activeL3Ids,
      personKeys: pending.personKeys,
      extraRecipientUserIds: extraRecipientIds,
      status: 'published',
    });
    saveMutation.mutate(
      { id: editingId, payload },
      {
        onSuccess: (record: AssignmentRecordDto) => {
          loadedDraftRef.current = record.id;
          setExtraRecipients(record.extraRecipients);
          setConfirmOpen(false);
          setPending(null);
          const description = `${record.title} · ${notifyResultText(record)}`;
          if (record.notify.status === 'sent') {
            toast.success('已发布', { description });
          } else {
            toast.warning('已发布', { description });
          }
          navigate('/');
        },
        onError: (error: Error) => {
          setConfirmOpen(false);
          toast.error('发布失败', {
            description: readErrorMessage(error, '请稍后重试'),
          });
        },
      },
    );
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
    if (selectedPersonIds.length === 0) {
      toast.warning('请先勾选要校验的成员', {
        description: '校验只针对本次填报名单里已勾选的小二。',
      });
      return;
    }
    verifyMutation.mutate(
      { personKeys: [...selectedPersonIds] },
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

  if (rosterQuery.isLoading || (Boolean(draftId) && draftQuery.isLoading)) {
    return <AssignmentSkeleton />;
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
            <h1 className="workbench-title truncate">发布作业</h1>
            <p className="mt-1 text-[12px] break-words text-muted-foreground">
              填好作业信息与填报链接，勾选赛道与通讯录成员组成填报名单，确认后发布并通知。
            </p>
          </div>
          {editingId ? (
            <span className="shrink-0 rounded-sm border border-border bg-card px-2 py-0.5 text-[11px] text-muted-foreground">
              正在编辑草稿
            </span>
          ) : null}
        </header>

        {rosterMissingCount > 0 ? (
          <div className="mb-4 flex flex-wrap items-center gap-2 rounded-md border border-status-mid/40 bg-status-mid/5 px-4 py-2.5">
            <p className="text-[12px] break-words text-status-mid">
              名册里有 {rosterMissingCount} 人缺少企业邮箱，发布后这些人会发送失败。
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
            <BasicInfoCard form={form} />
            <TrackPicker
              roster={roster}
              activeL3Ids={activeL3Ids}
              selectedIds={selectedIdSet}
              onToggleL3={toggleL3}
              onToggleGroup={toggleGroup}
            />
            <ExtraRecipientPicker
              recipients={extraRecipients}
              onChange={handleExtraRecipientsChange}
              onRemove={removeExtraRecipient}
              disabled={saveMutation.isPending}
            />
          </div>
          <RosterPanel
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
            saving={saveMutation.isPending}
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
      <PublishConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        values={pending?.values ?? null}
        people={pendingPeople}
        extraRecipientIds={extraRecipientIds}
        groups={pendingGroups}
        channel={channel}
        missingEmailCount={pendingMissingCount}
        saving={saveMutation.isPending}
        onConfirm={handleConfirmPublish}
      />
    </Form>
  );
};

export default AssignmentPage;
