'use client'

import { useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { PlusIcon, XMarkIcon, UserGroupIcon, PencilSquareIcon } from '@heroicons/react/24/outline'
import UserList from './UserList'
import UserForm from './UserForm'
import { User, Role, UserFormData } from '@/app/(dashboard)/users/types'
import { createUser, updateUser } from '@/app/actions/users'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

interface UsersClientProps {
  users: User[]
  roles: Role[]
}

function getInitials(name: string) {
  return name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
}

function getAvatarColor(name: string) {
  const colors = [
    'from-emerald-400 to-teal-500', 'from-blue-400 to-indigo-500',
    'from-purple-400 to-pink-500', 'from-amber-400 to-orange-500',
    'from-rose-400 to-red-500', 'from-cyan-400 to-blue-500',
    'from-fuchsia-400 to-purple-500', 'from-lime-400 to-green-500',
  ]
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  return colors[Math.abs(hash) % colors.length]
}

export default function UsersClient({ users, roles }: UsersClientProps) {
  const [showCreatePanel, setShowCreatePanel] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const router = useRouter()

  const handleCreateSubmit = useCallback(async (data: UserFormData) => {
    const result = await createUser(data)
    if (result.success) {
      toast.success('User created successfully')
      setShowCreatePanel(false)
      router.refresh()
    }
    return result
  }, [router])

  const handleEditSubmit = useCallback(async (data: UserFormData) => {
    if (!editingUser) return { success: false, error: 'No user selected' }
    const result = await updateUser(editingUser.id, data)
    if (result.success) {
      toast.success('User updated successfully')
      setEditingUser(null)
      router.refresh()
    }
    return result
  }, [editingUser, router])

  const handleEditUser = useCallback((user: User) => {
    setEditingUser(user)
  }, [])

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="flex justify-between items-center"
      >
        <div className="flex items-center gap-3">
          <motion.div
            initial={{ scale: 0, rotate: -180 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: 0.1 }}
            className="p-2.5 rounded-xl bg-gradient-to-br from-emerald-500/10 to-teal-500/10 dark:from-emerald-500/20 dark:to-teal-500/20 border border-emerald-200/50 dark:border-emerald-700/30"
          >
            <UserGroupIcon className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
          </motion.div>
          <div>
            <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">Users</h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Manage system users and roles
              <motion.span
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.4 }}
                className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
              >
                {users.length} total
              </motion.span>
            </p>
          </div>
        </div>

        <motion.button
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => setShowCreatePanel(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-sm font-semibold shadow-lg shadow-emerald-500/20 dark:shadow-emerald-500/10 transition-all duration-300"
        >
          <PlusIcon className="w-5 h-5" />
          New User
        </motion.button>
      </motion.div>

      {/* Stats bar */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="grid grid-cols-2 sm:grid-cols-4 gap-3"
      >
        {[
          {
            label: 'Total Users',
            value: users.length,
            color: 'text-zinc-900 dark:text-white',
            bg: 'bg-zinc-50 dark:bg-zinc-800/50',
            border: 'border-zinc-200 dark:border-zinc-700',
          },
          {
            label: 'Active',
            value: users.filter(u => u.is_active).length,
            color: 'text-emerald-700 dark:text-emerald-400',
            bg: 'bg-emerald-50/50 dark:bg-emerald-900/10',
            border: 'border-emerald-200/50 dark:border-emerald-800/30',
          },
          {
            label: 'Inactive',
            value: users.filter(u => !u.is_active).length,
            color: 'text-red-700 dark:text-red-400',
            bg: 'bg-red-50/50 dark:bg-red-900/10',
            border: 'border-red-200/50 dark:border-red-800/30',
          },
          {
            label: 'Admins',
            value: users.filter(u => u.roles.some(r => r.name === 'admin' || r.name === 'super_admin')).length,
            color: 'text-blue-700 dark:text-blue-400',
            bg: 'bg-blue-50/50 dark:bg-blue-900/10',
            border: 'border-blue-200/50 dark:border-blue-800/30',
          },
        ].map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 + i * 0.08, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            whileHover={{ y: -2, boxShadow: '0 4px 20px rgba(0,0,0,0.06)' }}
            className={`${stat.bg} ${stat.border} border rounded-xl px-4 py-3 transition-all duration-300`}
          >
            <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">{stat.label}</p>
            <p className={`text-xl font-bold ${stat.color} mt-0.5`}>{stat.value}</p>
          </motion.div>
        ))}
      </motion.div>

      {/* User List */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      >
        <UserList users={users} onEditUser={handleEditUser} />
      </motion.div>

      {/* Slide-in Create Panel */}
      <AnimatePresence>
        {showCreatePanel && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              onClick={() => setShowCreatePanel(false)}
              className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-xl bg-white dark:bg-zinc-900 border-l border-zinc-200 dark:border-zinc-700 shadow-2xl shadow-black/10 dark:shadow-black/40 overflow-hidden flex flex-col"
            >
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2, duration: 0.3 }}
                className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-700 bg-gradient-to-r from-emerald-50/50 to-teal-50/50 dark:from-emerald-900/10 dark:to-teal-900/10"
              >
                <div>
                  <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Create New User</h2>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">Add a new user to the system</p>
                </div>
                <motion.button
                  whileHover={{ scale: 1.1, rotate: 90 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setShowCreatePanel(false)}
                  className="p-2 rounded-xl text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  <XMarkIcon className="w-5 h-5" />
                </motion.button>
              </motion.div>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.3, duration: 0.4 }}
                className="flex-1 overflow-y-auto p-6"
              >
                <UserForm
                  roles={roles}
                  onSubmit={handleCreateSubmit}
                  isSlidePanel={true}
                  onCancel={() => setShowCreatePanel(false)}
                />
              </motion.div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Slide-in Edit Panel */}
      <AnimatePresence>
        {editingUser && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              onClick={() => setEditingUser(null)}
              className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-xl bg-white dark:bg-zinc-900 border-l border-zinc-200 dark:border-zinc-700 shadow-2xl shadow-black/10 dark:shadow-black/40 overflow-hidden flex flex-col"
            >
              {/* Edit Panel Header */}
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2, duration: 0.3 }}
                className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-700 bg-gradient-to-r from-blue-50/50 to-indigo-50/50 dark:from-blue-900/10 dark:to-indigo-900/10"
              >
                <div className="flex items-center gap-3">
                  <motion.div
                    initial={{ scale: 0, rotate: -180 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ delay: 0.25, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                    className={`w-10 h-10 rounded-xl bg-gradient-to-br ${getAvatarColor(editingUser.name)} flex items-center justify-center text-white text-sm font-bold shadow-sm`}
                  >
                    {getInitials(editingUser.name)}
                  </motion.div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Edit User</h2>
                      <motion.div
                        initial={{ opacity: 0, scale: 0 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.35, type: 'spring', stiffness: 300 }}
                        className="p-1 rounded-md bg-blue-100 dark:bg-blue-900/30"
                      >
                        <PencilSquareIcon className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      </motion.div>
                    </div>
                    <p className="text-sm text-zinc-500 dark:text-zinc-400">
                      {editingUser.name}
                      <span className="mx-1 text-zinc-300 dark:text-zinc-600">&middot;</span>
                      <span className="text-zinc-400 dark:text-zinc-500">@{editingUser.username || editingUser.email.split('@')[0]}</span>
                    </p>
                  </div>
                </div>
                <motion.button
                  whileHover={{ scale: 1.1, rotate: 90 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setEditingUser(null)}
                  className="p-2 rounded-xl text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  <XMarkIcon className="w-5 h-5" />
                </motion.button>
              </motion.div>

              {/* User quick info */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.3, duration: 0.3 }}
                className="flex items-center gap-3 px-6 py-3 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-800/20"
              >
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
                  <span>
                    Email: <span className="font-medium text-zinc-700 dark:text-zinc-300">{editingUser.email}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    Status:{' '}
                    <span className={`inline-flex items-center gap-1 font-semibold ${
                      editingUser.is_active ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${editingUser.is_active ? 'bg-emerald-500' : 'bg-red-400'}`} />
                      {editingUser.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </span>
                  {editingUser.roles.length > 0 && (
                    <span>
                      Role: <span className="font-medium text-zinc-700 dark:text-zinc-300 capitalize">{editingUser.roles.map(r => r.name.replace('_', ' ')).join(', ')}</span>
                    </span>
                  )}
                </div>
              </motion.div>

              {/* Edit Panel Body */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.35, duration: 0.4 }}
                className="flex-1 overflow-y-auto p-6"
              >
                <UserForm
                  key={editingUser.id}
                  roles={roles}
                  initialData={{
                    name: editingUser.name,
                    email: editingUser.email,
                    username: editingUser.username,
                    role_id: editingUser.roles.length > 0 ? editingUser.roles[0].id.toString() : '',
                  }}
                  isEditing={true}
                  isSlidePanel={true}
                  onSubmit={handleEditSubmit}
                  onCancel={() => setEditingUser(null)}
                />
              </motion.div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}
