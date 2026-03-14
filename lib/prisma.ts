import { PrismaClient as MysqlClient } from './prisma-client-mysql'
import type { PrismaClient as MysqlClientType } from './prisma-client-mysql'
import { PrismaMariaDb } from '@prisma/adapter-mariadb'
import fs from 'fs'

const globalForPrisma = globalThis as unknown as {
  prisma: MysqlClientType | undefined
}

const readCaCertificate = (): string | null => {
  const inline = process.env.DB_CA_CERT
  if (inline && inline.trim().length > 0) {
    // Allow storing multiline certs in env vars using \n escapes.
    return inline.replace(/\\n/g, '\n')
  }

  const certPath = process.env.DB_CA_CERT_PATH
  if (certPath && certPath.trim().length > 0) {
    return fs.readFileSync(certPath, 'utf8')
  }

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

  // Allow empty passwords (e.g. DB_PASSWORD="") for local testing.
  if (!host || !port || !database || !username || password === undefined) {
    throw new Error(
      'Remote DB config missing. Set REMOTE_DATABASE_URL or DB_HOST, DB_PORT, DB_DATABASE, DB_USERNAME, DB_PASSWORD.'
    )
  }

  // Encode credentials so special characters don't break the URL.
  const encodedUser = encodeURIComponent(username)
  const encodedPassword = encodeURIComponent(password)
  return `mysql://${encodedUser}:${encodedPassword}@${host}:${port}/${database}`
}

const getClient = () => {
  const connectionString = getDatabaseUrl()

  const url = new URL(connectionString)

  const isLocalHost = ['localhost', '127.0.0.1', '::1'].includes(url.hostname)

  const envDbSsl = process.env.DB_SSL
  // Practical default:
  // - local dev: SSL off unless explicitly enabled
  // - remote DBs: SSL on unless explicitly disabled
  const dbSslDisabled = envDbSsl === 'false' || (envDbSsl == null && isLocalHost)
  const allowInsecureSsl = process.env.ALLOW_INSECURE_DB_SSL === 'true'
  const ca = readCaCertificate()

  const connectTimeout = Number(process.env.DB_CONNECT_TIMEOUT_MS ?? 15000)
  const acquireTimeout = Number(process.env.DB_ACQUIRE_TIMEOUT_MS ?? 15000)
  const connectionLimit = Number(process.env.DB_CONNECTION_LIMIT ?? (isLocalHost ? 1 : 5))

  // Secure-by-default:
  // - If a CA cert is provided, use it.
  // - Otherwise, rely on Node's default trust store (works for many managed DBs).
  // - Allow explicit insecure SSL only when opted in.
  const ssl = dbSslDisabled
    ? false
    : allowInsecureSsl
      ? { rejectUnauthorized: false }
      : ca
        ? { ca, rejectUnauthorized: true }
        : { rejectUnauthorized: true }
  
  const config = {
    host: url.hostname,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    port: Number(url.port || 3306),
    database: url.pathname.slice(1),
    ssl,
    // Required by @prisma/adapter-mariadb: it expects rows as arrays, not objects.
    rowsAsArray: true,
    connectionLimit,
    connectTimeout,
    acquireTimeout
  }

  console.log('Connecting to DB:', {
    mode: isLocalHost ? 'local' : 'remote',
    host: config.host,
    user: config.user,
    port: config.port,
    database: config.database,
    ssl: config.ssl ? 'enabled' : 'disabled',
    connectionLimit: config.connectionLimit,
    connectTimeout: config.connectTimeout,
    acquireTimeout: config.acquireTimeout
  })
  
  const adapter = new PrismaMariaDb(config)
  return new MysqlClient({ adapter })
}

// The generated client schema in this repo is intentionally partial.
// Some tables used by the app (e.g. order histories) are accessed via Prisma at runtime
// but are not present in the generated type surface.
// Widen the type to avoid build-time failures while keeping runtime behavior unchanged.
export const prisma = (globalForPrisma.prisma ?? getClient()) as unknown as MysqlClientType & Record<string, any>

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
