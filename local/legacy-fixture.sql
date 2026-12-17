-- 作业催报配置 + 催报批次/逐人投递表 + 多提醒规则（两批已执行增量合并）
-- 单环境共享库；仅新增列/表/索引/策略/注释，不修改任何既有业务数据、不发送消息。
-- 执行成功后必须 `npm run gen:db-schema` 刷新 server/database/schema.ts。

BEGIN;

-- ===========================================================================
-- 第一批：催报配置 + 批次 / 逐人投递
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- assignment 增量列：首次通知开关、定时催报配置、外部填报链接
-- 默认值保证历史作业全部关闭催报（reminder_enabled=false / reminder_status='disabled'）
-- ---------------------------------------------------------------------------
ALTER TABLE assignment
  ADD COLUMN IF NOT EXISTS notify_on_publish boolean NOT NULL DEFAULT false;
ALTER TABLE assignment
  ADD COLUMN IF NOT EXISTS reminder_enabled boolean NOT NULL DEFAULT false;
ALTER TABLE assignment
  ADD COLUMN IF NOT EXISTS reminder_at timestamp(3) with time zone NULL;
ALTER TABLE assignment
  ADD COLUMN IF NOT EXISTS reminder_status varchar(24) NOT NULL DEFAULT 'disabled';
ALTER TABLE assignment
  ADD COLUMN IF NOT EXISTS reminder_version integer NOT NULL DEFAULT 0;
ALTER TABLE assignment
  ADD COLUMN IF NOT EXISTS submission_url text NULL;

CREATE INDEX IF NOT EXISTS idx_assignment_reminder_due
  ON assignment (reminder_enabled, reminder_at);

COMMENT ON COLUMN assignment.notify_on_publish IS '首次发布是否发送飞书通知；默认 false，普通编辑不自动补发';
COMMENT ON COLUMN assignment.reminder_enabled IS '是否开启定时催报；默认 false，历史作业不回填开启';
COMMENT ON COLUMN assignment.reminder_at IS '定时催报时间（北京时间整点/半点，开启时须早于截止）';
COMMENT ON COLUMN assignment.reminder_status IS '定时催报状态：disabled 未开启 / pending 待催报 / running 正在催报 / succeeded 已完成 / partial 部分失败 / failed 催报失败 / unknown 结果待核对 / cancelled 已取消 / missed 已错过窗口';
COMMENT ON COLUMN assignment.reminder_version IS '催报配置版本号，普通编辑递增用于判断已完成批次是否需重置';
COMMENT ON COLUMN assignment.submission_url IS '外部填报链接（可空），填写后回作业中心确认已填报';

