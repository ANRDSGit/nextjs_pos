import fs from 'node:fs'

function loadEnvFromDotenv(dotenvPath = '.env') {
  if (!fs.existsSync(dotenvPath)) return
  const text = fs.readFileSync(dotenvPath, 'utf8')
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue

    const idx = line.indexOf('=')
    if (idx < 0) continue

    const key = line.slice(0, idx).trim()
    let value = line.slice(idx + 1).trim()

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }

    if (!(key in process.env)) process.env[key] = value
  }
}

async function main() {
  loadEnvFromDotenv('.env')

  const { queryDb } = await import('../../lib/mariadb')

  const latest = await queryDb(
    'SELECT id, po_number, supplier_id, status, total_amount FROM tbl_purchase_orders ORDER BY id DESC LIMIT 10'
  )
  console.log('latest purchase orders:', latest)

  const id = Number(process.argv[2] ?? 1)
  const one = await queryDb('SELECT id, po_number FROM tbl_purchase_orders WHERE id = ?', [id])
  console.log(`id=${id}:`, one)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
