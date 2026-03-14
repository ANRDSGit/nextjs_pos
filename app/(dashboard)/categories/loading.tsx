export default function Loading() {
  return (
    <div className="h-full flex flex-col space-y-5 animate-pulse">
      {/* Stats skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="relative bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200 dark:border-zinc-700 p-5 overflow-hidden">
            <div className="h-1 absolute top-0 left-0 right-0 bg-zinc-200 dark:bg-zinc-800" />
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
              <div className="space-y-2">
                <div className="h-3 w-20 rounded bg-zinc-200 dark:bg-zinc-800" />
                <div className="h-6 w-12 rounded bg-zinc-200 dark:bg-zinc-800" />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Toolbar skeleton */}
      <div className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200 dark:border-zinc-700 p-4">
        <div className="flex gap-3 items-center">
          <div className="h-10 w-72 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
          <div className="flex-1" />
          <div className="h-10 w-36 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
        </div>
      </div>

      {/* Table skeleton */}
      <div className="flex-1 bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200 dark:border-zinc-700 overflow-hidden">
        <div className="px-5 py-3 bg-zinc-50/80 dark:bg-zinc-800/30 border-b border-zinc-200 dark:border-zinc-700">
          <div className="flex gap-4">
            <div className="h-4 w-8 rounded bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-4 flex-1 rounded bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-4 w-40 rounded bg-zinc-200 dark:bg-zinc-800 hidden sm:block" />
            <div className="h-4 flex-1 rounded bg-zinc-200 dark:bg-zinc-800 hidden md:block" />
            <div className="h-4 w-24 rounded bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-4 w-32 rounded bg-zinc-200 dark:bg-zinc-800" />
          </div>
        </div>
        {[...Array(6)].map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-5 py-4 border-b border-zinc-200 dark:border-zinc-700 last:border-0">
            <div className="w-10 h-10 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-4 flex-1 rounded bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-4 w-32 rounded bg-zinc-200 dark:bg-zinc-800 hidden sm:block" />
            <div className="h-4 flex-1 rounded bg-zinc-200 dark:bg-zinc-800 hidden md:block" />
            <div className="h-6 w-20 rounded-lg bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-4 w-24 rounded bg-zinc-200 dark:bg-zinc-800" />
          </div>
        ))}
      </div>
    </div>
  )
}
