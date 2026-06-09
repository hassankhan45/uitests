/**
 * Saved segments — named, shareable filter views. Filter state already lives
 * in the URL; a segment is just a name + that query string, persisted locally.
 */

export interface Segment {
  id: string;
  name: string;
  search: string; // URL query string, e.g. "category=HVAC&state=TX&empMin=10"
  createdAt: string;
}

const KEY = 'ao.mll.segments.v1';

const DEFAULTS: Segment[] = [
  {
    id: 'seg_default_1',
    name: 'HVAC in TX · ready to work',
    search: 'category=HVAC&state=TX&empMin=10&empMax=50&hasWebsite=1&status=new',
    createdAt: '2026-05-01T00:00:00Z',
  },
  {
    id: 'seg_default_2',
    name: 'High fit · untouched',
    search: 'minFit=80&status=new&sort=fitScore&dir=desc',
    createdAt: '2026-05-01T00:00:00Z',
  },
];

export function loadSegments(): Segment[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    return JSON.parse(raw) as Segment[];
  } catch {
    return DEFAULTS;
  }
}

export function saveSegments(segments: Segment[]): void {
  localStorage.setItem(KEY, JSON.stringify(segments));
}

export function addSegment(name: string, search: string): Segment[] {
  const next = [
    ...loadSegments(),
    { id: `seg_${Date.now().toString(36)}`, name, search, createdAt: new Date().toISOString() },
  ];
  saveSegments(next);
  return next;
}

export function removeSegment(id: string): Segment[] {
  const next = loadSegments().filter((s) => s.id !== id);
  saveSegments(next);
  return next;
}
