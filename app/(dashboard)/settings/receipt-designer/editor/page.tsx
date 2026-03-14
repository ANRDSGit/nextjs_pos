'use client'

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import '@grapesjs/studio-sdk/style'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'

import {
  ensureDemoDocumentTemplates,
  getDocumentTemplate,
  listDocumentTemplates,
  saveDocumentTemplate,
  setDefaultDocumentTemplate,
} from '@/app/actions/document-templates'
import type { DocumentTemplateType } from '@/lib/document-templates'

const templateTypeLabels: Record<DocumentTemplateType, string> = {
  invoice: 'Invoice',
  quotation: 'Quotation',
  receipt: 'Receipt',
  purchase_order: 'Purchase Order',
  supplier_return: 'Supplier Return',
  proforma_invoice: 'Proforma Invoice',
}

const allowedTypes: DocumentTemplateType[] = ['invoice', 'quotation', 'receipt', 'proforma_invoice']

type StudioEditorLike = {
  runCommand: (commandId: string, options?: unknown) => Promise<unknown>
  destroy?: () => void
}

type StudioStorageOnSaveArgs = {
  project: unknown
  editor: StudioEditorLike
}

type StudioProjectFileLike = {
  mimeType?: unknown
  content?: unknown
}

type CreateStudioEditorOptions = {
  licenseKey: string
  root: HTMLElement
} & Record<string, unknown>

function isProjectFileLike(value: unknown): value is StudioProjectFileLike {
  return typeof value === 'object' && value != null
}

