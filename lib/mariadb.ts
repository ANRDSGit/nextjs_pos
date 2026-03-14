import mariadb from 'mariadb'
import fs from 'fs'

const globalForMariaDb = globalThis as unknown as {
  mariadbPool: mariadb.Pool | undefined
}

const readCaCertificate = (): string | null => {
  const inline = process.env.DB_CA_CERT
  if (inline && inline.trim().length > 0) return inline.replace(/\\n/g, '\n')

  const certPath = process.env.DB_CA_CERT_PATH
  if (certPath && certPath.trim().length > 0) return fs.readFileSync(certPath, 'utf8')

  return null
}

const getDatabaseUrl = (): string => {
  const directUrl = process.env.DATABASE_URL || process.env.REMOTE_DATABASE_URL
  if (directUrl && directUrl.trim().length > 0) return directUrl

  const host = process.env.DB_HOST
  const port = process.env.DB_PORT
  const database = process.env.DB_DATABASE
  const username = process.env.DB_USERNAME
  const password = process.env.DB_PASSWORD

  if (!host || !port || !database || !username || password === undefined) {
    throw new Error(
      'Remote DB config missing. Set REMOTE_DATABASE_URL or DB_HOST, DB_PORT, DB_DATABASE, DB_USERNAME, DB_PASSWORD.'
    )
  }

  const encodedUser = encodeURIComponent(username)
  const encodedPassword = encodeURIComponent(password)
  return `mysql://${encodedUser}:${encodedPassword}@${host}:${port}/${database}`
}

function getPool(): mariadb.Pool {
  if (globalForMariaDb.mariadbPool) return globalForMariaDb.mariadbPool

  const connectionString = getDatabaseUrl()
  const url = new URL(connectionString)

  const isLocalHost = ['localhost', '127.0.0.1', '::1'].includes(url.hostname)

  const envDbSsl = process.env.DB_SSL
  const dbSslDisabled = envDbSsl === 'false' || (envDbSsl == null && isLocalHost)
  const allowInsecureSsl = process.env.ALLOW_INSECURE_DB_SSL === 'true'
  const ca = readCaCertificate()

  const connectTimeout = Number(process.env.DB_CONNECT_TIMEOUT_MS ?? 15000)
  const acquireTimeout = Number(process.env.DB_ACQUIRE_TIMEOUT_MS ?? 15000)
  const connectionLimit = Number(process.env.DB_CONNECTION_LIMIT ?? (isLocalHost ? 1 : 5))

  const ssl = dbSslDisabled
    ? undefined
    : allowInsecureSsl
      ? { rejectUnauthorized: false }
      : ca
        ? { ca, rejectUnauthorized: true }
        : { rejectUnauthorized: true }

  const pool = mariadb.createPool({
    host: url.hostname,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    port: Number(url.port || 3306),
    database: url.pathname.slice(1),
    ssl,
    connectionLimit,
    connectTimeout,
    acquireTimeout,
  })

  if (process.env.NODE_ENV !== 'production') globalForMariaDb.mariadbPool = pool

  return pool
}

export async function queryDb<T = unknown>(sql: string, params: unknown[] = []): Promise<T> {
  const pool = getPool()
  return (await pool.query(sql, params as any[])) as T
}
