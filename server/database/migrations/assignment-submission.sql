-- 作业填报与完成跟踪：接收人快照表 + 提交记录表
-- 单环境共享库；仅新增对象，不修改/删除任何既有业务数据。
-- 执行：lark-cli apps +db-execute --app-id "$app_id" --sql "$(cat server/database/migrations/assignment-submission.sql)" --yes
-- 执行成功后必须 `npm run gen:db-schema` 刷新 server/database/schema.ts。

BEGIN;

-- ---------------------------------------------------------------------------
-- assignment_recipient：发布时冻结的应填名单快照
-- ---------------------------------------------------------------------------
CREATE TABLE assignment_recipient (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES assignment(id) ON DELETE CASCADE,
  recipient_key varchar(128) NOT NULL,
  person_key varchar(32),
  user_id varchar(64),
  name varchar(64) NOT NULL,
  department varchar(128) NOT NULL DEFAULT '',
  group_names text[] NOT NULL DEFAULT '{}'::text[],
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

CREATE UNIQUE INDEX IF NOT EXISTS uk_assignment_recipient_key
  ON assignment_recipient (assignment_id, recipient_key);
CREATE UNIQUE INDEX IF NOT EXISTS uk_assignment_recipient_user
  ON assignment_recipient (assignment_id, user_id) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_assignment_recipient_assignment
  ON assignment_recipient (assignment_id);
CREATE INDEX IF NOT EXISTS idx_assignment_recipient_user
  ON assignment_recipient (user_id);

COMMENT ON TABLE assignment_recipient IS '作业应填名单快照：发布时冻结的接收人，一人一条（跨组/名册与临时接收人重复时去重）';
COMMENT ON COLUMN assignment_recipient.recipient_key IS '稳定接收人键：名册人员为 person_key，临时接收人为 extra:<userId>';
COMMENT ON COLUMN assignment_recipient.person_key IS '名册人员键，临时接收人为 NULL';
COMMENT ON COLUMN assignment_recipient.user_id IS '妙搭 userId；身份未映射时为 NULL，仍计入应填人数但不授予提交权限';
COMMENT ON COLUMN assignment_recipient.group_names IS '发布时的赛道小组名快照';
COMMENT ON COLUMN assignment_recipient.department IS '发布时的部门快照';

-- ---------------------------------------------------------------------------
-- assignment_submission：站内填报正文，每个接收人每份作业一条
-- ---------------------------------------------------------------------------
CREATE TABLE assignment_submission (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES assignment(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES assignment_recipient(id) ON DELETE CASCADE,
  user_id varchar(64) NOT NULL,
  content text NOT NULL,
  submitted_at timestamp(3) with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  modified_at timestamp(3) with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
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
  ),
  CONSTRAINT ck_assignment_submission_content_len
    CHECK (length(btrim(content)) BETWEEN 1 AND 10000)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_assignment_submission_recipient
  ON assignment_submission (recipient_id);
CREATE INDEX IF NOT EXISTS idx_assignment_submission_assignment
  ON assignment_submission (assignment_id, submitted_at DESC);

COMMENT ON TABLE assignment_submission IS '作业站内填报提交：每个接收人每份作业至多一条，修改只更新 content 与 modified_at';
COMMENT ON COLUMN assignment_submission.content IS '填报正文，去首尾空白后长度 1-10000';
COMMENT ON COLUMN assignment_submission.submitted_at IS '首次提交时间';
COMMENT ON COLUMN assignment_submission.modified_at IS '最后修改时间';
COMMENT ON COLUMN assignment_submission.user_id IS '提交人妙搭 userId，服务端从登录态写入';

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
ALTER TABLE assignment_recipient ENABLE ROW LEVEL SECURITY;
ALTER TABLE assignment_submission ENABLE ROW LEVEL SECURITY;

-- assignment_recipient：名单对登录用户可读（仅名单，不含正文）；写只允许该作业发布人
CREATE POLICY service_role_bypass_policy ON assignment_recipient
  TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "查看接收人名单" ON assignment_recipient
  AS PERMISSIVE FOR SELECT TO authenticated USING (true);

CREATE POLICY "发布人维护接收人" ON assignment_recipient
  AS PERMISSIVE FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM assignment a
      WHERE a.id = assignment_recipient.assignment_id
        AND (a._created_by).user_id = current_setting('app.user_id', true)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM assignment a
      WHERE a.id = assignment_recipient.assignment_id
        AND (a._created_by).user_id = current_setting('app.user_id', true)
    )
  );

-- assignment_submission：无匿名访问，无 authenticated 全表正文开放
CREATE POLICY service_role_bypass_policy ON assignment_submission
  TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "查看同作业提交" ON assignment_submission
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (
    (
      current_setting('app.user_id', true) IS NOT NULL
      AND current_setting('app.user_id', true) <> ''
      AND (
        user_id = current_setting('app.user_id', true)
        OR EXISTS (
          SELECT 1 FROM assignment_recipient r
          WHERE r.assignment_id = assignment_submission.assignment_id
            AND r.user_id = current_setting('app.user_id', true)
        )
        OR EXISTS (
          SELECT 1 FROM assignment a
          WHERE a.id = assignment_submission.assignment_id
            AND (a._created_by).user_id = current_setting('app.user_id', true)
        )
      )
    )
  );

CREATE POLICY "本人提交" ON assignment_submission
  AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (
    current_setting('app.user_id', true) IS NOT NULL
    AND current_setting('app.user_id', true) <> ''
    AND user_id = current_setting('app.user_id', true)
    AND EXISTS (
      SELECT 1 FROM assignment_recipient r
      JOIN assignment a ON a.id = r.assignment_id
      WHERE r.id = assignment_submission.recipient_id
        AND r.assignment_id = assignment_submission.assignment_id
        AND r.user_id = current_setting('app.user_id', true)
        AND a.status = 'published'
    )
  );

CREATE POLICY "本人修改提交" ON assignment_submission
  AS PERMISSIVE FOR UPDATE TO authenticated
  USING (
    current_setting('app.user_id', true) IS NOT NULL
    AND current_setting('app.user_id', true) <> ''
    AND user_id = current_setting('app.user_id', true)
    AND EXISTS (
      SELECT 1 FROM assignment_recipient r
      JOIN assignment a ON a.id = r.assignment_id
      WHERE r.id = assignment_submission.recipient_id
        AND r.assignment_id = assignment_submission.assignment_id
        AND r.user_id = current_setting('app.user_id', true)
        AND a.status = 'published'
    )
  )
  WITH CHECK (
    current_setting('app.user_id', true) IS NOT NULL
    AND current_setting('app.user_id', true) <> ''
    AND user_id = current_setting('app.user_id', true)
    AND EXISTS (
      SELECT 1 FROM assignment_recipient r
      JOIN assignment a ON a.id = r.assignment_id
      WHERE r.id = assignment_submission.recipient_id
        AND r.assignment_id = assignment_submission.assignment_id
        AND r.user_id = current_setting('app.user_id', true)
        AND a.status = 'published'
    )
  );

CREATE POLICY "本人删除提交" ON assignment_submission
  AS PERMISSIVE FOR DELETE TO authenticated
  USING (
    current_setting('app.user_id', true) IS NOT NULL
    AND current_setting('app.user_id', true) <> ''
    AND user_id = current_setting('app.user_id', true)
  );

COMMIT;
