// Database Index Synchronization Script (TECHNICAL_STANDARDS.md section 4)
const { connectDB, disconnectDB } = require('../config/db');
const { envConfig } = require('../config/env');
const models = require('../models');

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

if (require.main === module) {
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

module.exports = syncAllIndexes;
