This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Authentication

This project uses Auth.js / NextAuth. You must set a secret:

- `AUTH_SECRET` (required)

On Vercel, also set:

- `AUTH_URL` to your deployment URL (e.g. `https://your-project.vercel.app` or your custom domain)

## Database

This app uses Prisma with MySQL/MariaDB (no SQLite).

### Local development note (pool timeouts)

The dashboard loads multiple server actions in parallel, and some of those actions also run parallel DB queries. If your DB pool is configured with `DB_CONNECTION_LIMIT=1`, you may see errors like:

- `pool timeout: failed to retrieve a connection from pool`

For local dev, set `DB_CONNECTION_LIMIT` to a value > 1 (for example `5`) and consider increasing `DB_ACQUIRE_TIMEOUT_MS` if you have a slow local DB.

### Connect to DigitalOcean Managed MySQL securely

1. Create a `.env.local` (local dev) or set environment variables in your hosting provider.
2. Set these variables:

- `REMOTE_DATABASE_URL` in the form `mysql://USER:PASSWORD@HOST:PORT/DATABASE` (recommended)
- `DB_CA_CERT` (recommended) **or** `DB_CA_CERT_PATH`

Alternatively (common with AWS RDS), you can provide split variables:

- `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`

If `REMOTE_DATABASE_URL` is not set, the app will build it from the split variables.

DigitalOcean Managed MySQL requires TLS. This project is configured to **verify** the server certificate by default, so you must provide the cluster CA certificate (from the DigitalOcean DB page).

Example:

- `REMOTE_DATABASE_URL="mysql://doadmin:YOUR_PASSWORD@YOUR_DB_HOST:25060/defaultdb"`
- `DB_CA_CERT="-----BEGIN CERTIFICATE-----\n...\n-----END CERTIFICATE-----"`

Notes:

- If your password contains special characters, URL-encode them in `REMOTE_DATABASE_URL`.
- Avoid `ALLOW_INSECURE_DB_SSL=true` except for local debugging; it disables certificate verification.

AWS RDS note:

- Prefer TLS with verification: download the AWS RDS CA certificate bundle and set it as `DB_CA_CERT` (or mount it and use `DB_CA_CERT_PATH`).
- If you don’t set `DB_CA_CERT`, the app will still use TLS and validate using Node’s default trust store (works in many environments, but not all managed DB providers).

### Deploy on Vercel (with DigitalOcean MySQL)

In Vercel, you should use environment variables (not files) for DB credentials and the CA cert.

1. Go to **Vercel → Project → Settings → Environment Variables**
2. Add these for the **Production** environment (and optionally Preview):

- `REMOTE_DATABASE_URL` = `mysql://USER:PASSWORD@HOST:25060/DATABASE`
- `DB_CA_CERT` = your DigitalOcean CA certificate

For `DB_CA_CERT` on Vercel, paste it as a single value using `\n` for newlines (this project converts `\n` to real newlines at runtime).

Security / networking note:

- DigitalOcean Managed Databases can restrict inbound connections by source IP, but Vercel does not provide stable egress IPs for Serverless Functions. If you enable strict IP allow-listing, Vercel traffic may be blocked.
- If you can’t allow-list, rely on TLS (enabled here), strong credentials, least-privilege DB users, and regular password rotation.

Serverless connection note:

- Vercel Serverless Functions may scale horizontally, which can increase concurrent DB connections. Keep `connectionLimit` conservative (already set in the adapter config) and monitor connection usage on the DigitalOcean database.

## Walkthrough: DigitalOcean MySQL → Vercel

### 1) Get the connection details from DigitalOcean

In your DigitalOcean database cluster page, collect:

- **Host** (looks like `*.db.ondigitalocean.com`)
- **Port** (often `25060` for managed MySQL)
- **Database name** (often `defaultdb`)
- **Username** (often `doadmin`)
- **Password** (reset/rotate if needed)
- **CA certificate** (download/copy it; this app uses it to verify TLS)

### 2) Create the Vercel environment variables

In **Vercel → Project → Settings → Environment Variables**, add:

- `REMOTE_DATABASE_URL` = `mysql://USER:PASSWORD@HOST:PORT/DATABASE`
- `DB_CA_CERT` = your DigitalOcean CA certificate (use `\n` newlines)

Example:

- `REMOTE_DATABASE_URL=mysql://doadmin:YOUR_URL_ENCODED_PASSWORD@YOUR_DB_HOST:25060/defaultdb`
- `DB_CA_CERT=-----BEGIN CERTIFICATE-----\n...\n-----END CERTIFICATE-----`

If your password contains special characters (like `@`, `:` or `/`), URL-encode it before putting it into the URL.

## Walkthrough: AWS RDS MySQL → Vercel

1. Ensure your RDS instance is reachable from Vercel:

- Vercel Serverless Functions do not have fixed egress IPs, so strict IP allow-listing is not practical.
- If your RDS is in a private VPC only, Vercel cannot reach it directly. The simplest option is to make RDS **publicly accessible** and lock it down with strong credentials, least-privilege users, and TLS.

2. Set Vercel environment variables (Production):

- Either set `REMOTE_DATABASE_URL` (recommended) or set `DB_HOST/DB_PORT/DB_DATABASE/DB_USERNAME/DB_PASSWORD`
- Set `DB_CA_CERT` to the AWS RDS CA cert bundle/cert you’re using

3. Apply Prisma schema to the RDS database from your local machine/CI:

```bash
npx prisma generate
npx prisma migrate deploy
```

4. Verify after deploy:

- `https://YOUR_VERCEL_DOMAIN/api/health/db`

### 3) Apply the database schema (migrations)

Vercel is not the best place to run migrations automatically. Run migrations from your local machine (or a CI job) against the DigitalOcean DB:

1. Create a local `.env`/`.env.local` with the same `REMOTE_DATABASE_URL` and `DB_CA_CERT`.
2. Run Prisma against the MySQL schema:

```bash
npx prisma generate
npx prisma migrate deploy
```

If you don’t have migrations yet (or you want Prisma to sync schema directly), you can use:

```bash
npx prisma db push
```

### 4) Verify the connection after deploy

After deploying to Vercel, hit this endpoint:

- `https://YOUR_VERCEL_DOMAIN/api/health/db`

Expected response:

- `{ ok: true, db: "mysql", ... }`

If it fails, the response will include `DB_CONNECTION_FAILED` and an error message (without printing secrets).

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
