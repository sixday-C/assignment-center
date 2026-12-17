import type { PostgresJsDatabase } from '@lark-apaas/fullstack-nestjs-core';

/** 当前请求的操作人：身份只来自 req.userContext，origin 只由 controller 从请求推导 */
export interface AssignmentActor {
  /** 妙搭 userId（req.userContext.userId），服务端唯一身份来源 */
  userId: string;
  /** 请求来源 `protocol://hostname`，用于拼站内填写链接，不读 headers.host、不手写域名 */
  origin: string;
}

export type AssignmentDb = PostgresJsDatabase;

/** 同一事务内的执行器 */
export type AssignmentTx = Parameters<
  Parameters<AssignmentDb['transaction']>[0]
>[0];

/** 事务内外通用的查询执行器 */
export type AssignmentExecutor = AssignmentDb | AssignmentTx;
