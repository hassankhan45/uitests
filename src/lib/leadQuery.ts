/**
 * LeadQuery ⇄ URLSearchParams. Filter state lives in the URL, which is what
 * makes views shareable and saved segments possible.
 */
import type { LeadQuery, LeadSortKey, LeadSource, LeadStatus } from '../types';
import { LEAD_SOURCES, LEAD_STATUSES } from '../types';

const SORT_KEYS: LeadSortKey[] = [
  'name', 'category', 'state', 'estimatedRevenue', 'numberOfEmployees', 'fitScore', 'status', 'createdAt',
];

function num(v: string | null): number | undefined {
  if (v === null || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

export function parseLeadQuery(sp: URLSearchParams): LeadQuery {
  const status = sp.get('status');
  const source = sp.get('source');
  const sort = sp.get('sort');
  const dir = sp.get('dir');
  const synced = sp.get('synced');
  return {
    q: sp.get('q') ?? undefined,
    category: sp.get('category') ?? undefined,
    naics: sp.get('naics') ?? undefined,
    state: sp.get('state') ?? undefined,
    status: status && (LEAD_STATUSES as readonly string[]).includes(status) ? (status as LeadStatus) : undefined,
    owner: sp.get('owner') ?? undefined,
    source: source && (LEAD_SOURCES as readonly string[]).includes(source) ? (source as LeadSource) : undefined,
    revMin: num(sp.get('revMin')),
    revMax: num(sp.get('revMax')),
    empMin: num(sp.get('empMin')),
    empMax: num(sp.get('empMax')),
    hasWebsite: sp.get('hasWebsite') === '1' || undefined,
    hasEmail: sp.get('hasEmail') === '1' || undefined,
    minFit: num(sp.get('minFit')),
    synced: synced === 'synced' || synced === 'unsynced' ? synced : undefined,
    sort: sort && (SORT_KEYS as string[]).includes(sort) ? (sort as LeadSortKey) : undefined,
    dir: dir === 'asc' || dir === 'desc' ? dir : undefined,
    page: num(sp.get('page')),
  };
}

export function serializeLeadQuery(q: LeadQuery): URLSearchParams {
  const sp = new URLSearchParams();
  const set = (k: string, v: string | number | undefined) => {
    if (v !== undefined && v !== '') sp.set(k, String(v));
  };
  set('q', q.q);
  set('category', q.category);
  set('naics', q.naics);
  set('state', q.state);
  set('status', q.status);
  set('owner', q.owner);
  set('source', q.source);
  set('revMin', q.revMin);
  set('revMax', q.revMax);
  set('empMin', q.empMin);
  set('empMax', q.empMax);
  if (q.hasWebsite) sp.set('hasWebsite', '1');
  if (q.hasEmail) sp.set('hasEmail', '1');
  set('minFit', q.minFit);
  set('synced', q.synced);
  set('sort', q.sort);
  set('dir', q.dir);
  if (q.page && q.page > 1) sp.set('page', String(q.page));
  return sp;
}

/** Everything except sort/page — i.e. "is the list actually filtered?" */
export function countActiveFilters(q: LeadQuery): number {
  let n = 0;
  if (q.q) n++;
  if (q.category) n++;
  if (q.naics) n++;
  if (q.state) n++;
  if (q.status) n++;
  if (q.owner) n++;
  if (q.source) n++;
  if (q.revMin !== undefined || q.revMax !== undefined) n++;
  if (q.empMin !== undefined || q.empMax !== undefined) n++;
  if (q.hasWebsite) n++;
  if (q.hasEmail) n++;
  if (q.minFit !== undefined) n++;
  if (q.synced) n++;
  return n;
}
