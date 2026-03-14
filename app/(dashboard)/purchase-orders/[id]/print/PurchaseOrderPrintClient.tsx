'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'

export default function PurchaseOrderPrintClient({
  srcDoc,
  pdfFileName,
}: {
  srcDoc: string
  pdfFileName: string
}) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const [isReady, setIsReady] = useState(false)
  const [isDownloading, setIsDownloading] = useState(false)

  const safeSrcDoc = useMemo(() => srcDoc, [srcDoc])

  const doPrint = () => {
    const w = iframeRef.current?.contentWindow
    if (!w) return
    try {
      w.focus()
      w.print()
    } catch {
      // ignore
    }
  }

  const doDownloadPdf = async () => {
    if (isDownloading) return
    const iframe = iframeRef.current
    const doc = iframe?.contentDocument
    if (!iframe || !doc) return

    setIsDownloading(true)
    try {
      const body = doc.body
      if (!body) return

      // Render the PO HTML into a canvas, then paginate into an A4 PDF.
      const canvas = await html2canvas(body, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
      })

      const imgData = canvas.toDataURL('image/png')
      const pdf = new jsPDF({
        orientation: 'p',
        unit: 'pt',
        format: 'a4',
        compress: true,
      })

      const pageWidth = pdf.internal.pageSize.getWidth()
      const pageHeight = pdf.internal.pageSize.getHeight()

      const imgWidth = pageWidth
      const imgHeight = (canvas.height * imgWidth) / canvas.width

      // First page
      pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight)

      // Additional pages (same big image, shifted up)
      let remaining = imgHeight - pageHeight
      while (remaining > 1) {
        pdf.addPage()
        const y = -(imgHeight - remaining)
        pdf.addImage(imgData, 'PNG', 0, y, imgWidth, imgHeight)
        remaining -= pageHeight
      }

      const name = pdfFileName?.trim() || 'purchase-order.pdf'
      pdf.save(name.toLowerCase().endsWith('.pdf') ? name : `${name}.pdf`)
    } catch {
      // ignore
    } finally {
      setIsDownloading(false)
    }
  }

  useEffect(() => {
    if (!isReady) return

    // Give the iframe a tick to lay out before printing.
    const t = window.setTimeout(() => doPrint(), 250)
    return () => window.clearTimeout(t)
  }, [isReady])

  return (
    <div className="min-h-screen bg-white">
      <div className="print:hidden sticky top-0 z-10 bg-white border-b border-zinc-200">
        <div className="max-w-[1024px] mx-auto px-4 py-3 flex items-center justify-between">
          <div className="text-sm text-zinc-600">Purchase Order Print Preview</div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={doPrint}
              className="px-3 py-1.5 rounded-md bg-zinc-900 text-white text-sm hover:bg-zinc-800"
            >
              Print
            </button>
            <button
              type="button"
              onClick={doDownloadPdf}
              disabled={!isReady || isDownloading}
              className="px-3 py-1.5 rounded-md border border-zinc-300 text-zinc-800 text-sm hover:bg-zinc-50 disabled:opacity-50"
            >
              {isDownloading ? 'Preparing…' : 'Download PDF'}
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-[1024px] mx-auto px-4 py-6">
        <iframe
          ref={iframeRef}
          title="Purchase Order"
          className="w-full min-h-[calc(100vh-120px)] border border-zinc-200 rounded-md bg-white"
          srcDoc={safeSrcDoc}
          onLoad={() => setIsReady(true)}
        />
      </div>
    </div>
  )
}
