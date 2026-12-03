'use client';

import { useId, useState, type ReactNode } from 'react';

type Point = { label: string; count: number };
type BreakdownSeries = { name: string; counts: number[] };
const colors = ['#059669', '#d97706', '#9333ea', '#e11d48', '#0891b2', '#4f46e5', '#65a30d', '#c026d3'];
const curve = (points: { x: number; y: number }[]) => points.reduce((path, point, index) => {
  if (!index) return `M ${point.x} ${point.y}`;
  const previous = points[index - 1];
  const middle = (previous.x + point.x) / 2;
  return `${path} C ${middle} ${previous.y}, ${middle} ${point.y}, ${point.x} ${point.y}`;
}, '');
const width = 1000;
const height = 260;
const left = 48;
const right = 984;
const top = 20;
const bottom = 240;
const dateLabel = (date: string) => new Intl.DateTimeFormat('pl', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));

export default function TrafficChart({ series, sources = [], domains = [], header }: { series: Point[]; sources?: BreakdownSeries[]; domains?: BreakdownSeries[]; header?: ReactNode }) {
  const id = useId();
  const [breakdown, setBreakdown] = useState<'sources' | 'domains'>('sources');
  const groups = breakdown === 'sources' ? sources : domains;
  const breakdownLabel = breakdown === 'sources' ? 'źródeł ruchu' : 'domen';
  const [active, setActive] = useState<number | null>(null);
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const peak = Math.max(1, ...series.map(point => point.count));
  const magnitude = 10 ** Math.floor(Math.log10(peak));
  const ceiling = Math.ceil(peak / magnitude) * magnitude;
  const points = series.map((point, index) => ({
    ...point,
    x: series.length === 1 ? (left + right) / 2 : left + index / (series.length - 1) * (right - left),
    y: bottom - point.count / ceiling * (bottom - top),
  }));
  if (!points.length) return null;
  // Horizontal tangents keep the curve smooth without inventing peaks between days.
  const line = curve(points);
  const breakdownLines = groups.map((source, index) => ({
    ...source,
    color: colors[index % colors.length],
    dash: index < colors.length ? undefined : `${3 + Math.floor(index / colors.length) * 2} 4`,
    points: points.map((point, day) => ({ ...point, count: source.counts[day] ?? 0, y: bottom - (source.counts[day] ?? 0) / ceiling * (bottom - top) })),
  }));
  const visibleGroups = breakdownLines.filter(source => !hidden.has(`${breakdown}:${source.name}`));
  const selected = active === null ? null : points[active];

  return <div>
    <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      {header && <div className="min-w-0">{header}</div>}
    <div className="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-3">
      <span className="text-xs font-medium text-slate-500">Podział ruchu</span>
      <div role="group" aria-label="Podział ruchu na wykresie" className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
        {([{ value: 'sources', label: 'Źródła ruchu' }, { value: 'domains', label: 'Domeny' }] as const).map(option => <button
          key={option.value}
          type="button"
          aria-pressed={breakdown === option.value}
          onClick={() => { setBreakdown(option.value); setActive(null); }}
          className={`rounded-md px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#1664d8] ${breakdown === option.value ? 'bg-white text-[#1664d8] shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}
        >{option.label}</button>)}
      </div>
    </div>
    </div>
    {groups.length === 0 && <p className="mb-3 text-xs text-slate-500" role="status">Brak odsłon według {breakdownLabel} dla wybranych filtrów.</p>}
    <div
      className="relative rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-[#1664d8]/40"
      tabIndex={0}
      role="group"
      aria-label={`Wykres odsłon dziennie łącznie i według ${breakdownLabel}. Użyj strzałek w lewo i w prawo, aby odczytać wartości.`}
      onPointerMove={event => {
        const bounds = event.currentTarget.getBoundingClientRect();
        const x = (event.clientX - bounds.left) / bounds.width * width;
        setActive(Math.max(0, Math.min(points.length - 1, Math.round((x - left) / (right - left) * (points.length - 1)))));
      }}
      onPointerLeave={() => setActive(null)}
      onFocus={() => setActive(0)}
      onBlur={() => setActive(null)}
      onKeyDown={event => {
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault();
          setActive(index => Math.max(0, Math.min(points.length - 1, (index ?? 0) + (event.key === 'ArrowRight' ? 1 : -1))));
        } else if (event.key === 'Escape') setActive(null);
      }}
    >
      <svg className="block h-[220px] w-full sm:h-[280px]" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.015" />
          </linearGradient>
          <linearGradient id={`${id}-line`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#1664d8" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map(fraction => {
          const y = bottom - fraction * (bottom - top);
          return <g key={fraction}>
            <line x1={left} x2={right} y1={y} y2={y} stroke="#e2e8f0" strokeDasharray={fraction ? '4 6' : undefined} vectorEffect="non-scaling-stroke" />
            <text x={left - 12} y={y + 4} textAnchor="end" fill="#94a3b8" fontSize="12">{(ceiling * fraction).toLocaleString('pl')}</text>
          </g>;
        })}
        <path d={`${line} L ${points.at(-1)!.x} ${bottom} L ${points[0].x} ${bottom} Z`} fill={`url(#${id}-fill)`} />
        <path d={line} fill="none" stroke={`url(#${id}-line)`} strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {points.length === 1 && <circle cx={points[0].x} cy={points[0].y} r="4.5" fill="#1664d8" />}
        {visibleGroups.map(source => <g key={source.name}>
          <path d={curve(source.points)} fill="none" stroke={source.color} strokeWidth="2" strokeDasharray={source.dash} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          {points.length === 1 && <circle cx={source.points[0].x} cy={source.points[0].y} r="4" fill={source.color} />}
          {selected && active !== null && <circle cx={source.points[active].x} cy={source.points[active].y} r="4" fill={source.color} stroke="white" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />}
        </g>)}
        {selected && <g>
          <line x1={selected.x} x2={selected.x} y1={top} y2={bottom} stroke="#1664d8" strokeOpacity="0.3" strokeDasharray="4 5" vectorEffect="non-scaling-stroke" />
          <circle cx={selected.x} cy={selected.y} r="10" fill="#1664d8" fillOpacity="0.1" />
          <circle cx={selected.x} cy={selected.y} r="4.5" fill="#1664d8" stroke="white" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </g>}
      </svg>
      {selected && <div className="pointer-events-none absolute top-0 z-10 min-w-[130px] rounded-xl border border-slate-100 bg-white/95 px-4 py-3 backdrop-blur-sm" style={{ left: `${Math.max(0, Math.min(100, selected.x / width * 100))}%`, transform: `translateX(${selected.x / width < 0.2 ? '0' : selected.x / width > 0.8 ? '-100%' : '-50%'})` }}>
        <p className="text-xs text-slate-500">{dateLabel(selected.label)}</p>
        <p className="mt-1 flex items-baseline gap-2"><strong className="text-xl font-semibold tabular-nums text-slate-900">{selected.count.toLocaleString('pl')}</strong><span className="text-xs text-slate-500">odsłon</span></p>
        {visibleGroups.length > 0 && <ul className="mt-2 space-y-1 border-t border-slate-100 pt-2 text-xs">
          {visibleGroups.map(source => <li key={source.name} className="flex items-center justify-between gap-4">
            <span className="flex min-w-0 items-center gap-2"><span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: source.color }} /><span className="max-w-[160px] truncate">{source.name}</span></span>
            <strong className="tabular-nums text-slate-900">{source.points[active!].count.toLocaleString('pl')}</strong>
          </li>)}
        </ul>}
      </div>}
    </div>
    <div className={`mt-3 flex ${points.length === 1 ? "justify-center" : "justify-between"} pl-[4.8%] pr-[1.6%] text-xs text-slate-400`}>
      {Array.from(new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])).map((index, position) => <span key={position}>{dateLabel(points[index].label)}</span>)}
    </div>
    <div className="mt-5 flex flex-wrap items-center gap-2 text-xs" aria-label="Legenda wykresu">
      <span className="inline-flex items-center gap-2 px-3 py-2 text-slate-700"><span className="h-0.5 w-5 rounded bg-[#1664d8]" />Łącznie</span>
      {breakdownLines.map(source => <button key={source.name} type="button" aria-pressed={!hidden.has(`${breakdown}:${source.name}`)} title={source.name}
        className={`inline-flex max-w-full items-center gap-2 rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#1664d8] ${hidden.has(`${breakdown}:${source.name}`) ? 'border-slate-100 text-slate-400' : 'border-slate-200 bg-slate-50 text-slate-700'}`}
        onClick={() => setHidden(previous => {
          const next = new Set(previous);
          const key = `${breakdown}:${source.name}`;
          if (next.has(key)) next.delete(key); else next.add(key);
          return next;
        })}>
        <svg width="20" height="8" className="shrink-0" aria-hidden="true"><line x1="0" x2="20" y1="4" y2="4" stroke={source.color} strokeWidth="2" strokeDasharray={source.dash} /></svg>
        <span className="break-all">{source.name}</span>
      </button>)}
    </div>
    <span className="sr-only" aria-live="polite">{selected ? `${selected.label}: ${selected.count} odsłon łącznie. ${visibleGroups.map(source => `${source.name}: ${source.points[active!].count}`).join('. ')}` : ''}</span>
    <details className="sr-only focus-within:not-sr-only"><summary>Dane wykresu</summary><ul>{series.map((point, index) => <li key={point.label}>{point.label}: {point.count} odsłon łącznie<ul>{groups.map(source => <li key={source.name}>{source.name}: {source.counts[index] ?? 0} odsłon</li>)}</ul></li>)}</ul></details>
  </div>;
}
