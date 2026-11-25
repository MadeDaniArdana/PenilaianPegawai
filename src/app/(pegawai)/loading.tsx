export default function Memuat() {
  return (
    <div aria-busy="true" aria-label="Memuat" className="grid animate-pulse gap-3 p-6">
      <div className="h-8 w-48 rounded bg-muted" />
      <div className="h-40 rounded bg-muted" />
    </div>
  );
}
