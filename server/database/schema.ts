/* eslint-disable */
/** auto generated, do not edit */
import { sql } from 'drizzle-orm';
import { foreignKey, index, integer, jsonb, pgTable, text, uniqueIndex, uuid, varchar, boolean, customType } from "drizzle-orm/pg-core"

export const customTimestamptz = customType<{
  data: Date;
  driverData: string;
  config: { precision?: number };
}>({
  dataType(config) {
    const precision = typeof config?.precision !== 'undefined'
      ? ` (${config.precision})`
      : '';
    return `timestamptz${precision}`;
  },
  toDriver(value: Date | string | number) {
    if (value == null) return value as any;
    if (typeof value === 'number') return new Date(value).toISOString();
    if (typeof value === 'string') return value;
    if (value instanceof Date) return value.toISOString();
    throw new Error('Invalid timestamp value');
  },
  fromDriver(value: string | Date): Date {
    if (value instanceof Date) return value;
    return new Date(value);
  },
});

export const userProfile = customType<{
  data: string;
  driverData: string;
}>({
  dataType() {
    return 'user_profile';
  },
  toDriver(value: string) {
    return sql`ROW(${value})::user_profile`;
  },
  fromDriver(value: string) {
    const [userId] = value.slice(1, -1).split(',');
    return userId.trim();
  },
});

export type FileAttachment = {
  bucket_id: string;
  file_path: string;
};

export const fileAttachment = customType<{
  data: FileAttachment;
  driverData: string;
}>({
  dataType() {
    return 'file_attachment';
  },
  toDriver(value: FileAttachment) {
    return sql`ROW(${value.bucket_id},${value.file_path})::file_attachment`;
  },
  fromDriver(value: string): FileAttachment {
    const [bucketId, filePath] = value.slice(1, -1).split(',');
    return { bucket_id: bucketId.trim(), file_path: filePath.trim() };
  },
});

export function escapeLiteral(str: string): string {
  return "'" + str.replace(/'/g, "''") + "'";
}

export const userProfileArray = customType<{
  data: string[];
  driverData: string;
}>({
  dataType() {
    return 'user_profile[]';
  },
  toDriver(value: string[]) {
    if (!value || value.length === 0) {
      return sql`'{}'::user_profile[]`;
    }
    const elements = value.map(id => `ROW(${escapeLiteral(id)})::user_profile`).join(',');
    return sql.raw(`ARRAY[${elements}]::user_profile[]`);
  },
  fromDriver(value: string): string[] {
    if (!value || value === '{}') return [];
    const inner = value.slice(1, -1);
    const matches = inner.match(/\([^)]*\)/g) || [];
    return matches.map(m => m.slice(1, -1).split(',')[0].trim());
  },
});

export const fileAttachmentArray = customType<{
  data: FileAttachment[];
  driverData: string;
}>({
  dataType() {
    return 'file_attachment[]';
  },
  toDriver(value: FileAttachment[]) {
    if (!value || value.length === 0) {
      return sql`'{}'::file_attachment[]`;
    }
    const elements = value.map(f =>
      `ROW(${escapeLiteral(f.bucket_id)},${escapeLiteral(f.file_path)})::file_attachment`
    ).join(',');
    return sql.raw(`ARRAY[${elements}]::file_attachment[]`);
  },
  fromDriver(value: string): FileAttachment[] {
    if (!value || value === '{}') return [];
    const inner = value.slice(1, -1);
    const matches = inner.match(/\([^)]*\)/g) || [];
    return matches.map(m => {
      const [bucketId, filePath] = m.slice(1, -1).split(',');
      return { bucket_id: bucketId.trim(), file_path: filePath.trim() };
    });
  },
});