-- ---------------------------------------------------------------------------
-- assignment_reminder_batch：一次催报批次（手动催报 / 定时计划各一条）
-- ---------------------------------------------------------------------------
CREATE TABLE assignment_reminder_batch (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES assignment(id) ON DELETE CASCADE,
  request_key varchar(128) NOT NULL,
  source varchar(16) NOT NULL DEFAULT 'manual',
  status varchar(24) NOT NULL DEFAULT 'pending',
  scheduled_at timestamp(3) with time zone NULL,
  version integer NOT NULL DEFAULT 0,
  _created_at timestamp(3) with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  _created_by user_profile DEFAULT (
    CASE
      WHEN current_setting('app.user_id', true) = '' THEN NULL
      ELSE concat('(', current_setting('app.user_id', true), ')')::user_profile
    END
  ),
  _updated_at timestamp(3) with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  _updated_by user_profile DEFAULT (
    CASE
      WHEN current_setting('app.user_id', true) = '' THEN NULL
      ELSE concat('(', current_setting('app.user_id', true), ')')::user_profile
    END
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_assignment_reminder_batch_request
  ON assignment_reminder_batch (assignment_id, request_key);
CREATE INDEX IF NOT EXISTS idx_assignment_reminder_batch_assignment
  ON assignment_reminder_batch (assignment_id, _created_at DESC);
CREATE INDEX IF NOT EXISTS idx_assignment_reminder_batch_status
  ON assignment_reminder_batch (status, scheduled_at);

COMMENT ON TABLE assignment_reminder_batch IS '作业催报批次：一次手动催报或一次定时计划一行，按 (assignment_id, request_key) 幂等';
COMMENT ON COLUMN assignment_reminder_batch.request_key IS '调用方请求键，同一作业内唯一，用于防重复提交';
COMMENT ON COLUMN assignment_reminder_batch.source IS '批次来源：manual 手动催报 / scheduled 定时计划';
COMMENT ON COLUMN assignment_reminder_batch.status IS '批次状态：pending 待发送 / running 正在发送 / succeeded 已完成 / partial 部分失败 / failed 全部失败 / unknown 结果待核对 / cancelled 已取消 / missed 已错过窗口';
COMMENT ON COLUMN assignment_reminder_batch.scheduled_at IS '定时批次的计划时间；手动批次为 NULL';
COMMENT ON COLUMN assignment_reminder_batch.version IS '批次版本号，与作业 reminder_version 对应';

-- ---------------------------------------------------------------------------
-- assignment_reminder_delivery：批次内逐人投递结果
-- ---------------------------------------------------------------------------
CREATE TABLE assignment_reminder_delivery (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL REFERENCES assignment_reminder_batch(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES assignment_recipient(id) ON DELETE CASCADE,
  recipient_key varchar(128) NOT NULL,
  user_id varchar(64) NULL,
  name varchar(64) NOT NULL,
  status varchar(24) NOT NULL DEFAULT 'pending',
  error text NULL,
  attempts integer NOT NULL DEFAULT 0,
  sent_at timestamp(3) with time zone NULL,
  _created_at timestamp(3) with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  _created_by user_profile DEFAULT (
    CASE
      WHEN current_setting('app.user_id', true) = '' THEN NULL
      ELSE concat('(', current_setting('app.user_id', true), ')')::user_profile
    END
  ),
  _updated_at timestamp(3) with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  _updated_by user_profile DEFAULT (
    CASE
      WHEN current_setting('app.user_id', true) = '' THEN NULL
      ELSE concat('(', current_setting('app.user_id', true), ')')::user_profile
    END
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_assignment_reminder_delivery_recipient
  ON assignment_reminder_delivery (batch_id, recipient_key);
CREATE INDEX IF NOT EXISTS idx_assignment_reminder_delivery_batch
  ON assignment_reminder_delivery (batch_id, status);
CREATE INDEX IF NOT EXISTS idx_assignment_reminder_delivery_recipient
  ON assignment_reminder_delivery (recipient_id);

COMMENT ON TABLE assignment_reminder_delivery IS '催报逐人投递结果：一个批次内每个接收人一行，含失败原因与尝试次数';
COMMENT ON COLUMN assignment_reminder_delivery.recipient_key IS '接收人稳定键，与 assignment_recipient.recipient_key 一致';
COMMENT ON COLUMN assignment_reminder_delivery.user_id IS '妙搭 userId 快照，身份未映射为 NULL';
COMMENT ON COLUMN assignment_reminder_delivery.name IS '接收人姓名快照';
COMMENT ON COLUMN assignment_reminder_delivery.status IS '投递状态：pending 待发送 / running 发送中 / sent 已发送 / failed 失败 / unknown 结果待核对 / skipped 已填报跳过';
COMMENT ON COLUMN assignment_reminder_delivery.error IS '失败或待核对原因，成功为 NULL';
COMMENT ON COLUMN assignment_reminder_delivery.attempts IS '已尝试发送次数';
COMMENT ON COLUMN assignment_reminder_delivery.sent_at IS '发送成功时间；未成功为 NULL';

-- ---------------------------------------------------------------------------
-- RLS：新表仅 authenticated（作业发布人）读写，service_role 全权限，不对 anon 开放
-- ---------------------------------------------------------------------------
ALTER TABLE assignment_reminder_batch ENABLE ROW LEVEL SECURITY;
ALTER TABLE assignment_reminder_delivery ENABLE ROW LEVEL SECURITY;

CREATE POLICY service_role_bypass_policy ON assignment_reminder_batch
  TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "发布人维护催报批次" ON assignment_reminder_batch
  AS PERMISSIVE FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM assignment a
      WHERE a.id = assignment_reminder_batch.assignment_id
        AND (a._created_by).user_id = current_setting('app.user_id', true)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM assignment a
      WHERE a.id = assignment_reminder_batch.assignment_id
        AND (a._created_by).user_id = current_setting('app.user_id', true)
    )
  );

CREATE POLICY service_role_bypass_policy ON assignment_reminder_delivery
  TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "发布人维护催报投递" ON assignment_reminder_delivery
  AS PERMISSIVE FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM assignment_reminder_batch b
      JOIN assignment a ON a.id = b.assignment_id
      WHERE b.id = assignment_reminder_delivery.batch_id
        AND (a._created_by).user_id = current_setting('app.user_id', true)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM assignment_reminder_batch b
      JOIN assignment a ON a.id = b.assignment_id
      WHERE b.id = assignment_reminder_delivery.batch_id
        AND (a._created_by).user_id = current_setting('app.user_id', true)
    )
  );

-- ===========================================================================
-- 第二批：多提醒（多规则）增量 DDL
-- 单环境共享库 示例应用；仅非破坏性新增列 + 列注释，不改不删任何既有列/表/数据，不发消息。
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- assignment.reminder_rules：多提醒规则列表（JSON 数组）
-- 历史作业自动取默认 []（无规则），不需要数据回填。
-- ---------------------------------------------------------------------------
ALTER TABLE assignment
  ADD COLUMN IF NOT EXISTS reminder_rules jsonb NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN assignment.reminder_rules IS '@type { id: string, mode: "absolute" | "before_due", at: string | null, hoursBeforeDue: number | null, scheduledAt: string, status: string, version: number }[]';

-- ---------------------------------------------------------------------------
-- assignment_reminder_batch.rule_id：批次关联 JSON 规则稳定 ID（可空）
-- 手动批次为 NULL，定时批次指向 assignment.reminder_rules[].id。
-- ---------------------------------------------------------------------------
ALTER TABLE assignment_reminder_batch
  ADD COLUMN IF NOT EXISTS rule_id uuid NULL;

COMMENT ON COLUMN assignment_reminder_batch.rule_id IS '关联 assignment.reminder_rules[].id 的规则稳定标识；手动批次为 NULL，规则删除或版本变更后旧计划失效';

COMMIT;
