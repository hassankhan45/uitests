/**
 * Mock API client. Mirrors the real REST surface (GET /leads, PATCH
 * /companies/:id, …) including latency, so the UI is wired exactly as it
 * would be against the live backend. Swap the internals for fetch() later.
 */
import { db } from './db';
import type {
  Company,
  Contact,
  Deal,
  LeadQuery,
  Operator,
  Page,
  PipelineStats,
  SearchHit,
} from '../types';

const LATENCY = 240;
const wait = (ms = LATENCY) => new Promise<void>((r) => setTimeout(r, ms));

export const DEFAULT_PAGE_SIZE = 25;

// ----------------------------------------------------------------- leads

function applyLeadFilters(q: LeadQuery): Company[] {
  let rows = db.companies;

  if (q.q) {
    const needle = q.q.trim().toLowerCase();
    rows = rows.filter(
      (c) =>
        c.name.toLowerCase().includes(needle) ||
        c.city.toLowerCase().includes(needle) ||
        c.naicsLabel.toLowerCase().includes(needle),
    );
  }
  if (q.category) rows = rows.filter((c) => c.category === q.category);
  if (q.naics) rows = rows.filter((c) => c.naics === q.naics);
  if (q.state) rows = rows.filter((c) => c.state === q.state);
  if (q.status) rows = rows.filter((c) => c.status === q.status);
  if (q.owner)
    rows = rows.filter((c) => (q.owner === 'unassigned' ? c.owner === null : c.owner === q.owner));
  if (q.source) rows = rows.filter((c) => c.source === q.source);
  if (q.revMin !== undefined) rows = rows.filter((c) => c.estimatedRevenue >= q.revMin! * 1_000_000);
  if (q.revMax !== undefined) rows = rows.filter((c) => c.estimatedRevenue <= q.revMax! * 1_000_000);
  if (q.empMin !== undefined) rows = rows.filter((c) => c.numberOfEmployees >= q.empMin!);
  if (q.empMax !== undefined) rows = rows.filter((c) => c.numberOfEmployees <= q.empMax!);
  if (q.hasWebsite) rows = rows.filter((c) => c.website !== null);
  if (q.hasEmail) rows = rows.filter((c) => c.email !== null);
  if (q.minFit !== undefined) rows = rows.filter((c) => c.fitScore >= q.minFit!);
  if (q.synced)
    rows = rows.filter((c) => (q.synced === 'synced' ? c.hubspotSyncedAt !== null : c.hubspotSyncedAt === null));

  return rows;
}

const collator = new Intl.Collator('en', { sensitivity: 'base' });

function sortLeads(rows: Company[], q: LeadQuery): Company[] {
  const key = q.sort ?? 'fitScore';
  const dir = q.dir ?? (key === 'name' || key === 'category' || key === 'state' ? 'asc' : 'desc');
  const mul = dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    let cmp: number;
    switch (key) {
      case 'name': cmp = collator.compare(a.name, b.name); break;
      case 'category': cmp = collator.compare(a.category, b.category); break;
      case 'state': cmp = collator.compare(a.state + a.city, b.state + b.city); break;
      case 'estimatedRevenue': cmp = a.estimatedRevenue - b.estimatedRevenue; break;
      case 'numberOfEmployees': cmp = a.numberOfEmployees - b.numberOfEmployees; break;
      case 'status': cmp = collator.compare(a.status, b.status); break;
      case 'createdAt': cmp = a.createdAt.localeCompare(b.createdAt); break;
      case 'fitScore':
      default: cmp = a.fitScore - b.fitScore; break;
    }
    if (cmp === 0) cmp = collator.compare(a.name, b.name);
    return cmp * mul;
  });
}

/** GET /leads — always returns a single limit/offset slice, never all rows. */
export async function fetchLeads(q: LeadQuery): Promise<Page<Company>> {
  await wait();
  const filtered = sortLeads(applyLeadFilters(q), q);
  const pageSize = q.pageSize ?? DEFAULT_PAGE_SIZE;
  const page = Math.max(1, q.page ?? 1);
  const offset = (page - 1) * pageSize;
  return { rows: filtered.slice(offset, offset + pageSize).map((c) => ({ ...c })), total: filtered.length };
}

/** GET /companies/:id */
export async function fetchLead(id: string): Promise<Company | null> {
  await wait(160);
  const c = db.companies.find((c) => c.id === id);
  return c ? { ...c } : null;
}

export type LeadPatch = Partial<Pick<Company, 'status' | 'owner' | 'notes' | 'hubspotSyncedAt'>>;

/** PATCH /companies/:id — the write path for dispositioning. */
export async function patchLead(id: string, patch: LeadPatch): Promise<Company> {
  await wait(180);
  const c = db.companies.find((c) => c.id === id);
  if (!c) throw new Error(`Company ${id} not found`);
  Object.assign(c, patch);
  return { ...c };
}

/** PATCH /companies/bulk — bulk dispositioning. */
export async function bulkPatchLeads(ids: string[], patch: LeadPatch): Promise<number> {
  await wait(300);
  let n = 0;
  for (const c of db.companies) {
    if (ids.includes(c.id)) {
      Object.assign(c, patch);
      n++;
    }
  }
  return n;
}

