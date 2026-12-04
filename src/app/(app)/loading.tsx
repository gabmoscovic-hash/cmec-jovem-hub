export default function Carregando() {
  return (
    <div role="status" aria-live="polite" className="space-y-4">
      <span className="sr-only">Carregando…</span>
      <div className="h-8 w-56 animate-pulse rounded-lg bg-rosa-100/60" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-superficie ring-1 ring-linha" />)}
      </div>
      <div className="h-64 animate-pulse rounded-xl bg-superficie ring-1 ring-linha" />
    </div>
  );
}
