import { defineConfig, env } from '@prisma/config'

import { config as loadDotEnv } from 'dotenv'

import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

function parseBool(value: string | undefined): boolean {
  if (!value) return false
  return ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase())
}

function buildMysqlUrl(opts: {
  host: string
  port?: string
  database: string
  username: string
  password?: string
}): string {
  const encodedUser = encodeURIComponent(opts.username)
  const encodedPassword = opts.password ? encodeURIComponent(opts.password) : ''
  const auth = encodedPassword ? `${encodedUser}:${encodedPassword}` : encodedUser
  const portPart = opts.port ? `:${opts.port}` : ''
  return `mysql://${auth}@${opts.host}${portPart}/${opts.database}`
}

function resolveDatabaseUrl(): string {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL

  const useRemote = parseBool(process.env.USE_REMOTE_DB)
  if (useRemote && process.env.REMOTE_DATABASE_URL) return process.env.REMOTE_DATABASE_URL

  const host = process.env.DB_HOST
  const port = process.env.DB_PORT
  const database = process.env.DB_DATABASE
  const username = process.env.DB_USERNAME
  const password = process.env.DB_PASSWORD

  if (host && database && username) {
    return buildMysqlUrl({ host, port, database, username, password })
  }

  // Fall back to Prisma's env helper for a clearer error message if present,
  // otherwise throw our own actionable error.
  try {
    return env('DATABASE_URL')
  } catch {
    throw new Error(
      [
        'Missing DATABASE_URL for Prisma.',
        'Provide DATABASE_URL, or set USE_REMOTE_DB=true with REMOTE_DATABASE_URL, or define DB_HOST/DB_PORT/DB_DATABASE/DB_USERNAME/DB_PASSWORD in an env file Prisma loads.',
        'This project currently loads env from the workspace root (../.env) and from nextjs_pos/.env(.local).',
      ].join(' '),
    )
  }
}

// Load env in a predictable order:
// 1) workspace root (../.env, ../.env.local)
// 2) project-local (./.env, ./ .env.local) which can override root
loadDotEnv({ path: path.resolve(__dirname, '..', '.env') })
loadDotEnv({ path: path.resolve(__dirname, '..', '.env.local'), override: false })
loadDotEnv({ path: path.resolve(__dirname, '.env'), override: true })
loadDotEnv({ path: path.resolve(__dirname, '.env.local'), override: true })

const databaseUrl = resolveDatabaseUrl()

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: {
    url: databaseUrl,
  },
})
