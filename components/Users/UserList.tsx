'use client'

import { User } from '@/app/(dashboard)/users/types'
import { PencilSquareIcon, TrashIcon, ShieldCheckIcon, UserCircleIcon } from '@heroicons/react/24/outline'
import { useRouter } from 'next/navigation'
import { deleteUser, setUserActiveStatus } from '@/app/actions/users'
import { useState } from 'react'
import { toast } from 'sonner'
import { motion, AnimatePresence } from 'motion/react'

function getInitials(name: string) {
  return name
    .split(' ')
    .map(w => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

function getAvatarColor(name: string) {
  const colors = [
    'from-emerald-400 to-teal-500',
    'from-blue-400 to-indigo-500',
    'from-purple-400 to-pink-500',
    'from-amber-400 to-orange-500',
    'from-rose-400 to-red-500',
    'from-cyan-400 to-blue-500',
    'from-fuchsia-400 to-purple-500',
    'from-lime-400 to-green-500',
  ]
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  return colors[Math.abs(hash) % colors.length]
}

function getRoleBadge(roleName: string) {
  switch (roleName) {
    case 'super_admin':
      return {
        bg: 'bg-gradient-to-r from-purple-100 to-purple-50 dark:from-purple-900/40 dark:to-purple-900/20',
        text: 'text-purple-700 dark:text-purple-300',
        border: 'border-purple-200/70 dark:border-purple-700/40',
        icon: true,
      }
    case 'admin':
      return {
        bg: 'bg-gradient-to-r from-blue-100 to-blue-50 dark:from-blue-900/40 dark:to-blue-900/20',
        text: 'text-blue-700 dark:text-blue-300',
        border: 'border-blue-200/70 dark:border-blue-700/40',
        icon: true,
      }
    default:
      return {
        bg: 'bg-zinc-100 dark:bg-zinc-800',
        text: 'text-zinc-600 dark:text-zinc-400',
        border: 'border-zinc-200/70 dark:border-zinc-700/40',
        icon: false,
      }
  }
}

export default function UserList({ users, onEditUser }: { users: User[]; onEditUser?: (user: User) => void }) {
  const router = useRouter()
  const [isDeleting, setIsDeleting] = useState<number | null>(null)
  const [deletingFade, setDeletingFade] = useState<number | null>(null)
  const [activeModal, setActiveModal] = useState<{
    userId: number
    userName: string
    makeActive: boolean
  } | null>(null)
  const [superAdminPassword, setSuperAdminPassword] = useState('')
  const [isUpdatingActive, setIsUpdatingActive] = useState(false)
  const [activeError, setActiveError] = useState<string | null>(null)

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this user?')) return

    setIsDeleting(id)
    setDeletingFade(id)
    const result = await deleteUser(id)

    if (result.success) {
      toast.success('User deleted successfully')
      router.refresh()
    } else {
      toast.error('Failed to delete user')
      setDeletingFade(null)
    }
    setIsDeleting(null)
  }

  const openActiveModal = (user: User, makeActive: boolean) => {
    setActiveError(null)
    setSuperAdminPassword('')
    setActiveModal({ userId: user.id, userName: user.name, makeActive })
  }

  const closeActiveModal = () => {
    if (isUpdatingActive) return
    setActiveModal(null)
    setActiveError(null)
    setSuperAdminPassword('')
  }

  const confirmActiveChange = async () => {
    if (!activeModal) return
    setActiveError(null)

    if (!superAdminPassword.trim()) {
      setActiveError('Super admin password is required')
      return
    }

    setIsUpdatingActive(true)
    const result = await setUserActiveStatus(
      activeModal.userId,
      activeModal.makeActive,
      superAdminPassword
    )

    if (result.success) {
      toast.success(`User ${activeModal.makeActive ? 'activated' : 'deactivated'} successfully`)
      closeActiveModal()
      router.refresh()
    } else {
      setActiveError(result.error || 'Failed to update user status')
    }
    setIsUpdatingActive(false)
  }

  if (users.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4 }}
        className="flex flex-col items-center justify-center py-16 text-center bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-700"
      >
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
          className="p-4 rounded-2xl bg-zinc-100 dark:bg-zinc-800 mb-4"
        >
          <UserCircleIcon className="w-10 h-10 text-zinc-400" />
        </motion.div>
        <p className="text-zinc-500 dark:text-zinc-400 font-medium">No users found</p>
        <p className="text-sm text-zinc-400 dark:text-zinc-500 mt-1">Create a new user to get started</p>
      </motion.div>
    )
  }

  return (
    <>
      <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-700">
                {['User', 'Email', 'Status', 'Role', 'Joined', 'Actions'].map((h, i) => (
                  <motion.th
                    key={h}
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05, duration: 0.3 }}
                    className={`px-6 py-3.5 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 bg-zinc-50/70 dark:bg-zinc-800/50 ${h === 'Actions' ? 'text-right' : ''}`}
                  >
                    {h}
                  </motion.th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {users.map((user, index) => (
                <motion.tr
                  key={user.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{
                    opacity: deletingFade === user.id ? 0 : 1,
                    x: deletingFade === user.id ? 60 : 0,
                    height: deletingFade === user.id ? 0 : 'auto',
                  }}
                  transition={{
                    delay: index * 0.05,
                    duration: 0.4,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  whileHover={{
                    backgroundColor: 'var(--row-hover)',
                  }}
                  className="group relative transition-colors duration-200 hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30 [--row-hover:theme(colors.zinc.50/80%)] dark:[--row-hover:theme(colors.zinc.800/30%)]"
                >
                  {/* User with avatar */}
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <motion.div
                        whileHover={{ scale: 1.1 }}
                        transition={{ type: 'spring', stiffness: 400 }}
                        className={`w-9 h-9 rounded-xl bg-gradient-to-br ${getAvatarColor(user.name)} flex items-center justify-center text-white text-xs font-bold shadow-sm`}
                      >
                        {getInitials(user.name)}
                      </motion.div>
                      <div>
                        <span className="font-semibold text-zinc-900 dark:text-white whitespace-nowrap block">
                          {user.name}
                        </span>
                        <span className="text-xs text-zinc-400 dark:text-zinc-500">@{user.username || user.email.split('@')[0]}</span>
                      </div>
                    </div>
                  </td>

                  {/* Email */}
                  <td className="px-6 py-4 text-zinc-600 dark:text-zinc-300">
                    {user.email}
                  </td>

                  {/* Status */}
                  <td className="px-6 py-4">
                    <motion.span
                      layout
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold ${
                        user.is_active
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-700/30'
                          : 'bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400 border border-red-200/50 dark:border-red-700/30'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${user.is_active ? 'bg-emerald-500 animate-pulse' : 'bg-red-400'}`} />
                      {user.is_active ? 'Active' : 'Inactive'}
                    </motion.span>
                  </td>

                  {/* Roles */}
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap gap-1.5">
                      {user.roles.map(role => {
                        const badge = getRoleBadge(role.name)
                        return (
                          <span
                            key={role.id}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border ${badge.bg} ${badge.text} ${badge.border}`}
                          >
                            {badge.icon && <ShieldCheckIcon className="w-3 h-3" />}
                            {role.name.replace('_', ' ')}
                          </span>
                        )
                      })}
                    </div>
                  </td>

                  {/* Joined */}
                  <td className="px-6 py-4 text-zinc-500 dark:text-zinc-400 text-xs">
                    {user.created_at ? new Date(user.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '-'}
                  </td>

                  {/* Actions */}
                  <td className="px-6 py-4 text-right">
                    <div className="flex justify-end items-center gap-1.5 opacity-70 group-hover:opacity-100 transition-opacity duration-200">
                      <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => openActiveModal(user, !user.is_active)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all duration-200 ${
                          user.is_active
                            ? 'border-red-200 text-red-600 hover:bg-red-50 hover:border-red-300 dark:border-red-800/70 dark:text-red-400 dark:hover:bg-red-900/20'
                            : 'border-emerald-200 text-emerald-600 hover:bg-emerald-50 hover:border-emerald-300 dark:border-emerald-800/70 dark:text-emerald-400 dark:hover:bg-emerald-900/20'
                        }`}
                      >
                        {user.is_active ? 'Deactivate' : 'Activate'}
                      </motion.button>
                      <motion.button
                        whileHover={{ scale: 1.15 }}
                        whileTap={{ scale: 0.9 }}
                        onClick={() => onEditUser?.(user)}
                        className="p-2 rounded-lg text-zinc-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-all duration-200 inline-flex"
                      >
                        <PencilSquareIcon className="w-4.5 h-4.5" />
                      </motion.button>
                      <motion.button
                        whileHover={{ scale: 1.15 }}
                        whileTap={{ scale: 0.9 }}
                        onClick={() => handleDelete(user.id)}
                        disabled={isDeleting === user.id}
                        className="p-2 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all duration-200 disabled:opacity-30"
                      >
                        {isDeleting === user.id ? (
                          <motion.div
                            animate={{ rotate: 360 }}
                            transition={{ repeat: Infinity, duration: 0.8, ease: 'linear' }}
                            className="w-4.5 h-4.5 border-2 border-red-300 border-t-red-600 rounded-full"
                          />
                        ) : (
                          <TrashIcon className="w-4.5 h-4.5" />
                        )}
                      </motion.button>
                    </div>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal for activate/deactivate */}
      <AnimatePresence>
        {activeModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="w-full max-w-md rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 shadow-2xl shadow-black/10 dark:shadow-black/40"
            >
              <div className="p-6">
                <div className="flex items-center gap-3 mb-4">
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 0.1, type: 'spring', stiffness: 300 }}
                    className={`p-2.5 rounded-xl ${
                      activeModal.makeActive
                        ? 'bg-emerald-100 dark:bg-emerald-900/30'
                        : 'bg-red-100 dark:bg-red-900/30'
                    }`}
                  >
                    <ShieldCheckIcon className={`w-5 h-5 ${
                      activeModal.makeActive
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`} />
                  </motion.div>
                  <div>
                    <h3 className="text-base font-bold text-zinc-900 dark:text-white">
                      {activeModal.makeActive ? 'Activate User' : 'Deactivate User'}
                    </h3>
                    <p className="text-sm text-zinc-500 dark:text-zinc-400">
                      {activeModal.makeActive
                        ? `Allow ${activeModal.userName} to sign in.`
                        : `Prevent ${activeModal.userName} from signing in.`}
                    </p>
                  </div>
                </div>

                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 }}
                >
                  <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Super Admin Password
                  </label>
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={superAdminPassword}
                    onChange={(e) => setSuperAdminPassword(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && confirmActiveChange()}
                    className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-white shadow-sm outline-none transition-all duration-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 placeholder-zinc-400"
                    placeholder="Enter super admin password"
                  />
                  <AnimatePresence>
                    {activeError && (
                      <motion.p
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="mt-2 text-sm text-red-600 dark:text-red-400"
                      >
                        {activeError}
                      </motion.p>
                    )}
                  </AnimatePresence>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.25 }}
                  className="mt-5 flex justify-end gap-2"
                >
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    onClick={closeActiveModal}
                    disabled={isUpdatingActive}
                    className="px-4 py-2.5 text-zinc-700 dark:text-zinc-300 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-xl transition-colors border border-zinc-300 dark:border-zinc-700 disabled:opacity-50"
                  >
                    Cancel
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    onClick={confirmActiveChange}
                    disabled={isUpdatingActive}
                    className={`px-4 py-2.5 text-white text-sm font-semibold rounded-xl transition-all duration-200 disabled:opacity-50 shadow-sm ${
                      activeModal.makeActive
                        ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-emerald-500/20'
                        : 'bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 shadow-red-500/20'
                    }`}
                  >
                    {isUpdatingActive ? (
                      <span className="flex items-center gap-2">
                        <motion.span
                          animate={{ rotate: 360 }}
                          transition={{ repeat: Infinity, duration: 0.8, ease: 'linear' }}
                          className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full inline-block"
                        />
                        Saving...
                      </span>
                    ) : activeModal.makeActive ? 'Activate' : 'Deactivate'}
                  </motion.button>
                </motion.div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
