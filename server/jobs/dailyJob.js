// Daily Cron Job Runner (API_CONTRACT.md section 8 & WORKFLOW.md section 8)
import { runGraceReminders } from './graceReminders.js';
import { runPendingAlerts } from './pendingAlerts.js';
import { runBackupCheck } from './backupCheck.js';
import { syncRecordings } from './syncRecordings.js';

async function executeDailyJob() {
  console.log('[DAILY JOB] Executing scheduled daily tasks...');

  const reminders = await runGraceReminders();
  const alerts = await runPendingAlerts();
  const backup = await runBackupCheck();
  const recordings = await syncRecordings();

  const summary = {
    executedAt: new Date().toISOString(),
    reminders,
    alerts,
    backup,
    recordings
  };

  console.log('[DAILY JOB] Completed successfully:', JSON.stringify(summary));
  return summary;
}

export {
  executeDailyJob
};
