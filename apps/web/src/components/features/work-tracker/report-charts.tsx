'use client';

import { useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

/**
 * Small SVG charts for the work reports (no chart library).
 * Palette validated with the dataviz validator against the white card surface (light mode only;
 * the app has no dark theme): series 1 blue #2a78d6, series 2 orange #eb6834 - CVD ΔE 24.7,
 * normal-vision ΔE 33.6, both >= 3:1. Text always uses ink tokens, never the series colour.
 */
export const VIZ = {
  s1: '#2a78d6',
  s2: '#eb6834',
  grid: '#e1e0d9',
  axis: '#c3c2b7',
  muted: '#898781',
  ink: '#0b0b0b',
  ink2: '#52514e',
  surface: '#ffffff',
};

function niceMax(v: number): number {
  if (v <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(v));
  const n = v / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * pow;
}

function ticks(max: number, count = 4): number[] {
  return Array.from({ length: count + 1 }, (_, i) => Math.round((max / count) * i));
}

const shortDay = (day: string) =>
  new Date(`${day}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export function LegendKey({
  color,
  label,
  kind = 'line',
}: {
  color: string;
  label: string;
  kind?: 'line' | 'rect';
}) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
      {kind === 'line' ? (
        <span
          className="inline-block h-0.5 w-4 rounded-full"
          style={{ background: color }}
          aria-hidden="true"
        />
      ) : (
        <span
          className="inline-block h-2.5 w-2.5 rounded-sm"
          style={{ background: color }}
          aria-hidden="true"
        />
      )}
      {label}
    </span>
  );
}

interface Series {
  key: string;
  label: string;
  color: string;
}

/** Line chart over days, with a crosshair tooltip (pointer and arrow keys) */
export function DailyTrendChart({
  data,
  series,
}: {
  data: Array<{ day: string } & Record<string, number | string>>;
  series: Series[];
}) {
  const W = 720;
  const H = 240;
  const m = { top: 16, right: 40, bottom: 28, left: 36 };
  const iw = W - m.left - m.right;
  const ih = H - m.top - m.bottom;
  const max = niceMax(
    Math.max(1, ...data.flatMap((d) => series.map((s) => Number(d[s.key]) || 0)))
  );
  const x = (i: number) => m.left + (data.length <= 1 ? iw / 2 : (i / (data.length - 1)) * iw);
  const y = (v: number) => m.top + ih - (v / max) * ih;
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const titleId = useId();

  const paths = useMemo(
    () =>
      series.map((s) =>
        data
          .map(
            (d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(Number(d[s.key]) || 0).toFixed(1)}`
          )
          .join(' ')
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, series, max]
  );

  const onMove = (e: PointerEvent<SVGRectElement>) => {
    const box = svgRef.current?.getBoundingClientRect();
    if (!box || data.length === 0) return;
    const px = ((e.clientX - box.left) / box.width) * W;
    const i = Math.round(((px - m.left) / iw) * (data.length - 1));
    setHover(Math.max(0, Math.min(data.length - 1, i)));
  };
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === 'ArrowRight') setHover((h) => Math.min(data.length - 1, (h ?? -1) + 1));
    if (e.key === 'ArrowLeft') setHover((h) => Math.max(0, (h ?? data.length) - 1));
    if (e.key === 'Escape') setHover(null);
  };

  const labelEvery = Math.max(1, Math.ceil(data.length / 7));
  const last = data.length - 1;
  const tipLeft = hover === null ? 0 : (x(hover) / W) * 100;

  return (
    <div className="relative">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full touch-none select-none outline-none focus-visible:ring-2 focus-visible:ring-brand"
        role="img"
        aria-labelledby={titleId}
        tabIndex={0}
        onKeyDown={onKey}
        onBlur={() => setHover(null)}
      >
        <title id={titleId}>
          {series.map((s) => s.label).join(' and ')} per day. Use the arrow keys to read each day.
        </title>
        {ticks(max).map((t) => (
          <g key={t}>
            <line
              x1={m.left}
              x2={W - m.right}
              y1={y(t)}
              y2={y(t)}
              stroke={t === 0 ? VIZ.axis : VIZ.grid}
              strokeWidth={1}
            />
            <text
              x={m.left - 8}
              y={y(t) + 4}
              textAnchor="end"
              fontSize={11}
              fill={VIZ.muted}
              className="tabular-nums"
            >
              {t}
            </text>
          </g>
        ))}
        {data.map((d, i) =>
          i % labelEvery === 0 || i === last ? (
            <text key={d.day} x={x(i)} y={H - 8} textAnchor="middle" fontSize={11} fill={VIZ.muted}>
              {shortDay(d.day)}
            </text>
          ) : null
        )}
        {series.map((s, si) => (
          <path
            key={s.key}
            d={paths[si]}
            fill="none"
            stroke={s.color}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
        {/* End markers + end values (selective labels) */}
        {last >= 0 &&
          series.map((s) => (
            <g key={s.key}>
              <circle
                cx={x(last)}
                cy={y(Number(data[last][s.key]) || 0)}
                r={5}
                fill={s.color}
                stroke={VIZ.surface}
                strokeWidth={2}
              />
            </g>
          ))}
        {hover !== null && (
          <g pointerEvents="none">
            <line
              x1={x(hover)}
              x2={x(hover)}
              y1={m.top}
              y2={m.top + ih}
              stroke={VIZ.axis}
              strokeWidth={1}
            />
            {series.map((s) => (
              <circle
                key={s.key}
                cx={x(hover)}
                cy={y(Number(data[hover][s.key]) || 0)}
                r={5}
                fill={s.color}
                stroke={VIZ.surface}
                strokeWidth={2}
              />
            ))}
          </g>
        )}
        <rect
          x={m.left}
          y={m.top}
          width={iw}
          height={ih}
          fill="transparent"
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
        />
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute top-2 z-10 min-w-[140px] -translate-x-1/2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg"
          style={{ left: `clamp(80px, ${tipLeft}%, calc(100% - 80px))` }}
          role="status"
        >
          <p className="mb-1 text-slate-500">{shortDay(data[hover].day)}</p>
          {series.map((s) => (
            <p key={s.key} className="flex items-center gap-2">
              <span
                className="inline-block h-0.5 w-3 rounded-full"
                style={{ background: s.color }}
                aria-hidden="true"
              />
              <span className="font-semibold tabular-nums text-slate-900">
                {Number(data[hover][s.key]) || 0}
              </span>
              <span className="text-slate-500">{s.label}</span>
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

/** Horizontal bars (one or two series per row); the bar is the hover target */
export function HBarChart({
  rows,
  series,
}: {
  rows: Array<{ label: string; values: number[] }>;
  series: Series[];
}) {
  const [hover, setHover] = useState<{ row: number; s: number } | null>(null);
  const max = Math.max(1, ...rows.flatMap((r) => r.values));
  const thickness = series.length > 1 ? 10 : 16;

  return (
    <div className="space-y-3" role="list">
      {rows.map((r, ri) => (
        <div
          key={r.label}
          role="listitem"
          className="grid grid-cols-[minmax(0,140px)_1fr] items-center gap-3"
        >
          <span className="truncate text-sm text-slate-700" title={r.label}>
            {r.label}
          </span>
          <div className="space-y-0.5">
            {series.map((s, si) => {
              const v = r.values[si] ?? 0;
              const w = (v / max) * 100;
              const active = hover?.row === ri && hover.s === si;
              return (
                <div key={s.key} className="flex items-center gap-2">
                  <div
                    className="relative flex-1"
                    onPointerEnter={() => setHover({ row: ri, s: si })}
                    onPointerLeave={() => setHover(null)}
                    onFocus={() => setHover({ row: ri, s: si })}
                    onBlur={() => setHover(null)}
                    tabIndex={0}
                    aria-label={`${r.label}, ${s.label}: ${v}`}
                    style={{ paddingTop: 2, paddingBottom: 2 }}
                  >
                    <div
                      className="transition-[filter]"
                      style={{
                        width: v ? `max(${w}%, 4px)` : 0,
                        height: thickness,
                        background: s.color,
                        borderRadius: '0 4px 4px 0',
                        filter: active ? 'brightness(1.12)' : undefined,
                      }}
                    />
                    {active && (
                      <span className="pointer-events-none absolute -top-8 left-0 z-10 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2 py-1 text-xs shadow">
                        <span className="font-semibold text-slate-900">{v}</span>{' '}
                        <span className="text-slate-500">
                          {s.label} · {r.label}
                        </span>
                      </span>
                    )}
                  </div>
                  <span className="w-8 shrink-0 text-right text-xs tabular-nums text-slate-600">
                    {v}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
