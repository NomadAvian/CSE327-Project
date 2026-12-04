// express setup and api mount points
import express from 'express';
import {getPool} from './config/db.js';
import { notesRouter } from './routes/notes.js'

export function createApp(){
    const app = express();
    const pool = getPool();

    app.disable('x-powered-by');
    app.use(express.json());

    app.get('/api/health', async (_req, res) => {
      try {
        await pool.query('SELECT 1');
        res.json({ api: 'ok', database: 'connected' });
      } catch {
        res.status(503).json({ api: 'ok', database: 'unavailable' });
      }
    });

    app.use('/api/notes', notesRouter);

    // no route 404
    app.use((_req, res) => {
        res.status(404).json({error: 'nothing to show'});
    });

    app.use((err, _req, res, _next) => {
        console.error(err);
        res.status(500).json({ error: 'internal error' });
    });

    return app;
}
