-- 切换前暂停旧版定时任务，备份数据库。在同一应用库执行。
-- 迁移保留原始表。执行中的旧批次须先完成或人工核对。
BEGIN;
DO $$
BEGIN
  IF to_regclass('assignment_reminder_batch') IS NULL THEN RETURN; END IF;
  IF EXISTS (SELECT 1 FROM assignment_reminder_batch WHERE status = 'running') THEN
    RAISE EXCEPTION '存在正在发送的旧批次，请等待完成后再迁移';
  END IF;
  ALTER TABLE assignment_reminder_delivery ALTER COLUMN recipient_id DROP NOT NULL;
  ALTER TABLE assignment_reminder_delivery DROP CONSTRAINT IF EXISTS assignment_reminder_delivery_recipient_id_fkey;
  ALTER TABLE assignment_reminder_delivery ADD CONSTRAINT assignment_reminder_delivery_recipient_id_fkey FOREIGN KEY(recipient_id) REFERENCES assignment_recipient(id) ON DELETE SET NULL;
  INSERT INTO assignment_notice(id, assignment_id, kind, state, rule, run_at, updated_at, detail_url, results)
  SELECT b.id, b.assignment_id, b.source,
    CASE WHEN b.status = 'pending' AND b.source = 'scheduled' AND b.scheduled_at > now() THEN 'waiting'
         WHEN b.status = 'cancelled' THEN 'cancelled' ELSE 'done' END,
    CASE WHEN rule.item->>'mode'='before_due' THEN jsonb_build_object('mode','before','hours',(rule.item->>'hoursBeforeDue')::numeric)
         WHEN rule.item->>'mode'='absolute' THEN jsonb_build_object('mode','at','at',rule.item->>'at')
         WHEN b.source='scheduled' AND b.scheduled_at IS NOT NULL THEN jsonb_build_object('mode','at','at',b.scheduled_at) ELSE NULL END,
    COALESCE(b.scheduled_at,b._created_at), b._updated_at, COALESCE(a.submission_url,''),
    COALESCE((SELECT jsonb_agg(jsonb_build_object('key',d.recipient_key,'name',d.name,
      'status',CASE d.status WHEN 'pending' THEN 'failed' WHEN 'running' THEN 'unknown' ELSE d.status END,
      'error',d.error,'attempts',d.attempts,'at',d.sent_at))
      FROM assignment_reminder_delivery d WHERE d.batch_id=b.id),'[]'::jsonb)
  FROM assignment_reminder_batch b JOIN assignment a ON a.id=b.assignment_id
  LEFT JOIN LATERAL (SELECT item FROM jsonb_array_elements(a.reminder_rules) item WHERE item->>'id'=b.rule_id::text LIMIT 1) rule ON true
  ON CONFLICT(id) DO NOTHING;
END $$;
COMMIT;
