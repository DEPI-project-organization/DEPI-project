import { createApp } from './app.js';
import { env } from './config/env.js';
import { checkDatabaseConnection, closePool } from './config/database.js';
import { expirePendingBookings } from './services/bookings.service.js';

async function start() {
  try {
    await checkDatabaseConnection();
    console.log('Database connection established.');
  } catch (error) {
    console.error('Could not connect to the database:', error.message);
    process.exit(1);
  }

  await expirePendingBookings().catch(() => {});

  const app = createApp();

  const server = app.listen(env.port, () => {
    console.log(`Server running on http://localhost:${env.port}`);
    console.log(`API base URL: http://localhost:${env.port}/api`);
  });

  const expiryInterval = setInterval(() => {
    expirePendingBookings().catch(() => {});
  }, 60 * 60 * 1000);

  async function shutdown(signal) {
    console.log(`${signal} received. Shutting down gracefully...`);
    clearInterval(expiryInterval);
    server.close(async () => {
      await closePool();
      process.exit(0);
    });

    setTimeout(() => process.exit(1), 10000).unref();
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((error) => {
  console.error('Failed to start server:', error.message);
  process.exit(1);
});
