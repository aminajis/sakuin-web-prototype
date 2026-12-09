interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className = '' }: SkeletonProps) {
  return (
    <div
      className={`animate-pulse bg-slate-200/80 rounded-xl ${className}`}
      aria-hidden="true"
    />
  );
}

export function StatCardSkeleton() {
  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
      <div className="space-y-2.5 flex-1">
        <Skeleton className="h-3 w-28 rounded-md" />
        <Skeleton className="h-7 w-32 rounded-lg" />
      </div>
      <Skeleton className="w-11 h-11 rounded-xl shrink-0 ml-4" />
    </div>
  );
}

export function TableRowsSkeleton({
  rows = 5,
  cols = 5,
}: {
  rows?: number;
  cols?: number;
}) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <tr key={rowIdx} className="border-b border-slate-100 last:border-b-0">
          {Array.from({ length: cols }).map((__, colIdx) => (
            <td key={colIdx} className="px-6 py-4">
              <Skeleton
                className={`h-4 rounded-md ${
                  colIdx === 0 ? 'w-36' : colIdx === cols - 1 ? 'w-20' : 'w-24'
                }`}
              />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

export function ProductGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-slate-50 border border-slate-200/70 p-3 rounded-2xl space-y-3"
        >
          <div className="flex items-center space-x-2">
            <Skeleton className="w-8 h-8 rounded-xl shrink-0" />
            <div className="space-y-1.5 flex-1">
              <Skeleton className="h-3.5 w-3/4 rounded-md" />
              <Skeleton className="h-2.5 w-1/2 rounded-md" />
            </div>
          </div>
          <div className="flex justify-between items-center pt-1 border-t border-slate-200/50">
            <Skeleton className="h-3.5 w-16 rounded-md" />
            <Skeleton className="h-4 w-12 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function WaliDashboardSkeleton() {
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-2">
        <Skeleton className="h-5 w-28 rounded-full" />
        <Skeleton className="h-7 w-60 rounded-lg" />
        <Skeleton className="h-3.5 w-72 rounded-md" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
          <Skeleton className="h-3 w-24 rounded-md" />
          <Skeleton className="h-8 w-40 rounded-lg" />
          <Skeleton className="h-3 w-full rounded-md mt-4" />
        </div>
        <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm md:col-span-2 space-y-4">
          <Skeleton className="h-3 w-40 rounded-md" />
          <div className="grid grid-cols-2 gap-4">
            <Skeleton className="h-10 w-full rounded-lg" />
            <Skeleton className="h-10 w-full rounded-lg" />
            <Skeleton className="h-10 w-full rounded-lg" />
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
        <Skeleton className="h-5 w-52 rounded-lg" />
        <div className="divide-y divide-slate-100 space-y-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="pt-3 first:pt-0 space-y-2">
              <div className="flex justify-between">
                <Skeleton className="h-4 w-32 rounded-full" />
                <Skeleton className="h-3 w-28 rounded-md" />
              </div>
              <Skeleton className="h-4 w-full rounded-md" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
