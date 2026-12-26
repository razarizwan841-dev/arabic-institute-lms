// Daily Cron Job Runner (API_CONTRACT.md section 8 & WORKFLOW.md section 8)
import { runGraceReminders } from './graceReminders.js';
import { runPendingAlerts } from './pendingAlerts.js';
import { runBackupCheck } from './backupCheck.js';
import { syncRecordings } from './syncRecordings.js';

function jobErrorMessage(err) {
  if (err && typeof err === 'object' && typeof err.message === 'string' && err.message) {
    return err.message;
  }
  return String(err);
}

async function runJobStep(name, fn) {
  try {
    const value = await fn();
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return { ok: true, ...value };
    }
    return { ok: true, value };
  } catch (err) {
    const message = jobErrorMessage(err);
    console.error(`[DAILY JOB] ${name} failed:`, message);
    return { ok: false, error: message };
  }
}

async function executeDailyJob(deps = {}) {
  console.log('[DAILY JOB] Executing scheduled daily tasks...');

  const reminders = await runJobStep('graceReminders', deps.runGraceReminders || runGraceReminders);
  const alerts = await runJobStep('pendingAlerts', deps.runPendingAlerts || runPendingAlerts);
  const backup = await runJobStep('backupCheck', deps.runBackupCheck || runBackupCheck);
  const recordings = await runJobStep('syncRecordings', deps.syncRecordings || syncRecordings);

  const summary = {
    executedAt: new Date().toISOString(),
    reminders,
    alerts,
    backup,
    recordings
  };

  const failed = [reminders, alerts, backup, recordings].filter((r) => !r.ok).length;
  if (failed > 0) {
    console.warn(`[DAILY JOB] Completed with ${failed} failed step(s):`, JSON.stringify(summary));
  } else {
    console.log('[DAILY JOB] Completed successfully:', JSON.stringify(summary));
  }
  return summary;
}

export {
  executeDailyJob,
  runJobStep
};
