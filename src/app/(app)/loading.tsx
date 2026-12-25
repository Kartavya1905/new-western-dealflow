export default function Loading() {
  return (
    <div role="status" className="space-y-4">
      <span className="sr-only">Loading</span>
      <div className="h-9 w-64 max-w-full rounded bg-line motion-safe:animate-pulse" />
      <div className="h-24 rounded-lg bg-line motion-safe:animate-pulse" />
      <div className="h-72 rounded-lg bg-line motion-safe:animate-pulse" />
    </div>
  );
}
