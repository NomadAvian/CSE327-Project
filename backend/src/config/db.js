import mysql from 'mysql2/promise';
let pool = null;

// createPool = synchronous function
// pool.query() = returns a promise (async)
export function getPool(){
    if (!pool) {
        pool = mysql.createPool({
              host: process.env.DB_HOST ?? '127.0.0.1',
              port: Number(process.env.DB_PORT ?? 3306),
              user: process.env.DB_USER ?? 'andesite',
              password: process.env.DB_PASSWORD ?? '',
              database: process.env.DB_NAME ?? 'andesite',
              waitForConnections: true,
              connectionLimit: 5,
              queueLimit: 20,
        });
    }
    return pool;
}
