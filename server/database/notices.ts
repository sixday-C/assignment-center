import { pgTable, uuid, text, jsonb } from 'drizzle-orm/pg-core';
import { customTimestamptz } from './schema';
import type { NotificationKind, PlanRule, JobState, Delivery } from '@shared/reminders';

export const notice = pgTable('assignment_notice', {
  id: uuid('id').defaultRandom().primaryKey(),
  assignmentId: uuid('assignment_id').notNull(),
  kind: text('kind').$type<NotificationKind>().notNull(),
  state: text('state').$type<JobState>().notNull(),
  requestId: uuid('request_id'),
  rule: jsonb('rule').$type<PlanRule>(),
  runAt: customTimestamptz('run_at').notNull(),
  updatedAt: customTimestamptz('updated_at').notNull(),
  detailUrl: text('detail_url').notNull(),
  results: jsonb('results').$type<Delivery[]>().notNull(),
});
