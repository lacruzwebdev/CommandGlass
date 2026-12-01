import { useLayoutEffect, useRef, useState } from 'react';
import { useLang } from '../lang';
import type { plannerCatalog } from '../../../modules/planner/consult.ts';

type View = typeof plannerCatalog[number]['views'][number];
type Anchor = { zone: string; x: number; y: number };
type Slot = { labelX: number; labelY: number; portX: number; portY: number };

function placeLabels(anchors: Anchor[], width: number, height: number, labelWidth: number) {
  const slots: Slot[] = [];
  const columns = Math.floor((width - 8) / (labelWidth + 6));
  const rows = Math.floor((height - 76) / 38);
  for (let i = 0; i < columns; i++) {
    const x = width / 2 + (i - (columns - 1) / 2) * (labelWidth + 6);
    slots.push({ labelX: x, labelY: 20, portX: x, portY: 36 },
      { labelX: x, labelY: height - 20, portX: x, portY: height - 36 });
  }
  for (let i = 0; i < rows; i++) {
    const y = height / 2 + (i - (rows - 1) / 2) * 38;
    slots.push({ labelX: 4 + labelWidth / 2, labelY: y, portX: 4 + labelWidth, portY: y },
      { labelX: width - 4 - labelWidth / 2, labelY: y, portX: width - 4 - labelWidth, portY: y });
  }
  if (slots.length < anchors.length) return []; // The stage has not been measured yet.
  const distance = (a: Anchor, s: Slot) => Math.hypot(a.x - s.portX, a.y - s.portY);
  const free = new Set(slots);
  const targets = anchors.map(a => {
    const nearest = [...free].reduce((best, s) => distance(a, best) <= distance(a, s) ? best : s);
    free.delete(nearest);
    return nearest;
  });
  // Swapping the ends of two crossing segments shortens their total length.
  // Keep the perimeter fixed and improve matches until no pair benefits.
  let changed: boolean;
  do {
    changed = false;
    for (const [i, a] of anchors.entries()) {
      for (let j = i + 1; j < anchors.length; j++) {
        const b = anchors[j]!, first = targets[i]!, second = targets[j]!;
        if (distance(a, second) + distance(b, first) + .001 < distance(a, first) + distance(b, second)) {
          targets[i] = second; targets[j] = first; changed = true;
        }
      }
    }
  } while (changed);
  return anchors.map((a, i) => ({ ...a, ...targets[i]! }));
}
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
  const label = (zone: string) => {
    if (zone === 'mode-selector') return t('MODO', 'MODE');
    if (zone === 'rapid-fire') return t('RÁPIDO', 'RAPID');
    if (zone === 'trigger') return t('GATILLO', 'TRIGGER');
    return zone.toUpperCase();
  };
  const labelWidth = Math.max(38, ...view.hotspots.map(s => label(s.zone).length * 8 + 14));
  const scale = Math.max(.01, Math.min((width - 2 * (labelWidth + 12)) / w, (height - 84) / h)) * zoom;
  const size = view.id === 'front' || view.id === 'angled' ? 600 : 540;
  const left = (width - w * scale) / 2 - (mirrored ? size - x - w : x) * scale;
  const top = (height - h * scale) / 2 - y * scale;
  const areaWidth = Math.min(width, w * scale + 2 * (labelWidth + 12));
  const offset = (width - areaWidth) / 2;
  const spots = view.hotspots.map(s => ({ zone: s.zone,
    x: left - offset + (mirrored ? 1 - s.x : s.x) * size * scale, y: top + s.y * size * scale }));
  const labels = placeLabels(spots, areaWidth, height, labelWidth);
  return <div className="planner-photo" ref={stage} onWheel={event => adjust(event.deltaY < 0 ? .15 : -.15)}>
    <img src={view.image} alt={view.name} style={{ left, top, width: size * scale, height: size * scale, transform: mirrored ? 'scaleX(-1)' : undefined }} />
    <svg aria-hidden="true" width="100%" height="100%">
      {labels.map(s => <g key={s.zone} className={(hover || zone) === s.zone ? 'lit' : ''} transform={`translate(${offset},0)`}>
        <line x1={s.x} y1={s.y} x2={s.portX} y2={s.portY} /><circle cx={s.x} cy={s.y} r="3" />
      </g>)}
    </svg>
    {labels.map(s => <button key={s.zone} style={{ left: s.labelX + offset, top: s.labelY, width: labelWidth }}
      aria-label={`${t('Foto', 'Photo')}: ${s.zone.toUpperCase()}`} aria-pressed={zone === s.zone}
      onMouseEnter={() => highlight(s.zone)} onMouseLeave={() => highlight('')}
      onFocus={() => highlight(s.zone)} onBlur={() => highlight('')} onClick={() => select(s.zone)}>{label(s.zone)}</button>)}
  </div>;
}
