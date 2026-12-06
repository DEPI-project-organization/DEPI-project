import { checkDatabaseConnection } from '../config/database.js';

export async function getHealthStatus() {
  try {
    await checkDatabaseConnection();
    return {
      status: 'ok',
      database: 'connected',
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    return {
      status: 'error',
      database: 'disconnected',
      timestamp: new Date().toISOString(),
      detail: error.message,
    };
  }
}
