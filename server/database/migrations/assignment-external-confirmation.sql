-- 作业外部确认标记：assignment_submission 增加 kind 区分「正文提交」与「外部链接已确认」
-- 单环境共享库；只做增量 DDL，不改 RLS、不删数据、不放开权限。
-- 执行：lark-cli apps +db-execute --app-id "$app_id" --file server/database/migrations/assignment-external-confirmation.sql --yes
-- 执行成功后必须 `npm run gen:db-schema` 刷新 server/database/schema.ts。
--
-- kind 允许值由 CHECK 约束本身限定，不再加 ENUM：
--   content  —— 站内正文提交，content 去首尾空白后 1-10000 字符
--   external —— 历史外部结果已导入的确认行，无正文，content 必须为空字符串 ''
-- 行存在即代表该接收人已填（完成判定不变：只看 assignment_submission 是否有行）。

BEGIN;

ALTER TABLE assignment_submission
  ADD COLUMN IF NOT EXISTS kind varchar(16) NOT NULL DEFAULT 'content';

-- 旧约束只校验正文长度，会拦住 content = '' 的外部确认行，先删同名约束再重建
ALTER TABLE assignment_submission
  DROP CONSTRAINT IF EXISTS ck_assignment_submission_content_len;

ALTER TABLE assignment_submission
  ADD CONSTRAINT ck_assignment_submission_content_len CHECK (
    (kind = 'content' AND length(btrim(content)) BETWEEN 1 AND 10000)
    OR (kind = 'external' AND content = '')
  );

COMMENT ON COLUMN assignment_submission.kind IS '填报类型：content=站内正文提交（有正文，1-10000 字符）；external=历史外部结果已导入的确认行（无正文，content 为空字符串）';
COMMENT ON COLUMN assignment_submission.content IS '填报正文：kind=content 时去首尾空白后长度 1-10000；kind=external 时固定为空字符串，表示外部链接已完成但无站内正文';

COMMIT;
