/**
 * Storage abstraction — local filesystem (dev) or S3-compatible object storage
 * (DigitalOcean Spaces, AWS S3, Cloudflare R2, etc.) for production.
 *
 * Required env vars when using object storage:
 *   STORAGE_ENDPOINT    e.g. https://nyc3.digitaloceanspaces.com
 *   STORAGE_REGION      e.g. nyc3
 *   STORAGE_BUCKET      bucket name
 *   STORAGE_ACCESS_KEY  access key id
 *   STORAGE_SECRET_KEY  secret access key
 *   STORAGE_CDN_URL     (optional) CDN base URL, e.g. https://mybucket.nyc3.cdn.digitaloceanspaces.com
 *                       Defaults to https://<bucket>.<endpoint-host>
 *
 * When STORAGE_ENDPOINT is not set the file is written to public/<folder>/<filename>
 * and the returned URL is /<folder>/<filename> (for local dev only).
 */

import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3'
import { promises as fs } from 'node:fs'
import path from 'node:path'

export type StorageFolder = 'uploads/products' | 'uploads/product-variations' | 'logos'

function getS3Client(): S3Client {
  const endpoint = process.env.STORAGE_ENDPOINT!
  const region = process.env.STORAGE_REGION ?? 'us-east-1'
  const accessKeyId = process.env.STORAGE_ACCESS_KEY!
  const secretAccessKey = process.env.STORAGE_SECRET_KEY!

  return new S3Client({
    endpoint,
    region,
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: false, // DO Spaces uses virtual-hosted-style
  })
}

function getPublicUrl(bucket: string, folder: StorageFolder, filename: string): string {
  const cdnBase = process.env.STORAGE_CDN_URL
  if (cdnBase) return `${cdnBase.replace(/\/$/, '')}/${folder}/${filename}`

  const endpoint = process.env.STORAGE_ENDPOINT!
  const endpointUrl = new URL(endpoint)
  return `https://${bucket}.${endpointUrl.host}/${folder}/${filename}`
}

/**
 * Upload a file buffer and return its publicly accessible URL.
 */
export async function uploadFile(
  buffer: Buffer,
  filename: string,
  folder: StorageFolder,
  mimeType: string
): Promise<string> {
  const endpoint = process.env.STORAGE_ENDPOINT

  if (endpoint) {
    // --- Object storage path ---
    const bucket = process.env.STORAGE_BUCKET!
    const key = `${folder}/${filename}`

    const client = getS3Client()
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: buffer,
        ContentType: mimeType,
        ACL: 'public-read',
      })
    )

    return getPublicUrl(bucket, folder, filename)
  }

  // --- Local filesystem fallback (dev only) ---
  const dir = path.join(process.cwd(), 'public', folder)
  await fs.mkdir(dir, { recursive: true })
  await fs.writeFile(path.join(dir, filename), buffer)
  return `/${folder}/${filename}`
}

/**
 * Delete a previously uploaded file by its public URL.
 * Silently succeeds if the URL doesn't match the configured bucket.
 */
export async function deleteFile(publicUrl: string): Promise<void> {
  const endpoint = process.env.STORAGE_ENDPOINT
  if (!endpoint) {
    // Local dev: derive path from URL
    try {
      const urlPath = new URL(publicUrl, 'http://localhost').pathname
      const absPath = path.join(process.cwd(), 'public', urlPath)
      await fs.unlink(absPath)
    } catch {
      // best-effort
    }
    return
  }

  const bucket = process.env.STORAGE_BUCKET!
  const cdnBase = process.env.STORAGE_CDN_URL
  const endpointUrl = new URL(endpoint)
  const baseUrl = cdnBase
    ? cdnBase.replace(/\/$/, '')
    : `https://${bucket}.${endpointUrl.host}`

  if (!publicUrl.startsWith(baseUrl)) return

  const key = publicUrl.slice(baseUrl.length + 1) // strip leading "/"
  const client = getS3Client()
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }))
}
