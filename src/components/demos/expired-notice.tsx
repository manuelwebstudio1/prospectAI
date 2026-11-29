export function ExpiredNotice({ name }: { name: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
      <div className="max-w-md rounded-2xl border bg-white p-8 text-center">
        <p className="text-sm font-semibold uppercase tracking-wide text-neutral-500">Link expired</p>
        <h1 className="mt-3 text-2xl font-bold">{name}</h1>
        <p className="mt-3 text-sm text-muted-foreground">This website preview is no longer available.</p>
      </div>
    </div>
  );
}
