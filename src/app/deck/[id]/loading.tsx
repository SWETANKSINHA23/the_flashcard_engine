// /src/app/deck/[id]/loading.tsx
// Shown by Next.js App Router while the deck page fetches

export default function DeckLoading() {
  return (
    <div className="min-h-screen max-w-4xl mx-auto px-4 py-10 space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-5 h-5 bg-background-raised rounded animate-pulse" />
          <div className="h-8 w-56 bg-background-raised rounded-lg animate-pulse" />
        </div>
        <div className="flex gap-2.5">
          <div className="h-9 w-24 bg-background-raised rounded-lg animate-pulse" />
          <div className="h-9 w-20 bg-background-raised rounded-lg animate-pulse" />
        </div>
      </div>

      {/* Stats card */}
      <div className="glass-card p-6 animate-pulse">
        <div className="flex flex-col sm:flex-row gap-6">
          <div className="w-32 h-32 rounded-full bg-background-raised flex-shrink-0" />
          <div className="flex-1 space-y-3 justify-center flex flex-col">
            <div className="h-4 w-32 bg-background-raised rounded" />
            <div className="h-2.5 bg-background-raised rounded-full w-full" />
            <div className="flex gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-3 w-14 bg-background-raised rounded" />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Search + tabs */}
      <div className="space-y-3">
        <div className="h-10 bg-background-raised rounded-lg animate-pulse" />
        <div className="flex gap-1.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-8 w-20 bg-background-raised rounded-lg animate-pulse" />
          ))}
        </div>
      </div>

      {/* Card rows */}
      <div className="space-y-2.5">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="glass-card h-12 animate-pulse" />
        ))}
      </div>
    </div>
  );
}
