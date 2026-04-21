// /src/app/dashboard/loading.tsx
// Shown by Next.js App Router while the dashboard page fetches

export default function DashboardLoading() {
  return (
    <div className="min-h-screen max-w-5xl mx-auto px-4 py-10 space-y-8">
      {/* Header skeleton */}
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-8 w-32 bg-background-raised rounded-lg animate-pulse" />
          <div className="h-4 w-48 bg-background-raised rounded animate-pulse" />
        </div>
        <div className="h-10 w-36 bg-background-raised rounded-xl animate-pulse" />
      </div>

      {/* Stats bar skeleton */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="glass-card px-4 py-3.5 flex items-center gap-3 animate-pulse">
            <div className="w-9 h-9 rounded-lg bg-background-raised flex-shrink-0" />
            <div className="space-y-1.5 flex-1">
              <div className="h-5 w-10 bg-background-raised rounded" />
              <div className="h-3 w-16 bg-background-raised rounded" />
            </div>
          </div>
        ))}
      </div>

      {/* Card grid skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="glass-card p-5 space-y-4 animate-pulse">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2 flex-1">
                <div className="h-4 bg-background-raised rounded-lg w-2/3" />
                <div className="h-3 bg-background-raised rounded-lg w-1/2" />
              </div>
              <div className="h-6 w-16 bg-background-raised rounded-full" />
            </div>
            <div className="flex gap-4">
              <div className="h-3 bg-background-raised rounded w-20" />
              <div className="h-3 bg-background-raised rounded w-24" />
            </div>
            <div className="h-1.5 bg-background-raised rounded-full w-full" />
            <div className="flex gap-2.5">
              <div className="flex-1 h-10 bg-background-raised rounded-lg" />
              <div className="w-20 h-10 bg-background-raised rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
