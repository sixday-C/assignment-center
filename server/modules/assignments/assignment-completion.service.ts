import { Inject, Injectable } from '@nestjs/common';
import { and, count, eq, gte, lt, sql, type SQL } from 'drizzle-orm';
import {
  PG_DATABASE,
  type PostgresJsDatabase,
} from '@lark-apaas/fullstack-nestjs-core';

import { assignment } from '@server/database/schema';
import type {
  AssignmentCompletionDto,
  CompletionOverviewDto,
} from '@shared/api.interface';

export interface CompletionCounts {
  expectedCount: number;
  submittedCount: number;
  unmappedCount: number;
}

interface CompletionCountRow extends CompletionCounts {
  assignmentId: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const SHANGHAI_OFFSET = '+08:00';

const toCount = (value: unknown): number => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.trunc(value);
  }
  if (typeof value === 'string') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? Math.trunc(parsed) : 0;
  }
  return 0;
};

/** 函数返回 bigint，驱动可能是 string；统一收窄成非负整数 */
const readRows = (result: unknown): CompletionCountRow[] => {
  const rawRows: unknown = Array.isArray(result)
    ? result
    : typeof result === 'object' && result !== null
      ? (result as Record<string, unknown>).rows
      : null;
  if (!Array.isArray(rawRows)) return [];

  return rawRows.flatMap((item: unknown): CompletionCountRow[] => {
    if (typeof item !== 'object' || item === null) return [];
    const record = item as Record<string, unknown>;
    const assignmentId = record.assignment_id;
    if (typeof assignmentId !== 'string' || assignmentId.length === 0) {
      return [];
    }
    return [
      {
        assignmentId,
        expectedCount: toCount(record.expected_count),
        submittedCount: toCount(record.submitted_count),
        unmappedCount: toCount(record.unmapped_count),
      },
    ];
  });
};

/** 北京时间当天 0 点起 24 小时，用于「今日截止」口径 */
const shanghaiTodayRange = (now: Date): { start: Date; end: Date } => {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const start = new Date(`${today}T00:00:00${SHANGHAI_OFFSET}`);
  return { start, end: new Date(start.getTime() + DAY_MS) };
};

/** UUID 数组逐个参数化，禁止把数组直接插进 ANY(...::uuid[]) */
const buildIdArray = (ids: string[]): SQL =>
  sql`ARRAY[${sql.join(
    ids.map((id: string): SQL => sql`${id}::uuid`),
    sql`, `,
  )}]::uuid[]`;

@Injectable()
export class AssignmentCompletionService {
  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
  ) {}

  toCompletion(counts?: CompletionCounts): AssignmentCompletionDto {
    const expectedCount = counts?.expectedCount ?? 0;
    const submittedCount = counts?.submittedCount ?? 0;
    const pendingCount = Math.max(expectedCount - submittedCount, 0);
    const rate =
      expectedCount > 0
        ? Math.round((submittedCount / expectedCount) * 1000) / 10
        : null;
    return {
      expectedCount,
      submittedCount,
      pendingCount,
      rate,
      unmappedCount: counts?.unmappedCount ?? 0,
    };
  }

  /** 批量取多份作业的完成计数，避免逐份查询；空入参不触发全库统计 */
  async countsFor(ids: string[]): Promise<Map<string, CompletionCounts>> {
    const unique: string[] = Array.from(
      new Set(ids.filter((id: string) => Boolean(id))),
    );
    const map = new Map<string, CompletionCounts>();
    if (unique.length === 0) return map;

    const rows = await this.queryCounts(buildIdArray(unique));
    rows.forEach((row: CompletionCountRow) => {
      map.set(row.assignmentId, {
        expectedCount: row.expectedCount,
        submittedCount: row.submittedCount,
        unmappedCount: row.unmappedCount,
      });
    });
    return map;
  }

  /** 全部已发布作业的合计计数（函数 p_ids 为 NULL 时统计全体） */
  async globalTotals(): Promise<CompletionCounts> {
    const result: unknown = await this.db.execute(sql`
      SELECT 'overview'::text AS assignment_id,
        coalesce(sum(expected_count), 0) AS expected_count,
        coalesce(sum(submitted_count), 0) AS submitted_count,
        coalesce(sum(unmapped_count), 0) AS unmapped_count
      FROM assignment_completion_counts(NULL::uuid[])
    `);
    const rows: CompletionCountRow[] = readRows(result);
    return {
      expectedCount: rows[0]?.expectedCount ?? 0,
      submittedCount: rows[0]?.submittedCount ?? 0,
      unmappedCount: rows[0]?.unmappedCount ?? 0,
    };
  }

  async getOverview(): Promise<CompletionOverviewDto> {
    const { start, end } = shanghaiTodayRange(new Date());
    const [publishedRows, dueRows, totals] = await Promise.all([
      this.db
        .select({ value: count() })
        .from(assignment)
        .where(eq(assignment.status, 'published')),
      this.db
        .select({ value: count() })
        .from(assignment)
        .where(
          and(
            eq(assignment.status, 'published'),
            gte(assignment.dueAt, start),
            lt(assignment.dueAt, end),
          ),
        ),
      this.globalTotals(),
    ]);

    return {
      ...this.toCompletion(totals),
      publishedCount: publishedRows[0]?.value ?? 0,
      dueTodayCount: dueRows[0]?.value ?? 0,
    };
  }

  private async queryCounts(
    idsParam: SQL,
  ): Promise<CompletionCountRow[]> {
    // 只读计数函数（SECURITY DEFINER）返回 assignment_id/expected/submitted/unmapped，无正文
    const result: unknown = await this.db.execute(sql`
      SELECT assignment_id, expected_count, submitted_count, unmapped_count
      FROM assignment_completion_counts(${idsParam})
    `);
    return readRows(result);
  }
}
