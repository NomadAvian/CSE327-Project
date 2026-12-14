// express setup and api mount points
import express from 'express';
import { getPool } from './config/db.js';
import { authRouter } from './routes/auth.js';
import { blogRouter } from './routes/blog.js';
import { vaultsRouter } from './routes/vaults.js';
import { notificationsRouter } from './routes/notifications.js';// by ashik
import { logger } from '../utils/logger.js';

export function createApp(){
    const app = express();
    const pool = getPool(); // get db instance

    app.disable('x-powered-by');
    app.use(express.json({ limit: '1mb' }));

    app.get('/api/health', async (_req, res) => {
      try {
        await pool.query('SELECT 1');
        res.json({ api: 'ok', database: 'connected' });
      } catch {
        res.status(503).json({ api: 'ok', database: 'unavailable' });
      }
    });

    // api routes
    app.use('/api/auth', authRouter);
    app.use('/api/blog', blogRouter);
    app.use('/api/vaults', vaultsRouter);
    app.use('/api/notifications', notificationsRouter); //by ashik


    // no route 404
    app.use((_req, res) => {
        res.status(404).json({error: 'nothing to show'});
    });

    app.use((err, request, res, _next) => {
        const status = err.status ?? 500;
        if (status >= 500) {
          logger.error('Unexpected server error', err, {
            method: request.method,
            path: request.path,
            status,
          });
        }
        res.status(status).json({ error: err.status ? err.message : 'internal error' });
    });

    return app;
}
