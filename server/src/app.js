import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import apiRoutes from './routes/index.js';
import logger from './middleware/logger.js';
import notFound from './middleware/notFound.js';
import errorHandler from './middleware/errorHandler.js';
import { UPLOADS_DIR } from './middleware/upload.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');

  app.set('trust proxy', 1);

  app.use(
    cors({
      origin: env.clientUrl,
      credentials: true,
      allowedHeaders: ['Authorization', 'Content-Type'],
      methods: ['GET', 'HEAD', 'POST', 'PATCH', 'DELETE'],
    })
  );
  app.use(express.json());
  app.use(logger);

  app.use('/uploads', express.static(UPLOADS_DIR, { fallthrough: false, dotfiles: 'deny' }));
  app.use('/api', apiRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
