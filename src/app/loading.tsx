export default function Loading() {
  return (
    <div
      role="status"
      aria-label="Loading A3 Prime Store"
      className="fixed inset-0 z-[100] grid place-items-center bg-background"
    >
      <div className="text-center">
        <div className="text-7xl font-black tracking-tighter text-[var(--brand-blue)]">
          A<span className="text-[var(--brand-orange)]">3</span>
        </div>
        <div className="mt-2 text-xs font-bold tracking-[.22em]">PRIME STORE</div>
        <div className="mt-5 h-1 overflow-hidden rounded-full bg-muted">
          <div className="a3-progress h-full w-1/2 rounded-full bg-[var(--brand-orange)]" />
        </div>
      </div>
    </div>
  );
}
