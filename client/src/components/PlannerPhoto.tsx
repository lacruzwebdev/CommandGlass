import { useLayoutEffect, useRef, useState } from 'react';
import { useLang } from '../lang';
import type { plannerCatalog } from '../../../modules/planner/index.ts';

type View = typeof plannerCatalog[number]['views'][number];
// Opaque bounds (alpha >= 32) of the bundled square photographs, in source pixels.
const bounds: Record<string, [number, number, number, number]> = {
  thumb: [138, 25, 265, 498], face: [164, 24, 212, 501], index: [128, 27, 284, 499],
  trigger: [163, 26, 214, 503], angled: [67, 99, 463, 392], front: [95, 140, 411, 283],
};
export function PlannerPhoto({ view, mirrored, zoom, adjust, zone, select, hover, highlight }: {
  view: View; mirrored: boolean; zoom: number; adjust: (delta: number) => void;
  zone: string; select: (zone: string) => void; hover: string; highlight: (zone: string) => void;
}) {
  const { t } = useLang();
  const stage = useRef<HTMLDivElement>(null);
  const [[width, height], resize] = useState<[number, number]>([1, 1]);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => resize([entry!.contentRect.width, entry!.contentRect.height]));
    observer.observe(stage.current!);
    return () => observer.disconnect();
  }, []);
  const [x, y, w, h] = bounds[view.id]!;
  const scale = Math.max(.01, Math.min((width - 120) / w, (height - 38) / h)) * zoom;
  const size = view.id === 'front' || view.id === 'angled' ? 600 : 540;
  const left = (width - w * scale) / 2 - (mirrored ? size - x - w : x) * scale;
  const top = (height - h * scale) / 2 - y * scale;
  const spots = view.hotspots.filter((s, i, all) => all.findIndex(p => p.zone === s.zone) === i)
    .map(s => ({ zone: s.zone, x: left + (mirrored ? 1 - s.x : s.x) * size * scale, y: top + s.y * size * scale }))
    .sort((a, b) => a.x - b.x);
  const middle = Math.ceil(spots.length / 2);
  const labels = [spots.slice(0, middle), spots.slice(middle)].flatMap((group, side) => {
    group.sort((a, b) => a.y - b.y);
    const gap = Math.min(42, (height - 36) / Math.max(1, group.length - 1));
    let previous = 18 - gap;
    return group.map((spot, i) => {
      const labelY = Math.min(height - 18 - (group.length - i - 1) * gap, Math.max(previous + gap, spot.y));
      previous = labelY;
      const labelWidth = Math.max(38, spot.zone.length * 8 + 14);
      const labelX = side === 0 ? 4 + labelWidth / 2 : width - 4 - labelWidth / 2;
      const portX = labelX + (side === 0 ? 1 : -1) * labelWidth / 2;
      return { ...spot, labelX, labelY, labelWidth, portX };
    });
  });
  return <div className="planner-photo" ref={stage} onWheel={event => adjust(event.deltaY < 0 ? .15 : -.15)}>
    <img src={view.image} alt={view.name} style={{ left, top, width: size * scale, height: size * scale, transform: mirrored ? 'scaleX(-1)' : undefined }} />
    <svg aria-hidden="true" width="100%" height="100%">
      {labels.map(s => <g key={s.zone} className={(hover || zone) === s.zone ? 'lit' : ''}>
        <line x1={s.x} y1={s.y} x2={s.portX} y2={s.labelY} /><circle cx={s.x} cy={s.y} r="3" />
      </g>)}
    </svg>
    {labels.map(s => <button key={s.zone} style={{ left: s.labelX, top: s.labelY, width: s.labelWidth }}
      aria-label={`${t('Foto', 'Photo')}: ${s.zone.toUpperCase()}`} aria-pressed={zone === s.zone}
      onMouseEnter={() => highlight(s.zone)} onMouseLeave={() => highlight('')}
      onFocus={() => highlight(s.zone)} onBlur={() => highlight('')} onClick={() => select(s.zone)}>{s.zone.toUpperCase()}</button>)}
  </div>;
}
