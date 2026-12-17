import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  AuthNPaasService,
  CapabilityService,
} from '@lark-apaas/fullstack-nestjs-core';

import type {
  AssignmentPriority,
  NotifyChannelStatusDto,
  SelfTestNotifyRequest,
  SelfTestNotifyResponse,
} from '@shared/api.interface';

import {
  APP_HOME_URL,
  buildNotifyBody,
  narrowSendOutput,
} from './notify-message';

const PLUGIN_INSTANCE_ID = 'send_feishu_msg_1';
const PLUGIN_ACTION_KEY = 'send_feishu_message';
const OPEN_ID_CONVERT_BATCH = 100;
const LIST_USERS_BATCH = 100;

// 仅在部署环境配置已人工核验的别名，不将真实人员资料写入版本库。
const VERIFIED_NAME_ALIASES = new Map<string, string>(
  Object.entries(JSON.parse(process.env.ASSIGNMENT_VERIFIED_ALIASES || '{}')),
);

const IDENTITY_NOT_MAPPED_MESSAGE =
  'RECIPIENT_IDENTITY_NOT_MAPPED 该名册人员尚未绑定可发送的妙搭账号，请核对企业邮箱或飞书账号；本次仅校验不会发送消息';

/** 正式发送与名单校验共用的解析目标，身份只来自名册已核验字段 */
export interface NotifyTarget {
  personKey: string;
  name: string;
  email: string | null;
  /** 名册缓存的妙搭 userId（企业邮箱经平台通讯录解析回填） */
  miaodaUserId: string | null;
  /** 名册缓存的飞书 open_id，可经平台转换为妙搭 userId */
  openId: string | null;
}

export interface RecipientResolution {
  userId: string | null;
  error: string | null;
}

export interface CardSendResult {
  unknown?:boolean;
  ok: boolean;
  error: string | null;
}

@Injectable()
export class PluginNotifyService {
  private readonly logger = new Logger(PluginNotifyService.name);

  constructor(
    @Inject(CapabilityService)
    private readonly capabilityService: CapabilityService,
    @Inject(AuthNPaasService)
    private readonly authNPaas: AuthNPaasService,
  ) {}

  /** 妙搭官方机器人通道，不依赖应用自管 FEISHU/LARK 密钥 */
  getChannelStatus(): NotifyChannelStatusDto {
    return {
      available: true,
      channel: 'app_bot',
      missingEnv: [],
      message: '将通过妙搭官方机器人逐个发送飞书单聊提醒卡片。',
    };
  }

  /**
   * 正式发送与「校验名单」共用的唯一解析入口，只认已核验身份：
   * ① 名册缓存的妙搭 userId 直接用；
   * ② 缓存的 open_id 走平台 ID 转换（不传 feishuClientId，平台兜底妙搭应用视角）；
   * ③ 两者都没有 → 明确报错，不猜测、不按姓名发。
   * 所有解析出的 userId 再经平台 SDK listUsersByIds 回查真实姓名，
   * 与名册姓名严格一致才算通过；冲突一律不给 userId。
   */
  async resolvePeople(
    targets: NotifyTarget[],
  ): Promise<Map<string, RecipientResolution>> {
    const unique = new Map<string, NotifyTarget>();
    targets.forEach((target: NotifyTarget) => {
      if (!unique.has(target.personKey)) unique.set(target.personKey, target);
    });

    const resolved = new Map<string, RecipientResolution>();
    const list = Array.from(unique.values());
    const openIdToKeys = new Map<string, string[]>();

    list.forEach((target: NotifyTarget) => {
      if (target.miaodaUserId) {
        resolved.set(target.personKey, {
          userId: target.miaodaUserId,
          error: null,
        });
        return;
      }
      if (target.openId) {
        const keys = openIdToKeys.get(target.openId) ?? [];
        keys.push(target.personKey);
        openIdToKeys.set(target.openId, keys);
        return;
      }
      resolved.set(target.personKey, {
        userId: null,
        error: target.email
          ? IDENTITY_NOT_MAPPED_MESSAGE
          : 'MISSING_EMAIL 名册缺少企业邮箱',
      });
    });

    if (openIdToKeys.size > 0) {
      await this.resolveByOpenIds(openIdToKeys, resolved);
    }

    await this.confirmNames(unique, resolved);
    return resolved;
  }

