// andesite api server w/ port 3001
import 'dotenv/config';
import { createApp } from './app.js';
import { getPool } from './config/db.js';
import { logger } from '../utils/logger.js';

// fail fast if db is unconnected
try {
    await getPool().query('SELECT 1');
} catch (e) {
    logger.error('Database unavailable during startup', e);
    process.exit(1);
}

const port = Number(process.env.PORT ?? 3001);
createApp().listen(port, () => {
  logger.info('Andesite API listening', { url: `http://localhost:${port}` });
});

