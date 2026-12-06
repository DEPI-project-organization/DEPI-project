import { getHealthStatus } from '../services/health.service.js';

export async function healthCheck(_req, res, next) {
  try {
    const health = await getHealthStatus();

    if (health.status !== 'ok') {
      return res.status(503).json(health);
    }

    return res.status(200).json(health);
  } catch (error) {
    return next(error);
  }
}
