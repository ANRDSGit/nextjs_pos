'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Palette, Plus, Pencil, Star, ExternalLink, AlertCircle, FileText } from 'lucide-react'

import type { DocumentTemplateType } from '@/lib/document-templates'
import {
  ensureDemoDocumentTemplates,
  getDocumentTemplate,
  listDocumentTemplates,
  saveDocumentTemplate,
  setDefaultDocumentTemplate,
} from '@/app/actions/document-templates'

const templateTypeLabels: Record<DocumentTemplateType, string> = {
  invoice: 'Invoice',
  quotation: 'Quotation',
  receipt: 'Receipt',
  purchase_order: 'Purchase Order',
  supplier_return: 'Supplier Return',
  proforma_invoice: 'Proforma Invoice',
}

const allowedTypes: DocumentTemplateType[] = ['invoice', 'quotation', 'receipt', 'proforma_invoice']

function TableSkeleton() {
  return (
    <div className="animate-pulse space-y-0">
      {[1, 2, 3].map(i => (
        <div key={i} className="flex items-center gap-6 px-6 py-4 border-b border-zinc-100 dark:border-zinc-800/50">
          <div className="h-4 w-40 bg-zinc-200 dark:bg-zinc-800 rounded" />
          <div className="h-5 w-5 bg-zinc-200 dark:bg-zinc-800 rounded" />
          <div className="h-4 w-32 bg-zinc-200 dark:bg-zinc-800 rounded ml-auto" />
          <div className="flex gap-2">
            <div className="h-8 w-16 bg-zinc-200 dark:bg-zinc-800 rounded-lg" />
            <div className="h-8 w-24 bg-zinc-200 dark:bg-zinc-800 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  )
}

export default function ReceiptDesignerPage() {
  const router = useRouter()
  const [templateType, setTemplateType] = useState<DocumentTemplateType>('receipt')
  const [status, setStatus] = useState<string>('')
  const [isLoading, setIsLoading] = useState(true)
  const [templates, setTemplates] = useState<Array<{ id: number; name: string; isDefault: boolean; updatedAt: string }>>(
    []
  )

  const refresh = async (type: DocumentTemplateType) => {
    const res = await listDocumentTemplates(type)
    if (!res.success) {
      setStatus(res.error || 'Failed to list templates')
      return
    }
    setTemplates(res.data)
  }

  useEffect(() => {
    let cancelled = false

    const boot = async () => {
      setStatus('')
      setIsLoading(true)
      const seed = await ensureDemoDocumentTemplates()
      if (!cancelled && !seed.success) {
        setStatus(seed.error || 'Failed to create demo templates')
      }
      if (!cancelled) await refresh(templateType)
      if (!cancelled) setIsLoading(false)
    }

    boot().catch((err) => {
      console.error('ReceiptDesigner boot error:', err)
      if (!cancelled) {
        setStatus('Failed to initialize templates')
        setIsLoading(false)
      }
    })

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    setIsLoading(true)
    refresh(templateType)
      .then(() => setIsLoading(false))
      .catch((err) => {
        console.error('refresh error:', err)
        setStatus('Failed to list templates')
        setIsLoading(false)
      })
  }, [templateType])

  const openEditor = (type: DocumentTemplateType, id?: number) => {
    const params = new URLSearchParams()
    params.set('type', type)
    if (id) params.set('id', String(id))
    router.push(`/settings/receipt-designer/editor?${params.toString()}`)
  }

  const onNewTemplate = async () => {
    setStatus('')

    const base = await getDocumentTemplate({ type: templateType })
    if (!base.success) {
      setStatus(base.error || 'Failed to load base template')
      return
    }

    const name = `${templateTypeLabels[templateType]} - New`
    const created = await saveDocumentTemplate({
      type: templateType,
      name,
      project: base.data.project,
      exported: { html: '' },
    })

    if (!created.success || !created.id) {
      setStatus(created.error || 'Failed to create template')
      return
    }

    await refresh(templateType)
    openEditor(templateType, created.id)
  }

  const onSetDefault = async (id: number) => {
    const res = await setDefaultDocumentTemplate({ type: templateType, id })
    if (!res.success) {
      setStatus(res.error || 'Failed to set default')
      return
    }
    setStatus('Default template updated')
    await refresh(templateType)
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-4xl mx-auto px-6 py-8 space-y-8">
        {/* Page Header */}
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-2xl bg-gradient-to-br from-pink-500/10 to-rose-500/10 dark:from-pink-500/20 dark:to-rose-500/20 border border-pink-200/50 dark:border-pink-500/20">
              <Palette className="w-6 h-6 text-pink-600 dark:text-pink-400" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-zinc-900 dark:text-white tracking-tight">Document Designer</h1>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">Create and manage document templates for invoices, receipts, and more</p>
            </div>
          </div>

          {/* Type Selector */}
          <div className="flex items-center gap-3 bg-white dark:bg-zinc-900/50 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 px-4 py-3">
            <label className="text-sm font-medium text-zinc-500 dark:text-zinc-400 whitespace-nowrap">Type:</label>
            <select
              value={templateType}
              onChange={(e) => setTemplateType(e.target.value as DocumentTemplateType)}
              className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800/50 text-zinc-900 dark:text-white px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition-all duration-200 appearance-none min-w-[180px]"
            >
              {allowedTypes.map((t) => (
                <option key={t} value={t}>
                  {templateTypeLabels[t]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Status Message */}
        {status ? (
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-amber-200 dark:border-amber-500/20 bg-amber-50 dark:bg-amber-500/10 text-sm text-amber-800 dark:text-amber-300">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {status}
          </div>
        ) : null}

        {/* Templates Card */}
        <div className="bg-white dark:bg-zinc-900/50 backdrop-blur-sm rounded-2xl border border-zinc-200/80 dark:border-zinc-800 shadow-sm overflow-hidden">
          {/* Card Header */}
          <div className="px-6 py-4 border-b border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-800/30 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <FileText className="w-4 h-4 text-zinc-400 dark:text-zinc-500" />
              <div>
                <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider">{templateTypeLabels[templateType]} Templates</h2>
                <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-0.5">Demo templates are auto-created if missing</p>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onNewTemplate}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white text-sm font-semibold rounded-xl shadow-sm hover:shadow-md transition-all duration-200"
              >
                <Plus className="w-4 h-4" />
                New Template
              </button>
              <Link
                href={`/settings/receipt-designer/editor?type=${templateType}`}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-zinc-700 dark:text-zinc-300 bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-all duration-200"
              >
                <ExternalLink className="w-4 h-4" />
                Open Editor
              </Link>
            </div>
          </div>

          {/* Table */}
          {isLoading ? (
            <TableSkeleton />
          ) : !templates.length ? (
            <div className="flex flex-col items-center justify-center py-16 px-6">
              <div className="p-4 rounded-2xl bg-zinc-100 dark:bg-zinc-800/50 mb-4">
                <FileText className="w-8 h-8 text-zinc-400 dark:text-zinc-500" />
              </div>
              <h3 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-1">No templates found</h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-4">Create a new template to get started</p>
              <button
                onClick={onNewTemplate}
                className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium rounded-xl transition-colors"
              >
                <Plus className="w-4 h-4" />
                New Template
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/40 dark:bg-zinc-800/20">
                    <th className="px-6 py-3.5 text-left text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Name</th>
                    <th className="px-6 py-3.5 text-left text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Default</th>
                    <th className="px-6 py-3.5 text-left text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Last Updated</th>
                    <th className="px-6 py-3.5 text-right text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/50">
                  {templates.map((t) => (
                    <tr key={t.id} className="group hover:bg-zinc-50/80 dark:hover:bg-zinc-800/20 transition-colors duration-150">
                      <td className="px-6 py-4">
                        <span className="font-medium text-zinc-900 dark:text-white">{t.name}</span>
                      </td>
                      <td className="px-6 py-4">
                        {t.isDefault ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20">
                            <Star className="w-3 h-3 fill-current" />
                            Default
                          </span>
                        ) : (
                          <span className="text-zinc-400 dark:text-zinc-500">—</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-zinc-500 dark:text-zinc-400 text-xs">
                        {new Date(t.updatedAt).toLocaleString()}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-all duration-200"
                            onClick={() => openEditor(templateType, t.id)}
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>
                          {!t.isDefault && (
                            <button
                              type="button"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 rounded-lg hover:bg-amber-100 dark:hover:bg-amber-500/20 transition-all duration-200"
                              onClick={() => onSetDefault(t.id)}
                            >
                              <Star className="w-3 h-3" />
                              Set Default
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
