export function HeroSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="h-[460px] md:h-[520px] w-full animate-pulse rounded-2xl border border-white/10 bg-surface"
    />
  );
}

export function EventCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="animate-pulse overflow-hidden rounded-2xl border border-white/10 bg-surface"
    >
      <div className="aspect-[16/10] w-full bg-elevated" />
      <div className="space-y-3 p-4">
        <div className="h-3 w-24 rounded bg-elevated" />
        <div className="h-5 w-4/5 rounded bg-elevated" />
        <div className="h-4 w-2/3 rounded bg-elevated" />
        <div className="flex items-center justify-between pt-2">
          <div className="h-4 w-16 rounded bg-elevated" />
          <div className="h-4 w-20 rounded bg-elevated" />
        </div>
      </div>
    </div>
  );
}

export function TicketSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="h-44 animate-pulse rounded-2xl border border-white/10 bg-surface"
    />
  );
}
