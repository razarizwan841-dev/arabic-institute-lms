// Main Server Entrypoint
const app = require('./app');
const { connectDB, disconnectDB } = require('./config/db');
const { envConfig } = require('./config/env');

const PORT = envConfig.PORT || 5000;

let server;

async function startServer() {
  try {
    await connectDB(envConfig.MONGODB_URI);

    server = app.listen(PORT, () => {
      console.log(`[SERVER] Arabic Institute LMS API running on port ${PORT} [${envConfig.NODE_ENV}]`);
    });
  } catch (error) {
    console.error(`[FATAL] Failed to start server: ${error.message}`);
    process.exit(1);
  }
}

// Graceful shutdown
async function gracefulShutdown(signal) {
  console.log(`\n[SERVER] Received ${signal}. Closing gracefully...`);
  if (server) {
    server.close(async () => {
      await disconnectDB();
      console.log('[SERVER] Closed all connections. Exiting process.');
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

if (process.env.NODE_ENV !== 'test') {
  startServer();
}

module.exports = { startServer };
