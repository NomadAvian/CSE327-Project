import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDb } from '../main/db/sqlite.js';
import { notesRouter } from './notes.js';

// express setyp and api mount points
// singleton

const app = express();
const port = Number(process.env.PORT ?? 3001);
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(projectRoot, 'dist');

app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_request, response) => {
  try {
    // Notes are stored locally in SQLite; this is the database the API needs.
    getDb().prepare('SELECT 1').get();
    response.json({ api: 'ok', database: 'connected' });
  } catch {
    response.status(503).json({ api: 'ok', database: 'unavailable' });
  }
});

app.use('/api/notes', notesRouter);

// Serve the built frontend from the same origin when a production build exists.
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.use((request, response, next) => {
    if (request.method !== 'GET' || request.path.startsWith('/api')) {
      next();
      return;
    }
    response.sendFile(path.join(distDir, 'index.html'));
  });
}

// Map domain errors from the services to HTTP responses.
app.use((error, _request, response, _next) => {
  if (error?.code === 'TITLE_CONFLICT') {
    response.status(409).json({ error: error.message });
    return;
  }
  if (error?.code === 'INVALID_TITLE') {
    response.status(400).json({ error: error.message });
    return;
  }
  console.error('[api]', error);
  response.status(500).json({ error: 'Internal server error' });
});

// Express 5.3 passes bind errors to the listen callback instead of throwing,
// so check for an error before announcing that the server is up.
app.listen(port, (error) => {
  if (error) {
    if (error.code === 'EADDRINUSE') {
      console.error(
        `[api] port ${port} is already in use. Set PORT in .env to a free port and try again.`,
      );
    } else {
      console.error('[api] failed to start:', error.message);
    }
    process.exit(1);
  }

  console.log(`Andesite API listening on http://localhost:${port}`);
});
