/** Shown while the account check and the site list load. Same frame as the page, so nothing jumps. */
export default function Loading() {
  return (
    <div className="w-full py-10 md:py-14" aria-busy="true" aria-label="Loading your sites">
      <div className="mb-8 flex items-end gap-6">
        <div className="flex-1">
          <div className="h-4 w-20 animate-pulse rounded-full bg-mint-2" />
          <div className="mt-3 h-10 w-56 animate-pulse rounded-xl bg-mint-2" />
        </div>
        <div className="h-9 w-28 animate-pulse rounded-full bg-mint-2" />
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="overflow-hidden rounded-[18px] border border-line bg-white">
            <div className="aspect-[16/10] animate-pulse bg-mint-2" />
            <div className="space-y-2 px-4 py-3.5">
              <div className="h-4 w-2/3 animate-pulse rounded-full bg-mint-2" />
              <div className="h-3 w-1/3 animate-pulse rounded-full bg-mint-2" />
            </div>
            <div className="flex h-[58px] items-center border-t border-line px-4">
              <div className="h-3 w-1/2 animate-pulse rounded-full bg-mint-2" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
