/** Domain types for the Master Lead List platform. */

export const LEAD_STATUSES = ['new', 'contacted', 'qualified', 'passed'] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_SOURCES = ['bbb-scrape', 'referral', 'broker', 'manual'] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

export interface Company {
  id: string;
  name: string;
  category: string; // AO category, e.g. "HVAC"
  naics: string; // granular NAICS code
  naicsLabel: string;
  city: string;
  state: string;
  address: string;
  estimatedRevenue: number; // USD / yr
  numberOfEmployees: number;
  yearFounded: number;
  website: string | null;
  email: string | null;
  phone: string;
  source: LeadSource;
  fitScore: number; // 0–100 vs the buy box
  status: LeadStatus;
  owner: string | null; // team member working the lead
  notes: string;
  hubspotSyncedAt: string | null; // ISO — outreach sync state
  createdAt: string; // ISO — when the scraper loaded it
}

export interface Contact {
  id: string;
  companyId: string;
  name: string;
  title: string;
  email: string | null;
  phone: string | null;
  isOwner: boolean;
}

export type OperatorStatus = 'available' | 'matched' | 'placed';

export interface Operator {
  id: string;
  name: string;
  industry: string;
  location: string;
  yearsExperience: number;
  status: OperatorStatus;
  background: string;
  placedCompanyId: string | null;
}

export const DEAL_STAGES = ['sourced', 'loi', 'diligence', 'closing', 'closed'] as const;
export type DealStage = (typeof DEAL_STAGES)[number];

export interface DealDoc {
  id: string;
  name: string;
  sizeKb: number;
  uploadedAt: string;
  uploadedBy: string;
}

export interface Deal {
  id: string;
  companyId: string;
  stage: DealStage;
  askingPrice: number;
  operatorId: string | null;
  openedAt: string;
  targetClose: string;
  docs: DealDoc[]; // Box-backed data room
}

/** Query params for the leads endpoint — always a single limit/offset slice. */
export interface LeadQuery {
  q?: string;
  category?: string;
  naics?: string;
  state?: string;
  status?: LeadStatus;
  owner?: string; // member name or "unassigned"
  source?: LeadSource;
  revMin?: number; // $M
  revMax?: number; // $M
  empMin?: number;
  empMax?: number;
  hasWebsite?: boolean;
  hasEmail?: boolean;
  minFit?: number;
  synced?: 'synced' | 'unsynced';
  sort?: LeadSortKey;
  dir?: 'asc' | 'desc';
  page?: number; // 1-based
  pageSize?: number;
}

export type LeadSortKey =
  | 'name'
  | 'category'
  | 'state'
  | 'estimatedRevenue'
  | 'numberOfEmployees'
  | 'fitScore'
  | 'status'
  | 'createdAt';

export interface Page<T> {
  rows: T[];
  total: number;
}

export interface CategoryStat {
  category: string;
  count: number;
  newCount: number;
}

export interface PipelineStats {
  totalLeads: number;
  newLeads: number;
  qualified: number;
  contacted: number;
  activeDeals: number;
  categories: CategoryStat[];
}

export interface SearchHit {
  type: 'lead' | 'contact';
  id: string;
  title: string;
  subtitle: string;
  companyId: string;
}

export interface TeamMember {
  name: string;
  email: string;
  initials: string;
}
