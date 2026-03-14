import { redirect } from 'next/navigation'

export const dynamic = 'force-dynamic'

// The create form is now a slide-in modal on the main supplier invoices page.
// Redirect users who navigate directly to /supplier-invoices/create.
export default function CreateSupplierInvoicePage() {
  redirect('/supplier-invoices')
}
