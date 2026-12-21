/** Dependency-free accessible SVG bar chart (server component). */
export function BarChart({ title, data, color = "#138628" }: { title: string; data: { label: string; value: number }[]; color?: string }) {
  const W = 640, H = 180, P = { l: 36, r: 8, t: 10, b: 24 };
  const max = Math.max(1, ...data.map((d) => d.value));
  const bw = (W - P.l - P.r) / Math.max(1, data.length);
  const step = Math.ceil(data.length / 8);
  return (
    <figure className="rounded border border-tp-line bg-white p-4">
      <figcaption className="mb-2 text-sm font-semibold">{title}</figcaption>
      {data.every((d) => d.value === 0) ? <p className="py-10 text-center text-sm text-tp-muted">No data in this period yet.</p> : (
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}. Highest value ${max}.`} className="w-full">
          <title>{title}</title>
          {[0, 0.5, 1].map((f) => <g key={f}><line x1={P.l} x2={W - P.r} y1={P.t + (H - P.t - P.b) * (1 - f)} y2={P.t + (H - P.t - P.b) * (1 - f)} stroke="#e4e8e6" /><text x={P.l - 4} y={P.t + (H - P.t - P.b) * (1 - f) + 4} textAnchor="end" fontSize="10" fill="#5b6168">{Math.round(max * f)}</text></g>)}
          {data.map((d, i) => { const h = ((H - P.t - P.b) * d.value) / max; return (
            <g key={d.label}><rect x={P.l + i * bw + bw * 0.12} y={H - P.b - h} width={bw * 0.76} height={h} fill={color} rx="1"><title>{`${d.label}: ${d.value}`}</title></rect>
              {i % step === 0 && <text x={P.l + i * bw + bw / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="#5b6168">{d.label}</text>}</g>); })}
        </svg>)}
    </figure>
  );
}
