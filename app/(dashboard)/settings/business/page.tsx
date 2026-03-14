'use client'

import { useState, useEffect } from 'react'
import { getBusinessSettings, updateBusinessSettings } from '@/app/actions/settings'
import { BusinessSettings } from '../types'
import { toast } from 'sonner'
import { Building2, MapPin, Globe2, Receipt, Save, Loader2 } from 'lucide-react'

const COUNTRIES = [
    { id: 1, name: 'United States', code: 'USA', currency: 'USD' },
    { id: 2, name: 'Sri Lanka', code: 'LKA', currency: 'LKR' },
]

function SettingsSkeleton() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="flex items-start gap-4">
        <div className="w-12 h-12 bg-zinc-200 dark:bg-zinc-800 rounded-2xl" />
        <div className="space-y-2">
          <div className="h-7 w-48 bg-zinc-200 dark:bg-zinc-800 rounded-lg" />
          <div className="h-4 w-72 bg-zinc-200 dark:bg-zinc-800 rounded" />
        </div>
      </div>
      {[1, 2, 3].map(i => (
        <div key={i} className="bg-white dark:bg-zinc-900/50 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 space-y-4">
          <div className="h-5 w-40 bg-zinc-200 dark:bg-zinc-800 rounded" />
          <div className="grid grid-cols-2 gap-4">
            <div className="h-10 bg-zinc-200 dark:bg-zinc-800 rounded-xl" />
            <div className="h-10 bg-zinc-200 dark:bg-zinc-800 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  )
}

const inputClass = "w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800/50 text-zinc-900 dark:text-white px-4 py-3 text-sm placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 dark:focus:ring-emerald-500/30 dark:focus:border-emerald-500 transition-all duration-200"
const selectClass = "w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800/50 text-zinc-900 dark:text-white px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 dark:focus:ring-emerald-500/30 dark:focus:border-emerald-500 transition-all duration-200 appearance-none"
const labelClass = "block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"

export default function BusinessSettingsPage() {
  const [settings, setSettings] = useState<BusinessSettings>({
    business_name: '',
    business_type: '',
    contact_number: '',
    email_address: '',
    address: '',
    country_id: undefined,
    currency: '',
    timezone: '',
    vat_reclaimable_default: true,
    supplier_invoice_charge_allocation_default: 'BY_VALUE',
  })
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    async function load() {
      const data = await getBusinessSettings()
      setSettings(data)
      setIsLoading(false)
    }
    load()
  }, [])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setSettings(prev => ({
        ...prev,
        [name]: name === 'country_id' ? Number(value) : value
    }))

    if (name === 'country_id') {
        const country = COUNTRIES.find(c => c.id === Number(value))
        if (country) {
            setSettings(prev => ({ ...prev, currency: country.currency, country_id: Number(value) }))
        }
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    const result = await updateBusinessSettings(settings)
    setIsSaving(false)
    if (result.success) {
      toast.success('Business settings updated successfully')
    } else {
      toast.error('Failed to update business settings')
    }
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto px-6 py-8 space-y-8">
        {/* Page Header */}
        <div className="flex items-start gap-4">
          <div className="p-3 rounded-2xl bg-gradient-to-br from-blue-500/10 to-indigo-500/10 dark:from-blue-500/20 dark:to-indigo-500/20 border border-blue-200/50 dark:border-blue-500/20">
            <Building2 className="w-6 h-6 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-zinc-900 dark:text-white tracking-tight">Business Settings</h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">Manage business information and regional preferences</p>
          </div>
        </div>

        {isLoading ? (
          <SettingsSkeleton />
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Business Information */}
            <div className="group bg-white dark:bg-zinc-900/50 backdrop-blur-sm rounded-2xl border border-zinc-200/80 dark:border-zinc-800 shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden">
              <div className="px-6 py-4 border-b border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-800/30">
                <div className="flex items-center gap-3">
                  <Building2 className="w-4 h-4 text-zinc-400 dark:text-zinc-500" />
                  <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider">Business Information</h2>
                </div>
              </div>
              <div className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className={labelClass}>Business Name</label>
                    <input name="business_name" value={settings.business_name} onChange={handleChange} required placeholder="Your business name" className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Business Type</label>
                    <input name="business_type" value={settings.business_type} onChange={handleChange} required placeholder="e.g. Pvt Ltd, LLC" className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Contact Number</label>
                    <input name="contact_number" value={settings.contact_number} onChange={handleChange} required type="tel" placeholder="+1 (555) 000-0000" className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Email Address</label>
                    <input name="email_address" value={settings.email_address} onChange={handleChange} required type="email" placeholder="contact@company.com" className={inputClass} />
                  </div>
                  <div className="md:col-span-2">
                    <label className={labelClass}>Business Address</label>
                    <textarea name="address" value={settings.address} onChange={handleChange} required rows={3} placeholder="Full business address" className={inputClass + " resize-none"} />
                  </div>
                </div>
              </div>
            </div>

            {/* Regional Settings */}
            <div className="group bg-white dark:bg-zinc-900/50 backdrop-blur-sm rounded-2xl border border-zinc-200/80 dark:border-zinc-800 shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden">
              <div className="px-6 py-4 border-b border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-800/30">
                <div className="flex items-center gap-3">
                  <Globe2 className="w-4 h-4 text-zinc-400 dark:text-zinc-500" />
                  <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider">Regional Settings</h2>
                </div>
              </div>
              <div className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div>
                    <label className={labelClass}>Country</label>
                    <select name="country_id" value={settings.country_id || ''} onChange={handleChange} required className={selectClass}>
                      <option value="">Select Country</option>
                      {COUNTRIES.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Currency Code</label>
                    <input name="currency" value={settings.currency} onChange={handleChange} required placeholder="e.g. USD, LKR" className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Timezone</label>
                    <select name="timezone" value={settings.timezone} onChange={handleChange} required className={selectClass}>
                      <option value="UTC">UTC</option>
                      <option value="Asia/Colombo">Asia/Colombo</option>
                      <option value="America/New_York">America/New_York</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* Purchases & Costing */}
            <div className="group bg-white dark:bg-zinc-900/50 backdrop-blur-sm rounded-2xl border border-zinc-200/80 dark:border-zinc-800 shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden">
              <div className="px-6 py-4 border-b border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-800/30">
                <div className="flex items-center gap-3">
                  <Receipt className="w-4 h-4 text-zinc-400 dark:text-zinc-500" />
                  <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider">Purchases & Costing</h2>
                </div>
              </div>
              <div className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className={labelClass}>Default VAT Treatment</label>
                    <select
                      name="vat_reclaimable_default"
                      value={settings.vat_reclaimable_default ? '1' : '0'}
                      onChange={(e) => setSettings(prev => ({ ...prev, vat_reclaimable_default: e.target.value === '1' }))}
                      className={selectClass}
                    >
                      <option value="1">VAT reclaimable (stock cost uses NET)</option>
                      <option value="0">VAT not reclaimable (stock cost uses GROSS)</option>
                    </select>
                    <p className="mt-2 text-xs text-zinc-400 dark:text-zinc-500">Invoices can override this per document</p>
                  </div>
                  <div>
                    <label className={labelClass}>Default Charge Allocation</label>
                    <select
                      name="supplier_invoice_charge_allocation_default"
                      value={settings.supplier_invoice_charge_allocation_default || 'BY_VALUE'}
                      onChange={handleChange}
                      className={selectClass}
                    >
                      <option value="BY_VALUE">By value</option>
                      <option value="BY_QTY">By quantity</option>
                    </select>
                    <p className="mt-2 text-xs text-zinc-400 dark:text-zinc-500">Each charge line can still choose its own method</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Save Button */}
            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white text-sm font-semibold rounded-xl shadow-sm hover:shadow-md transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-sm"
              >
                {isSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                {isSaving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