export default function ReceiptDesignerEditorPage() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const urlType = (searchParams.get('type') || 'receipt') as DocumentTemplateType
  const templateType = allowedTypes.includes(urlType) ? urlType : 'receipt'

  const urlId = searchParams.get('id')
  const parsedUrlId = urlId ? Number(urlId) : undefined
  const urlTemplateId = Number.isFinite(parsedUrlId) && (parsedUrlId as number) > 0 ? (parsedUrlId as number) : undefined

  const [templates, setTemplates] = useState<Array<{ id: number; name: string; isDefault: boolean }>>([])
  const [templateId, setTemplateId] = useState<number | undefined>(urlTemplateId)
  const [templateName, setTemplateName] = useState<string>('')
  const [status, setStatus] = useState<string>('')
  const [isEditorReady, setIsEditorReady] = useState<boolean>(false)
  const [initAttempts, setInitAttempts] = useState<number>(0)
  const [rootSize, setRootSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 })

  const studioRootRef = useRef<HTMLDivElement | null>(null)
  const studioInstanceRef = useRef<StudioEditorLike | null>(null)
  const createStudioEditorRef = useRef<((opts: CreateStudioEditorOptions) => unknown) | null>(null)

  const templateIdRef = useRef<number | undefined>(templateId)
  const templateNameRef = useRef<string>(templateName)

  useEffect(() => {
    templateIdRef.current = templateId
  }, [templateId])

  useEffect(() => {
    templateNameRef.current = templateName
  }, [templateName])

  const routerRef = useRef(router)
  useEffect(() => {
    routerRef.current = router
  }, [router])

  const licenseKey =
    process.env.NEXT_PUBLIC_GRAPESJS_LICENSE_KEY ||
    process.env.NEXT_PUBLIC_GRAPESJS_STUDIO_LICENSE_KEY ||
    'DEV_LICENSE_KEY'

  useEffect(() => {
    // Seed demo templates if missing
    ensureDemoDocumentTemplates().catch((err) => {
      console.error('ensureDemoDocumentTemplates error:', err)
    })
  }, [])

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      setStatus('')

      const listRes = await listDocumentTemplates(templateType)
      if (!cancelled && listRes.success) {
        setTemplates(
          listRes.data.map((t) => ({
            id: t.id,
            name: t.name,
            isDefault: t.isDefault,
          }))
        )
      }

      const tplRes = await getDocumentTemplate({ type: templateType, id: urlTemplateId })
      if (!tplRes.success) {
        if (!cancelled) setStatus(tplRes.error || 'Failed to load template')
        return
      }

      if (cancelled) return

      setTemplateId(tplRes.data.id)
      setTemplateName(tplRes.data.name)

      if (!urlTemplateId && tplRes.data.id) {
        routerRef.current.replace(`/settings/receipt-designer/editor?type=${templateType}&id=${tplRes.data.id}`)
      }
    }

    load().catch((err) => {
      console.error('load template error:', err)
      if (!cancelled) setStatus('Failed to load template')
    })

    return () => {
      cancelled = true
    }
  }, [templateType, urlTemplateId])

  const studioOptions = useMemo((): Record<string, unknown> => {
    return {
      theme: 'light',
      project: {
        type: 'document',
      },
      storage: {
        type: 'self',
        autosaveChanges: 25,
        onLoad: async () => {
          const tplRes = await getDocumentTemplate({ type: templateType, id: urlTemplateId })
          if (!tplRes.success) {
            setStatus(tplRes.error || 'Failed to load template')
            return {
              project: {
                pages: [{ name: templateTypeLabels[templateType], component: '<div />' }],
              },
            }
          }

          // Keep UI in sync with what was loaded
          setTemplateId(tplRes.data.id)
          setTemplateName(tplRes.data.name)
          if (!urlTemplateId && tplRes.data.id) {
            routerRef.current.replace(`/settings/receipt-designer/editor?type=${templateType}&id=${tplRes.data.id}`)
          }

          return { project: tplRes.data.project }
        },
        onSave: async ({ project, editor }: StudioStorageOnSaveArgs) => {
          try {
            const files = await editor.runCommand('studio:projectFiles')

            let html = ''
            if (Array.isArray(files)) {
              const htmlFile = files.find(
                (f) => isProjectFileLike(f) && f.mimeType === 'text/html'
              )
              if (htmlFile && isProjectFileLike(htmlFile)) {
                html = String(htmlFile.content ?? '')
              }
            }

            const res = await saveDocumentTemplate({
              id: templateIdRef.current,
              type: templateType,
              name: templateNameRef.current || `${templateTypeLabels[templateType]} Template`,
              project,
              exported: { html },
            })

            if (!res.success) {
              setStatus(res.error || 'Failed to save template')
              return
            }

            setStatus('Saved')

            if (!templateIdRef.current && res.id) {
              templateIdRef.current = res.id
              setTemplateId(res.id)
              routerRef.current.replace(`/settings/receipt-designer/editor?type=${templateType}&id=${res.id}`)
            }
          } catch (err) {
            console.error('Template save error:', err)
            setStatus('Failed to save template')
          }
        },
      },
    }
  }, [templateType, urlTemplateId])

  useLayoutEffect(() => {
    const rootEl = studioRootRef.current
    if (!rootEl) return

    let cancelled = false
    let initTimer: number | null = null

    const destroyEditor = () => {
      if (studioInstanceRef.current?.destroy) studioInstanceRef.current.destroy()
      studioInstanceRef.current = null
      rootEl.innerHTML = ''
      setIsEditorReady(false)
    }

    const initEditor = async () => {
      if (cancelled) return
      if (studioInstanceRef.current) return

      const rect = rootEl.getBoundingClientRect()
      setRootSize({ w: rect.width, h: rect.height })

      try {
        setInitAttempts((n) => n + 1)
        setStatus(`Initializing editor… (attempt ${initAttempts + 1})`)

        if (!createStudioEditorRef.current) {
          console.log('[Studio] Importing SDK...')
          const mod = await import('@grapesjs/studio-sdk')
          const fn = (mod as unknown as { default?: unknown }).default ?? (mod as unknown)
          if (typeof fn !== 'function') {
            throw new Error('Studio SDK import did not return a function')
          }
          createStudioEditorRef.current = fn as (opts: CreateStudioEditorOptions) => unknown
          console.log('[Studio] SDK imported successfully')
        }

        console.log('[Studio] Creating editor instance...')
        destroyEditor()

        const editor = createStudioEditorRef.current({
          licenseKey,
          root: rootEl,
          ...(studioOptions as Record<string, unknown>),
        }) as unknown as StudioEditorLike

        studioInstanceRef.current = editor
        setIsEditorReady(true)
        setStatus('')
        console.log('[Studio] Editor ready')
      } catch (err) {
        console.error('[Studio] Init error:', err)
        setStatus(`Failed: ${err instanceof Error ? err.message : 'Unknown error'}`)
      }
    }

    // Initialize immediately
    console.log('[Studio] Mounting editor container')
    initTimer = window.setTimeout(() => void initEditor(), 100)

    return () => {
      cancelled = true
      if (initTimer != null) window.clearTimeout(initTimer)
      destroyEditor()
    }
  }, [licenseKey, studioOptions])

  const onChangeType = (value: string) => {
    const nextType = allowedTypes.includes(value as DocumentTemplateType)
      ? (value as DocumentTemplateType)
      : 'receipt'

    const next = new URLSearchParams(searchParams.toString())
    next.set('type', nextType)
    next.delete('id')
    router.push(`/settings/receipt-designer/editor?${next.toString()}`)
  }

  const onChangeTemplate = (value: string) => {
    const id = Number(value)
    if (!Number.isFinite(id) || id <= 0) return

    const next = new URLSearchParams(searchParams.toString())
    next.set('type', templateType)
    next.set('id', String(id))
    router.push(`/settings/receipt-designer/editor?${next.toString()}`)
  }

  const onSetDefault = async () => {
    if (!templateId) return

    const res = await setDefaultDocumentTemplate({ type: templateType, id: templateId })
    if (!res.success) {
      setStatus(res.error || 'Failed to set default')
      return
    }

    setStatus('Set as default')

    const listRes = await listDocumentTemplates(templateType)
    if (listRes.success) {
      setTemplates(listRes.data.map((t) => ({ id: t.id, name: t.name, isDefault: t.isDefault })))
    }
  }

  return (
    <div className="h-screen flex flex-col dark:bg-black">
      <div className="sticky top-0 z-10 border-b border-zinc-200 dark:border-zinc-700 bg-white/90 dark:bg-zinc-950/90 backdrop-blur">
        <div className="px-4 py-2 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/settings/receipt-designer"
              className="text-sm text-zinc-700 dark:text-zinc-200 hover:underline"
            >
              ← Back
            </Link>
            <div>
              <div className="text-sm font-semibold text-zinc-900 dark:text-white">Template Editor</div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                Auto-saves every ~25 changes
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
            <select
              value={templateType}
              onChange={(e) => onChangeType(e.target.value)}
              className="rounded-md border border-zinc-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white p-2 text-sm"
              title="Template type"
            >
              {allowedTypes.map((t) => (
                <option key={t} value={t}>
                  {templateTypeLabels[t]}
                </option>
              ))}
            </select>

            <select
              value={templateId ?? ''}
              onChange={(e) => onChangeTemplate(e.target.value)}
              className="rounded-md border border-zinc-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white p-2 text-sm min-w-[260px]"
              title="Select template"
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.isDefault ? '★ ' : ''}{t.name}
                </option>
              ))}
            </select>

            <input
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              placeholder="Template name"
              className="rounded-md border border-zinc-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white p-2 text-sm min-w-[260px]"
            />

            <button
              type="button"
              onClick={onSetDefault}
              className="rounded-md bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 px-3 py-2 text-sm"
              disabled={!templateId}
            >
              Set Default
            </button>
          </div>
        </div>

        {status ? (
          <div className="px-4 pb-2 text-xs text-zinc-700 dark:text-zinc-200">{status}</div>
        ) : null}
      </div>

      <div className="flex-1 min-h-0">
        <div className="relative h-full w-full">
          {!isEditorReady ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm text-zinc-400">
              <div className="text-center">{status ? status : 'Loading editor…'}</div>
              <div className="text-xs text-zinc-500">
                Attempts: {initAttempts} · Container: {Math.round(rootSize.w)}×{Math.round(rootSize.h)}
              </div>
            </div>
          ) : null}
          <div ref={studioRootRef} className="h-full w-full" />
        </div>
      </div>
    </div>
  )
}