export const assignmentSubmission = pgTable("assignment_submission", {
  id: uuid("id").primaryKey().defaultRandom(),
  assignmentId: uuid("assignment_id").notNull(),
  recipientId: uuid("recipient_id").notNull().unique(),
  userId: varchar("user_id", { length: 64 }).notNull(),
  content: text("content").notNull(),
  submittedAt: customTimestamptz("submitted_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  modifiedAt: customTimestamptz("modified_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  kind: varchar("kind", { length: 16 }).notNull().default('content'),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
}, (table) => [
  uniqueIndex("uk_assignment_submission_recipient").on(table.recipientId),
  index("idx_assignment_submission_assignment").on(table.assignmentId, table.submittedAt),
  foreignKey({
    columns: [table.assignmentId],
    foreignColumns: [assignment.id],
    name: "assignment_submission_assignment_id_fkey",
  }).onDelete("cascade"),
  foreignKey({
    columns: [table.recipientId],
    foreignColumns: [assignmentRecipient.id],
    name: "assignment_submission_recipient_id_fkey",
  }).onDelete("cascade"),
]);

export const assignmentRecipient = pgTable("assignment_recipient", {
  id: uuid("id").primaryKey().defaultRandom(),
  assignmentId: uuid("assignment_id").notNull(),
  recipientKey: varchar("recipient_key", { length: 128 }).notNull(),
  personKey: varchar("person_key", { length: 32 }),
  userId: varchar("user_id", { length: 64 }),
  name: varchar("name", { length: 64 }).notNull(),
  department: varchar("department", { length: 128 }).notNull(),
  groupNames: text("group_names").array().notNull().default([]),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
}, (table) => [
  uniqueIndex("uk_assignment_recipient_key").on(table.assignmentId, table.recipientKey),
  uniqueIndex("uk_assignment_recipient_user").on(table.assignmentId, table.userId),
  index("idx_assignment_recipient_assignment").on(table.assignmentId),
  index("idx_assignment_recipient_user").on(table.userId),
  foreignKey({
    columns: [table.assignmentId],
    foreignColumns: [assignment.id],
    name: "assignment_recipient_assignment_id_fkey",
  }).onDelete("cascade"),
]);

export const rosterPerson = pgTable("roster_person", {
  id: uuid("id").primaryKey().defaultRandom(),
  personKey: varchar("person_key", { length: 32 }).notNull().unique(),
  name: varchar("name", { length: 64 }).notNull(),
  email: varchar("email", { length: 160 }).unique(),
  openId: varchar("open_id", { length: 128 }),
  sortOrder: integer("sort_order").notNull().default(0),
  miaodaUserId: varchar("miaoda_user_id", { length: 64 }),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by"),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by"),
}, (table) => [
  uniqueIndex("uk_roster_person_key").on(table.personKey),
  uniqueIndex("uk_roster_person_email").on(table.email),
  index("idx_roster_person_sort").on(table.sortOrder),
  index("idx_roster_person_miaoda_user").on(table.miaodaUserId),
]);

export const assignment = pgTable("assignment", {
  ended: boolean("ended").notNull().default(false),
  priorityManual: boolean("priority_manual").notNull().default(true),
  id: uuid("id").primaryKey().defaultRandom(),
  title: varchar("title", { length: 120 }).notNull(),
  period: varchar("period", { length: 32 }).notNull(),
  dueAt: customTimestamptz("due_at", { precision: 3 }),
  priority: varchar("priority", { length: 16 }).notNull().default('medium'),
  formLink: text("form_link").notNull(),
  l3Ids: text("l3_ids").array().notNull().default([]),
  personKeys: text("person_keys").array().notNull().default([]),
  /**
   * @type { personKey: string, name: string, department: string, groupNames: string[], l3Ids: string[] }[]
   */
  peopleSnapshot: jsonb("people_snapshot").notNull().default('[]'),
  status: varchar("status", { length: 16 }).notNull().default('draft'),
  notifiedCount: integer("notified_count").notNull().default(0),
  publishedAt: customTimestamptz("published_at", { precision: 3 }),
  notifyStatus: varchar("notify_status", { length: 24 }).notNull().default('pending'),
  notifyChannel: varchar("notify_channel", { length: 24 }),
  notifyErrorCode: varchar("notify_error_code", { length: 64 }),
  notifyMessage: text("notify_message"),
  notifySentAt: customTimestamptz("notify_sent_at", { precision: 3 }),
  notifySuccessCount: integer("notify_success_count").notNull().default(0),
  notifyFailedCount: integer("notify_failed_count").notNull().default(0),
  /**
   * @type { personKey: string, name: string, openId: string | null, status: "sent" | "failed" | "skipped", error: string | null }[]
   */
  notifyResults: jsonb("notify_results").notNull().default('[]'),
  /**
   * @type { userId: string, name: string }[]
   */
  extraRecipients: jsonb("extra_recipients").notNull().default('[]'),
  category: varchar("category", { length: 32 }).notNull().default('other'),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
}, (table) => [
  index("idx_assignment_created_at").on(table.createdAt),
  index("idx_assignment_status").on(table.status, table.createdAt),
]);

export const rosterEntry = pgTable("roster_entry", {
  id: uuid("id").primaryKey().defaultRandom(),
  personKey: varchar("person_key", { length: 32 }).notNull(),
  trackL3Id: varchar("track_l3_id", { length: 32 }).notNull(),
  trackL3Name: varchar("track_l3_name", { length: 64 }).notNull(),
  trackGroupId: varchar("track_group_id", { length: 32 }).notNull(),
  trackGroupName: varchar("track_group_name", { length: 64 }).notNull(),
  department: varchar("department", { length: 128 }).notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
}, (table) => [
  uniqueIndex("uk_roster_entry_person_group").on(table.personKey, table.trackGroupId),
  index("idx_roster_entry_l3").on(table.trackL3Id),
]);

// table aliases
export const assignmentTable = assignment;
export const assignmentRecipientTable = assignmentRecipient;
export const assignmentSubmissionTable = assignmentSubmission;
export const rosterEntryTable = rosterEntry;
export const rosterPersonTable = rosterPerson;
