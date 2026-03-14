// @ts-nocheck
import { PrismaClient } from '../lib/prisma-client-mysql'
import { PrismaMariaDb } from '@prisma/adapter-mariadb'
import * as bcrypt from 'bcryptjs'

import fs from 'fs'

const readCaCertificate = (): string | null => {
  const inline = process.env.DB_CA_CERT
  if (inline && inline.trim().length > 0) {
    return inline.replace(/\\n/g, '\n')
  }

  const certPath = process.env.DB_CA_CERT_PATH
  if (certPath && certPath.trim().length > 0) {
    return fs.readFileSync(certPath, 'utf8')
  }

  return null
}

const getDatabaseUrl = (): string => {
  const directUrl = process.env.REMOTE_DATABASE_URL
  if (directUrl && directUrl.trim().length > 0) return directUrl

  const host = process.env.DB_HOST
  const port = process.env.DB_PORT
  const database = process.env.DB_DATABASE
  const username = process.env.DB_USERNAME
  const password = process.env.DB_PASSWORD

  // Allow empty passwords for local testing.
  if (!host || !port || !database || !username || password === undefined) {
    throw new Error(
      'DB config missing. Set REMOTE_DATABASE_URL or DB_HOST, DB_PORT, DB_DATABASE, DB_USERNAME, DB_PASSWORD.'
    )
  }

  const encodedUser = encodeURIComponent(username)
  const encodedPassword = encodeURIComponent(password)
  return `mysql://${encodedUser}:${encodedPassword}@${host}:${port}/${database}`
}

  const connectionString = getDatabaseUrl()

  const url = new URL(connectionString)

  const dbSslDisabled = process.env.DB_SSL === 'false'
  const allowInsecureSsl = process.env.ALLOW_INSECURE_DB_SSL === 'true'
  const ca = readCaCertificate()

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
    port: Number(url.port),
    database: url.pathname.slice(1),
    ssl
  }

  const factory = new PrismaMariaDb(config)
  const prisma = new PrismaClient({ adapter: factory })

async function main() {
  const password = await bcrypt.hash('password', 10)

  const seedSampleUsers = process.env.SEED_SAMPLE_USERS === 'true'

  // 1. Create Roles
  const roles = ['super_admin', 'admin', 'cashier']
  for (const roleName of roles) {
    await prisma.roles.upsert({
      where: { name_guard_name: { name: roleName, guard_name: 'web' } },
      update: {},
      create: {
        name: roleName,
        guard_name: 'web',
        created_at: new Date(),
        updated_at: new Date(),
      },
    })
  }
  
  const adminRole = await prisma.roles.findUnique({ where: { name_guard_name: { name: 'admin', guard_name: 'web' } } })
  const cashierRole = await prisma.roles.findUnique({ where: { name_guard_name: { name: 'cashier', guard_name: 'web' } } })

  if (!adminRole || !cashierRole) throw new Error('Failed to create roles')

  if (!seedSampleUsers) {
    console.log('Seeded roles only (set SEED_SAMPLE_USERS=true to also create demo users).')
    return
  }

  // 2. Create Admin User
  const admin = await prisma.users.upsert({
    where: { email: 'admin@lightpos.io' },
    update: { password, username: 'admin' }, // Ensure password + username are set
    create: {
      name: 'Super Admin',
      email: 'admin@lightpos.io',
      username: 'admin',
      password,
      email_verified_at: new Date(),
      is_active: true,
      created_at: new Date(),
      updated_at: new Date(),
    },
  })

  // 3. Create Cashier User
  const cashier = await prisma.users.upsert({
    where: { email: 'cashier@lightpos.io' },
    update: { password, username: 'cashier' },
    create: {
      name: 'Cashier',
      email: 'cashier@lightpos.io',
      username: 'cashier',
      password,
      email_verified_at: new Date(),
      is_active: true,
      created_at: new Date(),
      updated_at: new Date(),
    },
  })

  // 4. Assign Roles
  // Admin -> admin role
  await prisma.user_roles.upsert({
    where: {
      user_id_role_id: {
        user_id: admin.id,
        role_id: adminRole.id,
      },
    },
    update: {},
    create: {
      user_id: admin.id,
      role_id: adminRole.id,
    },
  })

  // Cashier -> cashier role
  await prisma.user_roles.upsert({
    where: {
      user_id_role_id: {
        user_id: cashier.id,
        role_id: cashierRole.id,
      },
    },
    update: {},
    create: {
      user_id: cashier.id,
      role_id: cashierRole.id,
    },
  })

  console.log('Seeding completed!')
  console.log('Admin: admin@lightpos.io / password')
  console.log('Cashier: cashier@lightpos.io / password')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
