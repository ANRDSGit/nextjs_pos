'use client'

import { motion } from 'motion/react'
import { PencilSquareIcon, ArrowLeftIcon } from '@heroicons/react/24/outline'
import Link from 'next/link'
import UserForm from '@/components/Users/UserForm'
import { updateUser } from '@/app/actions/users'
import { User, Role, UserFormData } from '@/app/(dashboard)/users/types'

interface EditUserClientProps {
  user: User
  roles: Role[]
  initialData: UserFormData
  userId: number
}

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

export default function EditUserClient({ user, roles, initialData, userId }: EditUserClientProps) {
  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Back link */}
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      >
        <Link
          href="/users"
          className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-white transition-colors group"
        >
          <ArrowLeftIcon className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
          Back to users
        </Link>
      </motion.div>

      {/* Header with avatar */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="flex items-center gap-4"
      >
        <motion.div
          initial={{ scale: 0, rotate: -180 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ delay: 0.15, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${getAvatarColor(user.name)} flex items-center justify-center text-white text-lg font-bold shadow-lg`}
        >
          {getInitials(user.name)}
        </motion.div>
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">Edit User</h1>
            <motion.div
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.3, type: 'spring', stiffness: 300 }}
              className="p-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-900/30"
            >
              <PencilSquareIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </motion.div>
          </div>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="text-sm text-zinc-500 dark:text-zinc-400"
          >
            Editing <span className="font-medium text-zinc-700 dark:text-zinc-300">{user.name}</span>
            <span className="mx-1.5 text-zinc-300 dark:text-zinc-600">&middot;</span>
            <span className="text-zinc-400 dark:text-zinc-500">@{user.username || user.email.split('@')[0]}</span>
          </motion.p>
        </div>
      </motion.div>

      {/* User info card */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="flex items-center gap-3 p-3.5 rounded-xl bg-zinc-50/80 dark:bg-zinc-800/30 border border-zinc-200/70 dark:border-zinc-700/50"
      >
        <div className="flex-1 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
          <span>
            Email: <span className="font-medium text-zinc-700 dark:text-zinc-300">{user.email}</span>
          </span>
          <span>
            Status:{' '}
            <span
              className={`inline-flex items-center gap-1 font-semibold ${
                user.is_active ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${user.is_active ? 'bg-emerald-500' : 'bg-red-400'}`} />
              {user.is_active ? 'Active' : 'Inactive'}
            </span>
          </span>
          {user.roles.length > 0 && (
            <span>
              Role:{' '}
              <span className="font-medium text-zinc-700 dark:text-zinc-300 capitalize">
                {user.roles.map(r => r.name.replace('_', ' ')).join(', ')}
              </span>
            </span>
          )}
        </div>
      </motion.div>

      {/* Form */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      >
        <UserForm
          roles={roles}
          initialData={initialData}
          isEditing={true}
          onSubmit={updateUser.bind(null, userId)}
        />
      </motion.div>
    </div>
  )
}
