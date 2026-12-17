import { ReminderService } from './reminder.service';
import { RemindersController, ReminderAutomation } from './reminders.controller';
import { Module } from '@nestjs/common';

import { AssignmentCompletionService } from './assignment-completion.service';
import { AssignmentFilledService } from './assignment-filled.service';
import { AssignmentRecipientService } from './assignment-recipient.service';
import { AssignmentSubmissionController } from './assignment-submission.controller';
import { AssignmentSubmissionService } from './assignment-submission.service';
import { AssignmentsController } from './assignments.controller';
import { AssignmentsService } from './assignments.service';
import { PluginNotifyService } from './plugin-notify.service';
import { MeController } from './me.controller';
import { NotifyController } from './notify.controller';
import { RosterController } from './roster.controller';

@Module({
  // 站内填报 controller 含 completion-overview / my 等静态路由，必须排在旧动态 :id 之前
  controllers: [
    AssignmentSubmissionController,
    MeController, RemindersController,
    AssignmentsController,
    RosterController,
    NotifyController,
  ],
  providers: [
    AssignmentsService, ReminderService, ReminderAutomation,
    PluginNotifyService,
    AssignmentCompletionService,
    AssignmentFilledService,
    AssignmentRecipientService,
    AssignmentSubmissionService,
  ],
})
export class AssignmentsModule {}
