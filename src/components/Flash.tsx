export function Flash({ error, ok }: { error?: string; ok?: string }) {
  if (!error && !ok) return null;
  return (
    <p role={error ? "alert" : "status"} className={`mb-4 rounded border px-3 py-2 text-sm ${error ? "border-red-200 bg-red-50 text-red-800" : "border-green-200 bg-green-50 text-tp-green-dark"}`}>
      {error ?? ok}
    </p>
  );
}
