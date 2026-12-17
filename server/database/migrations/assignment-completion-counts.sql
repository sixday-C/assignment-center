BEGIN;
SELECT set_config('search_path', quote_ident(current_schema()) || ', pg_temp', true);
-- 作业完成统计只读聚合函数（仅计数，不含正文 / userId / 提交 ID）
-- 目的：submission 表 RLS 限定「同作业接收人 / 发布人」，其他登录用户直接聚合会被过滤成 0；
--       本函数以 SECURITY DEFINER（owner=dataloom_user，BYPASSRLS）在库内聚合，只暴露计数。
-- 安全边界：不 SET ROLE、不伪造身份、不扩展正文 RLS；fixed search_path。
-- 可重复执行：CREATE OR REPLACE。
-- 执行：lark-cli apps +db-execute --app-id "$app_id" --sql "$(cat server/database/migrations/assignment-completion-counts.sql)" --yes

CREATE OR REPLACE FUNCTION assignment_completion_counts(p_ids uuid[] DEFAULT NULL)
RETURNS TABLE (
  assignment_id uuid,
  expected_count bigint,
  submitted_count bigint,
  unmapped_count bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path FROM CURRENT
AS $$
  SELECT
    a.id AS assignment_id,
    count(r.id)::bigint AS expected_count,
    count(s.id)::bigint AS submitted_count,
    (count(r.id) FILTER (WHERE r.user_id IS NULL))::bigint AS unmapped_count
  FROM assignment a
  JOIN assignment_recipient r
    ON r.assignment_id = a.id
  LEFT JOIN assignment_submission s
    ON s.assignment_id = a.id
   AND s.recipient_id = r.id
  WHERE a.status = 'published'
    AND (
      p_ids IS NULL
      OR cardinality(p_ids) = 0
      OR a.id = ANY (p_ids)
    )
  GROUP BY a.id
$$;

COMMENT ON FUNCTION assignment_completion_counts(uuid[]) IS
  '只读完成统计：按已发布作业返回应填人数 / 已填人数 / 身份未映射人数（仅计数，无正文）。p_ids 为 NULL 或空数组时统计全部已发布作业。';

COMMIT;