/** POST /outreach/sync — push leads to the outreach tool (Instantly/HubSpot). */
export async function pushToOutreach(ids: string[]): Promise<number> {
  await wait(500);
  const now = new Date().toISOString();
  let n = 0;
  for (const c of db.companies) {
    if (ids.includes(c.id)) {
      c.hubspotSyncedAt = now;
      if (c.status === 'new') c.status = 'contacted';
      n++;
    }
  }
  return n;
}

/** GET /leads/export — full filtered set (no pagination) for CSV export. */
export async function fetchLeadsForExport(q: LeadQuery): Promise<Company[]> {
  await wait(350);
  return sortLeads(applyLeadFilters(q), q).map((c) => ({ ...c }));
}

// -------------------------------------------------------------- contacts

export interface ContactQuery {
  q?: string;
  page?: number;
  pageSize?: number;
}

export interface ContactWithCompany extends Contact {
  company: Pick<Company, 'id' | 'name' | 'category' | 'city' | 'state'>;
}

export async function fetchContacts(q: ContactQuery): Promise<Page<ContactWithCompany>> {
  await wait();
  const byId = new Map(db.companies.map((c) => [c.id, c]));
  let rows = db.contacts.map((ct) => {
    const co = byId.get(ct.companyId)!;
    return { ...ct, company: { id: co.id, name: co.name, category: co.category, city: co.city, state: co.state } };
  });
  if (q.q) {
    const needle = q.q.trim().toLowerCase();
    rows = rows.filter(
      (ct) =>
        ct.name.toLowerCase().includes(needle) ||
        ct.title.toLowerCase().includes(needle) ||
        ct.company.name.toLowerCase().includes(needle),
    );
  }
  rows.sort((a, b) => collator.compare(a.name, b.name));
  const pageSize = q.pageSize ?? DEFAULT_PAGE_SIZE;
  const page = Math.max(1, q.page ?? 1);
  return { rows: rows.slice((page - 1) * pageSize, page * pageSize), total: rows.length };
}

export async function fetchContactsForCompany(companyId: string): Promise<Contact[]> {
  await wait(140);
  return db.contacts.filter((c) => c.companyId === companyId).map((c) => ({ ...c }));
}

// ------------------------------------------------------- operators/deals

export async function fetchOperators(): Promise<Operator[]> {
  await wait(180);
  return db.operators.map((o) => ({ ...o }));
}

export interface DealWithRefs extends Deal {
  company: Company;
  operator: Operator | null;
}

export async function fetchDeals(): Promise<DealWithRefs[]> {
  await wait(220);
  return db.deals.map((d) => ({
    ...d,
    company: db.companies.find((c) => c.id === d.companyId)!,
    operator: d.operatorId ? (db.operators.find((o) => o.id === d.operatorId) ?? null) : null,
  }));
}

export async function fetchDealForCompany(companyId: string): Promise<Deal | null> {
  await wait(120);
  return db.deals.find((d) => d.companyId === companyId) ?? null;
}

// ----------------------------------------------------------------- stats

export async function fetchStats(): Promise<PipelineStats> {
  await wait(200);
  const cats = new Map<string, { count: number; newCount: number }>();
  let newLeads = 0, qualified = 0, contacted = 0;
  for (const c of db.companies) {
    const e = cats.get(c.category) ?? { count: 0, newCount: 0 };
    e.count++;
    if (c.status === 'new') e.newCount++;
    cats.set(c.category, e);
    if (c.status === 'new') newLeads++;
    if (c.status === 'qualified') qualified++;
    if (c.status === 'contacted') contacted++;
  }
  return {
    totalLeads: db.companies.length,
    newLeads,
    qualified,
    contacted,
    activeDeals: db.deals.filter((d) => d.stage !== 'closed').length,
    categories: [...cats.entries()]
      .map(([category, v]) => ({ category, ...v }))
      .sort((a, b) => b.count - a.count),
  };
}

// ---------------------------------------------------------- global search

/** GET /search?q= — powers the ⌘K palette across leads + contacts. */
export async function globalSearch(qRaw: string): Promise<SearchHit[]> {
  await wait(140);
  const q = qRaw.trim().toLowerCase();
  if (!q) return [];
  const hits: SearchHit[] = [];
  for (const c of db.companies) {
    if (c.name.toLowerCase().includes(q) || c.city.toLowerCase().includes(q)) {
      hits.push({
        type: 'lead',
        id: c.id,
        title: c.name,
        subtitle: `${c.category} · ${c.city}, ${c.state}`,
        companyId: c.id,
      });
      if (hits.length >= 6) break;
    }
  }
  let contactHits = 0;
  for (const ct of db.contacts) {
    if (ct.name.toLowerCase().includes(q) || ct.title.toLowerCase().includes(q)) {
      const co = db.companies.find((c) => c.id === ct.companyId)!;
      hits.push({
        type: 'contact',
        id: ct.id,
        title: ct.name,
        subtitle: `${ct.title} · ${co.name}`,
        companyId: co.id,
      });
      if (++contactHits >= 5) break;
    }
  }
  return hits;
}
