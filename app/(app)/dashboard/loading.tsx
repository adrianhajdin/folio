/** Shown while the account check runs. Same frame as the page, so nothing jumps. */
export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-[680px] py-14 md:py-20" aria-busy="true" aria-label="Loading">
      <div className="h-4 w-24 animate-pulse rounded-full bg-mint-2" />
      <div className="mt-5 h-12 w-3/4 animate-pulse rounded-xl bg-mint-2" />
      <div className="mt-8 h-44 animate-pulse rounded-[22px] bg-mint-2" />
    </div>
  );
}
