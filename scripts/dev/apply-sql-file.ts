import fs from 'node:fs/promises'
import path from 'node:path'

import { queryDb } from '@/lib/mariadb'

function parseDotEnv(contents: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue

    const eq = line.indexOf('=')
    if (eq < 0) continue

    const key = line.slice(0, eq).trim()
    let value = line.slice(eq + 1).trim()

    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }

    out[key] = value
  }

  return out
}

async function loadEnvFromNextRoot() {
  // Next.js loads .env automatically, but this standalone script does not.
  const envPath = path.resolve(process.cwd(), '.env')
  try {
    const raw = await fs.readFile(envPath, 'utf8')
    const parsed = parseDotEnv(raw)
    for (const [k, v] of Object.entries(parsed)) {
      if (process.env[k] === undefined) process.env[k] = v
    }
  } catch {
    // Ignore missing .env
  }
}

function stripFullLineComments(sql: string): string {
  return sql
    .split(/\r?\n/)
    .filter((line) => {
      const t = line.trim()
      return !(t.startsWith('--') || t.startsWith('#'))
    })
    .join('\n')
}

function splitStatements(sql: string): string[] {
  // Supports DELIMITER switching (e.g. DELIMITER $$ ... END$$ DELIMITER ;)
  let delimiter = ';'
  let buffer = ''
  const statements: string[] = []

  const lines = sql.split(/\r?\n/)
  for (const line of lines) {
    const trimmed = line.trim()
    const m = /^DELIMITER\s+(.+)$/i.exec(trimmed)
    if (m) {
      delimiter = m[1].trim()
      continue
    }

    buffer += line + '\n'

    const bufTrimEnd = buffer.trimEnd()
    if (delimiter && bufTrimEnd.endsWith(delimiter)) {
      const stmt = bufTrimEnd.slice(0, bufTrimEnd.length - delimiter.length).trim()
      if (stmt.length > 0) statements.push(stmt)
      buffer = ''
    }
  }

  const leftover = buffer.trim()
  if (leftover.length > 0) statements.push(leftover)

  return statements
}

async function main() {
  await loadEnvFromNextRoot()

  const relOrAbs = process.argv[2]
  if (!relOrAbs) {
    console.error('Usage: tsx scripts/dev/apply-sql-file.ts <path-to-sql-file>')
    process.exit(1)
  }

  const sqlPath = path.resolve(process.cwd(), relOrAbs)
  const raw = await fs.readFile(sqlPath, 'utf8')
  const cleaned = stripFullLineComments(raw)
  const statements = splitStatements(cleaned)

  if (statements.length === 0) {
    console.log('No SQL statements found.')
    return
  }

  console.log(`Applying ${statements.length} statement(s) from ${path.relative(process.cwd(), sqlPath)}...`)
  for (let i = 0; i < statements.length; i++) {
    const stmt = statements[i]
    try {
      await queryDb(stmt)
    } catch (err) {
      console.error(`Failed on statement #${i + 1}:`) // keep output short
      console.error(stmt.slice(0, 500) + (stmt.length > 500 ? '...' : ''))
      throw err
    }
  }

  console.log('Done.')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
