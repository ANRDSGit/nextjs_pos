'use client'

import { useState, useEffect } from 'react'
import { getGeneralSettings, updateGeneralSettings } from '@/app/actions/settings'
import { GeneralSettings } from '../types'
import { toast } from 'sonner'
import { Settings, Globe, Power, Save, Loader2 } from 'lucide-react'

function SettingsSkeleton() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-8 w-48 bg-zinc-200 dark:bg-zinc-800 rounded-lg" />
      <div className="h-4 w-72 bg-zinc-200 dark:bg-zinc-800 rounded" />
      <div className="bg-white dark:bg-zinc-900/50 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-8 space-y-6">
        <div className="h-5 w-32 bg-zinc-200 dark:bg-zinc-800 rounded" />
        <div className="h-10 w-full bg-zinc-200 dark:bg-zinc-800 rounded-xl" />
        <div className="h-px bg-zinc-200 dark:bg-zinc-800" />
        <div className="flex justify-between items-center">
          <div className="space-y-2">
            <div className="h-5 w-24 bg-zinc-200 dark:bg-zinc-800 rounded" />
            <div className="h-3 w-56 bg-zinc-200 dark:bg-zinc-800 rounded" />
          </div>
          <div className="h-7 w-12 bg-zinc-200 dark:bg-zinc-800 rounded-full" />
        </div>
      </div>
    </div>
  )
}

export default function GeneralSettingsPage() {
  const [settings, setSettings] = useState<GeneralSettings>({
    site_name: '',
    site_active: true
  })
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    async function load() {
      const data = await getGeneralSettings()
      setSettings(data)
      setIsLoading(false)
    }
    load()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    const result = await updateGeneralSettings(settings)
    setIsSaving(false)
    if (result.success) {
      toast.success('Settings updated successfully')
    } else {
      toast.error('Failed to update settings')
    }
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto px-6 py-8 space-y-8">
        {/* Page Header */}
        <div className="flex items-start gap-4">
          <div className="p-3 rounded-2xl bg-gradient-to-br from-emerald-500/10 to-teal-500/10 dark:from-emerald-500/20 dark:to-teal-500/20 border border-emerald-200/50 dark:border-emerald-500/20">
            <Settings className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-zinc-900 dark:text-white tracking-tight">General Settings</h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">Manage global application settings and site configuration</p>
          </div>
        </div>

        {isLoading ? (
          <SettingsSkeleton />
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Site Name Card */}
            <div className="group bg-white dark:bg-zinc-900/50 backdrop-blur-sm rounded-2xl border border-zinc-200/80 dark:border-zinc-800 shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden">
              <div className="px-6 py-4 border-b border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-800/30">
                <div className="flex items-center gap-3">
                  <Globe className="w-4 h-4 text-zinc-400 dark:text-zinc-500" />
                  <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider">Site Identity</h2>
                </div>
              </div>
              <div className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">
                    Site Name
                  </label>
                  <input
                    type="text"
                    required
                    value={settings.site_name}
                    onChange={(e) => setSettings({ ...settings, site_name: e.target.value })}
                    placeholder="Enter your site name"
                    className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800/50 text-zinc-900 dark:text-white px-4 py-3 text-sm placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 dark:focus:ring-emerald-500/30 dark:focus:border-emerald-500 transition-all duration-200"
                  />
                  <p className="mt-2 text-xs text-zinc-400 dark:text-zinc-500">
                    This name appears in the browser tab and throughout the application
                  </p>
                </div>
              </div>
            </div>

            {/* Site Status Card */}
            <div className="group bg-white dark:bg-zinc-900/50 backdrop-blur-sm rounded-2xl border border-zinc-200/80 dark:border-zinc-800 shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden">
              <div className="px-6 py-4 border-b border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-800/30">
                <div className="flex items-center gap-3">
                  <Power className="w-4 h-4 text-zinc-400 dark:text-zinc-500" />
                  <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider">Site Status</h2>
                </div>
              </div>
              <div className="p-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                      Site Active
                    </label>
                    <p className="text-xs text-zinc-400 dark:text-zinc-500 max-w-sm">
                      When disabled, the application will be inaccessible to all users except administrators
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.site_active}
                    onClick={() => setSettings({ ...settings, site_active: !settings.site_active })}
                    className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-300 ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-900 ${
                      settings.site_active ? 'bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-600'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-lg ring-0 transition-transform duration-300 ease-in-out ${
                        settings.site_active ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
                {/* Status Indicator */}
                <div className={`mt-4 flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium transition-colors duration-300 ${
                  settings.site_active
                    ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20'
                    : 'bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-500/20'
                }`}>
                  <span className={`w-2 h-2 rounded-full ${settings.site_active ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
                  {settings.site_active ? 'Site is currently active and accessible' : 'Site is currently offline'}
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
