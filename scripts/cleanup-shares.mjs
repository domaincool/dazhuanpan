import pg from 'pg';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is required.');

const pool = new pg.Pool({ connectionString, max: 1 });
try {
  const result = await pool.query('DELETE FROM wheel_shares WHERE expires_at < now()');
  console.log(`Deleted ${result.rowCount ?? 0} expired share(s).`);
} finally {
  await pool.end();
}