  /** 逐人调用插件，返回值只认 output.success，不虚报成功 */
  async sendCard(
    recipientId: string,
    body: string,
    formUrl: string,
  ): Promise<CardSendResult> {
    try {
      const output: unknown = await this.capabilityService
        .load(PLUGIN_INSTANCE_ID)
        .call(PLUGIN_ACTION_KEY, {
          recipient: recipientId,
          body,
          formUrl,
        });
      const result=narrowSendOutput(output);
      return {...result, unknown:!result.ok && (output as {success?:unknown}|null)?.success!==false};
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `插件发送失败 recipientId=${recipientId} ${detail}`,
        error instanceof Error ? error.stack : undefined,
      );
      return {
        ok: false,
        unknown:true,
        error:'消息通道异常，送达结果未知，请人工核对',
      };
    }
  }

  /**
   * 仅发给当前登录者本人：收件人强制取请求上下文 userId，
   * 不接收任何自定义收件人，不创建作业、不落库。
   * 空表单兜底测试内容与固定应用地址。
   */
  async sendSelfTest(
    dto: SelfTestNotifyRequest,
    userId: string,
    userName: string,
  ): Promise<SelfTestNotifyResponse> {
    const fallbackDueAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const dueAt = dto.dueAt ? this.parseDueAt(dto.dueAt) : fallbackDueAt;
    const priority: AssignmentPriority = dto.priority ?? 'medium';
    const body = buildNotifyBody({
      title: dto.title?.trim() || '【测试】作业中心通知测试',
      period: dto.period?.trim() || '测试期次',
      dueAt,
      priority,
    });
    const formUrl = dto.formLink?.trim() || APP_HOME_URL;

    const result = await this.sendCard(userId, body, formUrl);
    return {
      success: result.ok,
      recipientId: userId,
      recipientName: userName,
      error: result.error,
      body,
      formUrl,
    };
  }

  private parseDueAt(value: string): Date {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      throw new Error('截止时间格式不正确');
    }
    return date;
  }

  /**
   * 平台 SDK 回查真实姓名：妙搭 userId → listUsersByIds，
   * 姓名与名册严格不一致（或查无此人）时撤销 userId，禁止发送。
   */
  private async confirmNames(
    targets: Map<string, NotifyTarget>,
    resolved: Map<string, RecipientResolution>,
  ): Promise<void> {
    const userIds = Array.from(
      new Set(
        Array.from(resolved.values())
          .map((item: RecipientResolution) => item.userId)
          .filter((id): id is string => Boolean(id)),
      ),
    );
    if (userIds.length === 0) return;

    const nameByUserId = new Map<string, string>();
    for (let index = 0; index < userIds.length; index += LIST_USERS_BATCH) {
      const batch = userIds.slice(index, index + LIST_USERS_BATCH);
      try {
        const users = await this.authNPaas.listUsersByIds(batch);
        users.forEach((user, userIndex: number) => {
          const id = batch[userIndex];
          const name = user?.name?.zh_cn ?? user?.name?.en_us ?? '';
          if (id && name && user?.miaodaUserID===id) nameByUserId.set(id, name);
        });
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        this.logger.warn(`listUsersByIds 回查姓名失败 ${detail}`);
        batch.forEach((id: string) => {
          resolved.forEach((item: RecipientResolution, personKey: string) => {
            if (item.userId === id) {
              resolved.set(personKey, {
                userId: null,
                error: `RECIPIENT_RESOLVE_FAILED 平台姓名回查异常：${detail}`,
              });
            }
          });
        });
        return;
      }
    }

    targets.forEach((target: NotifyTarget, personKey: string) => {
      const item = resolved.get(personKey);
      if (!item?.userId) return;
      const realName = nameByUserId.get(item.userId);
      if (!realName) {
        resolved.set(personKey, {
          userId: null,
          error: 'RECIPIENT_NOT_FOUND 妙搭用户ID回查不到有效账号',
        });
        return;
      }
      if (realName !== target.name) {
        const aliasMatched =
          target.miaodaUserId !== null &&
          VERIFIED_NAME_ALIASES.get(target.name) === realName;
        if (aliasMatched) return;
        resolved.set(personKey, {
          userId: null,
          error: `RECIPIENT_NAME_MISMATCH 平台姓名「${realName}」与名册姓名「${target.name}」不一致`,
        });
      }
    });
  }

  private async resolveByOpenIds(
    openIdToKeys: Map<string, string[]>,
    resolved: Map<string, RecipientResolution>,
  ): Promise<void> {
    const openIds = Array.from(openIdToKeys.keys());
    for (let index = 0; index < openIds.length; index += OPEN_ID_CONVERT_BATCH) {
      const batch = openIds.slice(index, index + OPEN_ID_CONVERT_BATCH);
      let mapped: (string | null)[];
      try {
        mapped = await this.authNPaas.getBatchMiaodaUserIdsByOpenIds(batch);
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        this.logger.warn(`open_id 转换妙搭用户失败 ${detail}`);
        batch.forEach((openId: string) => {
          openIdToKeys.get(openId)?.forEach((personKey: string) => {
            resolved.set(personKey, {
              userId: null,
              error: `RECIPIENT_RESOLVE_FAILED 平台ID转换异常：${detail}`,
            });
          });
        });
        continue;
      }

      batch.forEach((openId: string, batchIndex: number) => {
        const userId = mapped[batchIndex];
        const personKeys = openIdToKeys.get(openId) ?? [];
        personKeys.forEach((personKey: string) => {
          resolved.set(
            personKey,
            userId
              ? { userId, error: null }
              : {
                  userId: null,
                  error:
                    'RECIPIENT_NOT_FOUND open_id 未转换到妙搭用户（可能跨应用签发或账号已离职）',
                },
          );
        });
      });
    }
  }
}
