// andesite api server w/ port 3001
import 'dotenv/config';
import { createApp } from './app.js';
import { getPool } from './config/db.js';

// fail fast if db is unconnected
try {
    await getPool().query('SELECT 1');
} catch (e) {
    console.error("db unavailable.", e.message);
    process.exit(1);
}

const port = Number(process.env.PORT ?? 3001);
createApp().listen(port, () => {
  console.log(`Andesite api listening on http://localhost:${port}`);
});

