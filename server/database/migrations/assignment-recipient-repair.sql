-- 补齐已发布作业的应填名单：把 assignment.extra_recipients 里冻结的通讯录接收人写入 assignment_recipient
-- 单环境共享库；只对该作业新增缺失行，不删除、不改写已有名单，不写 submission，不发通知。
-- 执行：lark-cli apps +db-execute --app-id "$app_id" --file server/database/migrations/assignment-recipient-repair.sql --yes
--
-- 范围严格限定：assignment_id = 611be66b-8a6a-4ea9-b630-3a7dfb415f14 且 status = 'published'。
-- 数据来源：该行 extra_recipients jsonb 中保存的 [{ userId, name }]，不按姓名匹配、不猜人。
-- 幂等：同 assignment 下 recipient_key = extra:<userId> 或同 user_id 已存在则跳过。
-- 审计列沿作业自身的 _created_by / _updated_by，不伪造登录上下文。

BEGIN;

INSERT INTO assignment_recipient (
  assignment_id,
  recipient_key,
  person_key,
  user_id,
  name,
  department,
  group_names,
  _created_by,
  _updated_by
)
SELECT
  a.id,
  'extra:' || btrim(e ->> 'userId'),
  NULL,
  btrim(e ->> 'userId'),
  btrim(e ->> 'name'),
  '',
  ARRAY[]::text[],
  a._created_by,
  a._updated_by
FROM assignment a
CROSS JOIN LATERAL jsonb_array_elements(a.extra_recipients) AS e
WHERE a.id = '611be66b-8a6a-4ea9-b630-3a7dfb415f14'
  AND a.status = 'published'
  AND jsonb_typeof(a.extra_recipients) = 'array'
  AND e ->> 'userId' IS NOT NULL
  AND btrim(e ->> 'userId') <> ''
  AND e ->> 'name' IS NOT NULL
  AND btrim(e ->> 'name') <> ''
  AND NOT EXISTS (
    SELECT 1
    FROM assignment_recipient r
    WHERE r.assignment_id = a.id
      AND (
        r.recipient_key = 'extra:' || btrim(e ->> 'userId')
        OR r.user_id = btrim(e ->> 'userId')
      )
  );

COMMIT;
