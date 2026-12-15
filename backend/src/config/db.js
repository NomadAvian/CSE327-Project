import mysql from 'mysql2/promise';
let pool = null;

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);

// createPool = synchronous function
// pool.query() = returns a promise (async)
export function getPool(){
    if (!pool) {
        const host = process.env.DB_HOST ?? '127.0.0.1';
        pool = mysql.createPool({
              host,
              port: Number(process.env.DB_PORT ?? 3306),
              user: process.env.DB_USER ?? 'andesite',
              password: process.env.DB_PASSWORD ?? '',
              database: process.env.DB_NAME ?? 'andesite',
              waitForConnections: true,
              connectionLimit: 5,
              queueLimit: 20,
              allowPublicKeyRetrieval: LOOPBACK_HOSTS.has(host),
        });
    }
    return pool;
}
