// Database Index Synchronization Script (TECHNICAL_STANDARDS.md section 4)
import { pathToFileURL } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { envConfig } from '../config/env.js';
import * as models from '../models/index.js';

async function syncAllIndexes() {
  console.log('[INDEXES] Starting database index synchronization...');
  await connectDB(envConfig.MONGODB_URI);

  const modelNames = Object.keys(models);
  for (const name of modelNames) {
    const Model = models[name];
    if (Model && typeof Model.syncIndexes === 'function') {
      try {
        await Model.syncIndexes();
        console.log(`[INDEXES] Synced indexes for model: ${name}`);
      } catch (err) {
        console.error(`[INDEXES ERROR] Failed to sync indexes for ${name}: ${err.message}`);
      }
    }
  }

  console.log('[INDEXES] All model indexes synchronized successfully.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  syncAllIndexes()
    .then(async () => {
      await disconnectDB();
      process.exit(0);
    })
    .catch((err) => {
      console.error('[INDEXES FATAL]', err);
      process.exit(1);
    });
}

export default syncAllIndexes;
