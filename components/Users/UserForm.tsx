'use client'

import { useState } from 'react'
import { Role, UserFormData } from '@/app/(dashboard)/users/types'
import { useRouter } from 'next/navigation'
import { ShieldCheckIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline'
import { motion, AnimatePresence } from 'motion/react'

interface UserFormProps {
  roles: Role[]
  initialData?: UserFormData
  onSubmit: (data: UserFormData) => Promise<{ success: boolean; error?: string }>
  isEditing?: boolean
  isSlidePanel?: boolean
  onCancel?: () => void
}

export default function UserForm({ roles, initialData, onSubmit, isEditing = false, isSlidePanel = false, onCancel }: UserFormProps) {
  const router = useRouter()
  const availableRoles = roles.filter((r) => r.name !== 'super_admin')
  const [formData, setFormData] = useState<UserFormData>(initialData || {
    name: '',
    email: '',
    username: '',
    password: '',
    password_confirmation: '',
    role_id: '',
    superAdminPassword: ''
  })
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!isEditing && (!formData.password || !formData.password_confirmation)) {
        setError('Password is required for new users')
        return
    }

    if (formData.password !== formData.password_confirmation) {
        setError('Passwords do not match')
        return
    }

    setIsLoading(true)
    const result = await onSubmit(formData)
    
    if (result.success) {
        if (!isSlidePanel) {
          router.push('/users')
          router.refresh()
        }
        // When in slide panel mode, the parent handles close + refresh
    } else {
        setError(result.error || 'Something went wrong')
    }
    setIsLoading(false)
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target

    setFormData(prev => {
      // If the password is cleared, also clear dependent fields so the UI doesn't
      // keep showing the admin confirmation requirement.
      if (name === 'password' && value.trim().length === 0) {
        return {
          ...prev,
          password: '',
          password_confirmation: '',
          superAdminPassword: ''
        }
      }

      return { ...prev, [name]: value }
    })
  }

  const inputClass =
    'w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-white shadow-sm outline-none transition-all duration-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 focus:bg-white dark:focus:bg-zinc-900 placeholder-zinc-400'

  const selectClass =
    'w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-white shadow-sm outline-none transition-all duration-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 focus:bg-white dark:focus:bg-zinc-900'

  const showPasswordSection = !isEditing || (formData.password?.trim()?.length ?? 0) > 0
  const initialRoleId = initialData?.role_id ?? ''
  const roleChanged = isEditing && formData.role_id !== initialRoleId
  const passwordChanged = isEditing && (formData.password?.trim()?.length ?? 0) > 0
  const showSuperAdminConfirm = isEditing && (passwordChanged || roleChanged)

  return (
    <form
      onSubmit={handleSubmit}
      className={`space-y-6 ${isSlidePanel ? '' : 'bg-white/80 dark:bg-zinc-900/70 backdrop-blur p-6 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-700'}`}
    >
      
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, height: 0, marginBottom: 0 }}
            animate={{ opacity: 1, height: 'auto', marginBottom: 8 }}
            exit={{ opacity: 0, height: 0, marginBottom: 0 }}
            transition={{ duration: 0.3 }}
            className="flex items-start gap-3 bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-200 p-4 rounded-xl text-sm border border-red-200/70 dark:border-red-800/60"
          >
            <ExclamationTriangleIcon className="w-5 h-5 mt-0.5 text-red-600 dark:text-red-300" />
            <div className="leading-5">{error}</div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05, duration: 0.3 }}
        className="space-y-1"
      >
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">Account Details</h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {isEditing ? 'Update profile information and role assignments.' : 'Set up the new user\'s profile and role.'}
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1, duration: 0.3 }}
        className={`grid gap-5 ${isSlidePanel ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}
      >
        <div className="group">
          <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5 group-focus-within:text-emerald-600 dark:group-focus-within:text-emerald-400 transition-colors">Name</label>
          <input
            name="name"
            type="text"
            required
            value={formData.name}
            onChange={handleChange}
            className={inputClass}
            placeholder="e.g. Jane Doe"
          />
        </div>

        <div className="group">
           <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5 group-focus-within:text-emerald-600 dark:group-focus-within:text-emerald-400 transition-colors">Username</label>
           <input
             name="username"
             type="text"
             required
             value={formData.username}
             onChange={handleChange}
             className={inputClass}
             placeholder="e.g. jane"
           />
        </div>

        <div className="group">
           <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5 group-focus-within:text-emerald-600 dark:group-focus-within:text-emerald-400 transition-colors">Email</label>
           <input
             name="email"
             type="email"
             required
             value={formData.email}
             onChange={handleChange}
             className={inputClass}
             placeholder="e.g. jane@company.com"
           />
        </div>

        <div className="group">
           <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5 group-focus-within:text-emerald-600 dark:group-focus-within:text-emerald-400 transition-colors">
             Role
           </label>
           <select
             name="role_id"
             required
             value={formData.role_id}
             onChange={handleChange}
             className={selectClass}
           >
             <option value="">Select Role</option>
             {availableRoles.map(r => (
               <option key={r.id} value={r.id}>{r.name.replace('_', ' ')}</option>
             ))}
           </select>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.3 }}
        className="border-t border-zinc-200 dark:border-zinc-700 pt-6 space-y-4"
      >
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">Security</h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {isEditing
              ? 'Leave password blank to keep the current password.'
              : 'Set an initial password for the new user.'}
          </p>
        </div>

        <div className={`grid gap-5 ${isSlidePanel ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
          <div>
            <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              {isEditing ? 'New Password' : 'Password'}
            </label>
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              value={formData.password}
              onChange={handleChange}
              className={inputClass}
              placeholder={isEditing ? '•••••••• (optional)' : '••••••••'}
            />
          </div>

          {showPasswordSection && (
            <div>
              <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Confirm Password
              </label>
              <input
                name="password_confirmation"
                type="password"
                autoComplete="new-password"
                value={formData.password_confirmation}
                onChange={handleChange}
                className={inputClass}
                placeholder="••••••••"
              />
              {isEditing && (
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  Confirmation is only required when changing the password.
                </p>
              )}
            </div>
          )}
        </div>

        <AnimatePresence>
        {showSuperAdminConfirm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
            className="rounded-2xl border border-orange-200/80 dark:border-orange-800/70 bg-orange-50/60 dark:bg-orange-900/10 p-4">
            <div className="flex items-start gap-3">
              <div className="mt-0.5">
                <ShieldCheckIcon className="w-5 h-5 text-orange-700 dark:text-orange-300" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-orange-900 dark:text-orange-200">
                  Super admin confirmation required
                </p>
                <p className="text-xs text-orange-700/90 dark:text-orange-300/90 mt-1">
                  Enter the super admin password to approve this action.
                </p>
                <div className="mt-3">
                  <label className="block text-sm font-medium text-orange-900 dark:text-orange-200 mb-1">
                    Super Admin Password
                  </label>
                  <input
                    name="superAdminPassword"
                    type="password"
                    autoComplete="current-password"
                    value={formData.superAdminPassword || ''}
                    onChange={handleChange}
                    className="w-full rounded-lg border border-orange-300/80 dark:border-orange-700 bg-white dark:bg-zinc-900 px-3 py-2.5 text-sm text-zinc-900 dark:text-white shadow-sm outline-none transition focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10"
                    placeholder="Your password"
                    required
                  />
                </div>
              </div>
            </div>
          </motion.div>
        )}
        </AnimatePresence>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.3 }}
        className="flex justify-end pt-4 gap-3"
      >
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          type="button"
          onClick={onCancel ? onCancel : () => router.back()}
          className="px-4 py-2.5 text-zinc-700 dark:text-zinc-300 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-xl transition-colors border border-zinc-300 dark:border-zinc-700"
        >
          Cancel
        </motion.button>
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          type="submit"
          disabled={isLoading}
          className="px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-sm font-semibold rounded-xl transition-all duration-200 disabled:opacity-50 shadow-lg shadow-emerald-500/20"
        >
          {isLoading ? (
            <span className="flex items-center gap-2">
              <motion.span
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 0.8, ease: 'linear' }}
                className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full inline-block"
              />
              Saving...
            </span>
          ) : (isEditing ? 'Update User' : 'Create User')}
        </motion.button>
      </motion.div>
    </form>
  )
}
