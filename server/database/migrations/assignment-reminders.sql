-- 在原应用库上增量执行。旧作业不会自动产生通知或计划。
BEGIN;
ALTER TABLE assignment ADD COLUMN IF NOT EXISTS ended boolean NOT NULL DEFAULT false;
ALTER TABLE assignment ADD COLUMN IF NOT EXISTS priority_manual boolean NOT NULL DEFAULT true;
CREATE TABLE IF NOT EXISTS assignment_notice (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES assignment(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK(kind IN ('initial','manual','scheduled')),
  state text NOT NULL CHECK(state IN ('draft','waiting','running','done','cancelled')),
  request_id uuid,
  rule jsonb,
  run_at timestamptz(3) NOT NULL,
  updated_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  detail_url text NOT NULL,
  results jsonb NOT NULL DEFAULT '[]',
  UNIQUE(assignment_id,request_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS assignment_one_initial ON assignment_notice(assignment_id) WHERE kind='initial';
CREATE INDEX IF NOT EXISTS assignment_notice_due ON assignment_notice(state, run_at);
CREATE INDEX IF NOT EXISTS assignment_notice_history ON assignment_notice(assignment_id,run_at DESC);
ALTER TABLE assignment_notice ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS notice_read ON assignment_notice;
CREATE POLICY notice_read ON assignment_notice FOR SELECT TO authenticated USING(true);
DROP POLICY IF EXISTS notice_owner ON assignment_notice;
CREATE POLICY notice_owner ON assignment_notice TO authenticated USING (
 EXISTS(SELECT FROM assignment a WHERE a.id=assignment_notice.assignment_id
 AND (a._created_by).user_id=current_setting('app.user_id',true))
);
DROP POLICY IF EXISTS notice_worker ON assignment_notice;
CREATE POLICY notice_worker ON assignment_notice TO service_role USING(true) WITH CHECK(true);
-- 全体登录用户可查看记录，写仍限本人。
DROP POLICY IF EXISTS "查看同作业提交" ON assignment_submission;
DROP POLICY IF EXISTS submission_read ON assignment_submission;
CREATE POLICY submission_read ON assignment_submission FOR SELECT TO authenticated
 USING (nullif(current_setting('app.user_id',true),'') IS NOT NULL);
COMMIT;
