// /src/app/study/[id]/loading.tsx
// Shown by Next.js App Router while the study page initialises

export default function StudyLoading() {
  return (
    <div className="min-h-screen flex flex-col items-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-2xl mx-auto space-y-8 animate-pulse">
        {/* Progress header */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="h-4 w-40 bg-background-raised rounded" />
            <div className="h-4 w-20 bg-background-raised rounded" />
          </div>
          <div className="h-1.5 bg-background-raised rounded-full" />
          <div className="flex gap-4">
            <div className="h-3 w-20 bg-background-raised rounded" />
            <div className="h-3 w-16 bg-background-raised rounded" />
            <div className="h-3 w-20 bg-background-raised rounded" />
          </div>
        </div>

        {/* Flashcard skeleton */}
        <div
          className="w-full rounded-2xl bg-background-card border border-border"
          style={{ minHeight: 280 }}
        />

        {/* Grade buttons */}
        <div className="grid grid-cols-3 gap-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-20 bg-background-raised rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  );
}
