// ---- plugin:send_feishu_msg_1 ----
// ============================================================
// 插件 send_feishu_msg_1 (发送飞书消息) 的类型定义
// 由 get_plugin_ai_json 自动生成
// ============================================================

export type SendFeishuMsgOneInput = {
  /** 作业名称、期次、优先级、截止时间（北京时间） */
  body: string;
  /** 本期在线填报链接 */
  formUrl: string;
  /** 单个填报人的飞书账号 */
  recipient: string;
};

/**
 * const input: SendFeishuMsgOneInput = { body, formUrl, recipient };
 * capabilityClient.load('send_feishu_msg_1').call<SendFeishuMsgOneOutput>('send_feishu_message', input)
 * 直接返回此类型，无 .data 包装，直接解构使用：
 * const { success } = result;
 * 返回值形如：
 *   {"success":false}
 */
export type SendFeishuMsgOneOutput = {
  success: boolean;
};
// ---- end:send_feishu_msg_1 ----