// Main Server Entrypoint
import app from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { envConfig } from './config/env.js';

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

function formatProcessError(err) {
  const isProd = envConfig.NODE_ENV === 'production';
  if (err && typeof err === 'object') {
    const message = err.message || String(err);
    const stack = !isProd && err.stack ? err.stack : undefined;
    return { message, ...(stack ? { stack } : {}) };
  }
  return { message: String(err) };
}

// Graceful shutdown
async function gracefulShutdown(signal, exitCode = 0) {
  console.log(`\n[SERVER] Received ${signal}. Closing gracefully...`);
  if (server) {
    server.close(async () => {
      try {
        await disconnectDB();
      } catch (err) {
        const info = formatProcessError(err);
        console.error('[SERVER] Error during DB disconnect:', info.message);
        if (info.stack) console.error(info.stack);
      }
      console.log('[SERVER] Closed all connections. Exiting process.');
      process.exit(exitCode);
    });
  } else {
    process.exit(exitCode);
  }
}

process.on('SIGINT', () => gracefulShutdown('SIGINT', 0));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM', 0));

process.on('unhandledRejection', (reason) => {
  const info = formatProcessError(reason);
  console.error('[PROCESS] Unhandled Rejection:', info.message);
  if (info.stack) console.error(info.stack);
  // Do not crash the process; request/response behavior stays the same.
});

process.on('uncaughtException', (err) => {
  const info = formatProcessError(err);
  console.error('[PROCESS] Uncaught Exception:', info.message);
  if (info.stack) console.error(info.stack);
  // State may be corrupted after an uncaught exception; shut down and let process manager restart.
  void gracefulShutdown('uncaughtException', 1);
});

if (process.env.NODE_ENV !== 'test') {
  startServer();
}

export { startServer };
