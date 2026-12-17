# 作业中心

作业发布、外链填报确认和飞书催报工作台。开发技术栈为 React、NestJS 和 PostgreSQL。

## 本地预览

需要 Node.js 22.18 或更高版本和 npm。

```bash
npm ci
npm run preview:local
```

打开终端显示的地址。顶部可切换虚构账号，消息仅模拟发送。本地预览数据保存在 `.local`，与妙搭数据分开。

```bash
npm test                 # 业务集成测试
npm run test:browser     # Chrome 页面流程测试
npm run type:check
npm run build:prod
```

## 回到妙搭

此项目仍使用妙搭登录、通讯录和官方飞书机器人插件。迁移时请以目标环境的应用配置、数据库和现有数据为准，先在测试环境验证。

1. 备份目标数据库，暂停旧版 `assignment_reminder_scan` 定时任务，等待进行中的发送完成。
2. 在应用数据库执行 `server/database/migrations/assignment-reminders.sql`，再执行 `server/database/migrations/import-legacy-reminders.sql`。第二步保留旧表，迁移旧催报批次。已经过时的旧计划不会补发。
3. 将源码合并至妙搭应用，保留目标环境的 `.spark`、应用身份和插件实例配置。对于已经绑定的实例，保留原来的 `server/capabilities/send_feishu_msg_1.json` 配置。首次部署时验证机器人可用，必要时执行 `npm run miaoda:plugins`。
   对于已人工核验的通讯录姓名别名，可在妙搭环境变量 ASSIGNMENT_VERIFIED_ALIASES 中以 JSON 对象配置；源码不包含真实姓名映射。
4. 确认平台定时任务 `assignment_reminder_scan` 已绑定新版本并定期触发。它负责处理已配置的计划以及异常批次恢复。没有平台定时触发时，定时催报不会执行。
5. 在测试环境验证真实身份匹配、作业详情链接、逐人通知、结束和重新开启，再恢复定时任务。

已有作业默认保留原优先级作为手动设置，新作业默认自动推荐。首次通知和定时催报默认关闭。历史提醒数据保留，迁移本身不发送消息。由于无法读取目标环境的数据和配置，实际切换前需要在该环境验证迁移与自动化执行。

站内“已填报”仅表示本人确认，系统不会核验外部表单。消息结果未知时不会自动重发，请先核对送达情况。
