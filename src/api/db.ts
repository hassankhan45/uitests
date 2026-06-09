/**
 * In-memory mock of the Neon Postgres lead database.
 * Deterministic (seeded) so the demo looks the same on every load.
 * The api/client.ts layer is the only consumer — it behaves like the
 * real server: filtering, sorting and slicing happen "server-side".
 */
import type {
  Company,
  Contact,
  Deal,
  DealDoc,
  LeadSource,
  LeadStatus,
  Operator,
  TeamMember,
} from '../types';

// ---------------------------------------------------------------- rng

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(20260609);
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];
const between = (min: number, max: number) => min + rand() * (max - min);
const int = (min: number, max: number) => Math.floor(between(min, max + 1));
const chance = (p: number) => rand() < p;

// ---------------------------------------------------------------- vocab

export const TEAM: TeamMember[] = [
  { name: 'Hassan Khan', email: 'hassan@americanoperator.com', initials: 'HK' },
  { name: 'Maya Reyes', email: 'maya@americanoperator.com', initials: 'MR' },
  { name: 'Tom Calloway', email: 'tom@americanoperator.com', initials: 'TC' },
  { name: 'Priya Shah', email: 'priya@americanoperator.com', initials: 'PS' },
];

interface CategoryDef {
  category: string;
  naics: { code: string; label: string }[];
  nouns: string[];
}

const CATEGORIES: CategoryDef[] = [
  {
    category: 'HVAC',
    naics: [
      { code: '238220', label: 'Plumbing, Heating & A/C Contractors' },
      { code: '811412', label: 'Appliance Repair & Maintenance' },
    ],
    nouns: ['Heating & Air', 'Climate Control', 'Air Systems', 'Comfort Solutions', 'Mechanical'],
  },
  {
    category: 'Plumbing',
    naics: [{ code: '238221', label: 'Plumbing Contractors' }],
    nouns: ['Plumbing', 'Plumbing & Drain', 'Pipe Works', 'Rooter Service'],
  },
  {
    category: 'Electrical',
    naics: [{ code: '238210', label: 'Electrical Contractors' }],
    nouns: ['Electric', 'Electrical Services', 'Power & Light', 'Wiring Co.'],
  },
  {
    category: 'Painting',
    naics: [{ code: '238320', label: 'Painting & Wall Covering Contractors' }],
    nouns: ['Painting', 'Paint & Finish', 'Coatings', 'Painting Co.'],
  },
  {
    category: 'Roofing',
    naics: [{ code: '238160', label: 'Roofing Contractors' }],
    nouns: ['Roofing', 'Roof Systems', 'Roofing & Exteriors'],
  },
  {
    category: 'Landscaping',
    naics: [{ code: '561730', label: 'Landscaping Services' }],
    nouns: ['Landscaping', 'Lawn & Landscape', 'Outdoor Services', 'Grounds Care'],
  },
  {
    category: 'Laundromat',
    naics: [{ code: '812310', label: 'Coin-Operated Laundries' }],
    nouns: ['Laundry', 'Wash & Fold', 'Laundromat', 'Coin Laundry'],
  },
  {
    category: 'Auto Repair',
    naics: [
      { code: '811111', label: 'General Automotive Repair' },
      { code: '811121', label: 'Auto Body & Paint Shops' },
    ],
    nouns: ['Auto Repair', 'Automotive', 'Auto Care', 'Garage', 'Tire & Auto'],
  },
  {
    category: 'Cleaning',
    naics: [{ code: '561720', label: 'Janitorial Services' }],
    nouns: ['Cleaning Services', 'Janitorial', 'Building Services', 'Maintenance Co.'],
  },
  {
    category: 'Pest Control',
    naics: [{ code: '561710', label: 'Exterminating & Pest Control' }],
    nouns: ['Pest Control', 'Exterminators', 'Pest Solutions'],
  },
];

const CITIES: { city: string; state: string }[] = [
  { city: 'Austin', state: 'TX' },
  { city: 'Dallas', state: 'TX' },
  { city: 'Houston', state: 'TX' },
  { city: 'San Antonio', state: 'TX' },
  { city: 'Fort Worth', state: 'TX' },
  { city: 'Tampa', state: 'FL' },
  { city: 'Orlando', state: 'FL' },
  { city: 'Jacksonville', state: 'FL' },
  { city: 'Atlanta', state: 'GA' },
  { city: 'Savannah', state: 'GA' },
  { city: 'Charlotte', state: 'NC' },
  { city: 'Raleigh', state: 'NC' },
  { city: 'Nashville', state: 'TN' },
  { city: 'Memphis', state: 'TN' },
  { city: 'Phoenix', state: 'AZ' },
  { city: 'Tucson', state: 'AZ' },
  { city: 'Columbus', state: 'OH' },
  { city: 'Cincinnati', state: 'OH' },
  { city: 'Kansas City', state: 'MO' },
  { city: 'St. Louis', state: 'MO' },
  { city: 'Denver', state: 'CO' },
  { city: 'Boise', state: 'ID' },
  { city: 'Tulsa', state: 'OK' },
  { city: 'Oklahoma City', state: 'OK' },
  { city: 'Louisville', state: 'KY' },
];

const NAME_PREFIX = [
  'Lone Star', 'Summit', 'Heritage', 'Blue Ridge', 'Cardinal', 'Liberty', 'Pioneer',
  'Red Oak', 'Silver Creek', 'Stonewall', 'Magnolia', 'Ridgeline', 'Bluebonnet',
  'Crosstown', 'First Choice', 'All-Pro', 'Veteran', 'Family', 'Precision', 'Reliable',
  'Sunbelt', 'Golden Gate', 'Twin Pines', 'Hilltop', 'Riverbend', 'Prairie', 'Anchor',
  'Beacon', 'Crestview', 'Eagle', 'Falcon', 'Granite', 'Harbor', 'Ironwood', 'Juniper',
  'Keystone', 'Longhorn', 'Mesa', 'North Star', 'Old Town', 'Palmetto', 'Quail Creek',
  'Saddleback', 'Trailhead', 'Union', 'Victory', 'Westgate', 'Yellow Rose', 'Zephyr',
  'Bear Creek', 'Cedar Hill', 'Dixie', 'Evergreen', 'Frontier', 'Gulf Coast',
];

const SURNAMES = [
  'Abbott', 'Baxter', 'Caldwell', 'Donnelly', 'Eastman', 'Fitzgerald', 'Garrison',
  'Holloway', 'Ingram', 'Jeffries', 'Kowalski', 'Lambert', 'McAllister', 'Norwood',
  "O'Brien", 'Pemberton', 'Quigley', 'Rosales', 'Sutton', 'Thornton', 'Underwood',
  'Vance', 'Whitfield', 'Yarbrough', 'Zimmerman', 'Beaumont', 'Crawford', 'Delgado',
  'Everett', 'Franklin', 'Goodwin', 'Hutchins', 'Irwin', 'Jensen', 'Kirkland',
];

const FIRST_NAMES = [
  'Jim', 'Dale', 'Linda', 'Carol', 'Frank', 'Susan', 'Gary', 'Diane', 'Roy', 'Janet',
  'Bill', 'Nancy', 'Earl', 'Patricia', 'Wayne', 'Barbara', 'Glenn', 'Donna', 'Ray',
  'Margaret', 'Hank', 'Teresa', 'Vern', 'Gloria', 'Walt', 'Rita', 'Curtis', 'Joanne',
];

const TITLES_OWNER = ['Owner', 'Owner & President', 'Founder', 'Owner-Operator', 'President'];
const TITLES_OTHER = ['General Manager', 'Office Manager', 'Operations Manager', 'VP Operations', 'Controller'];

// ------------------------------------------------------------ fit score

export interface FitPart {
  label: string;
  pts: number;
  max: number;
}

interface FitInput {
  estimatedRevenue: number;
  numberOfEmployees: number;
  website: string | null;
  email: string | null;
  yearFounded: number;
}

/**
 * Buy-box fit vs AO's criteria: revenue $1.5–25M, 6–75 employees,
 * plus reachability and longevity signals. Mirrors bbb-scrape's ao_fit.
 */
export function computeFitBreakdown(c: FitInput): FitPart[] {
  // Revenue — 40 pts. Sweet spot $3–12M.
  const revM = c.estimatedRevenue / 1_000_000;
  const revPts = revM >= 3 && revM <= 12 ? 40 : revM >= 1.5 && revM <= 25 ? 28 : revM >= 1 && revM <= 30 ? 10 : 0;

  // Employees — 30 pts. Sweet spot 10–50.
  const emp = c.numberOfEmployees;
  const empPts = emp >= 10 && emp <= 50 ? 30 : emp >= 6 && emp <= 75 ? 21 : emp >= 4 && emp <= 90 ? 7 : 0;

  // Reachability — 20 pts.
  const reachPts = (c.website ? 8 : 0) + (c.email ? 12 : 0);

  // Longevity — 10 pts (15+ yrs ideal: retiring-owner profile).
  const age = 2026 - c.yearFounded;
  const agePts = age >= 15 ? 10 : age >= 8 ? 6 : age >= 4 ? 2 : 0;

  return [
    { label: 'Revenue in buy box ($1.5–25M)', pts: revPts, max: 40 },
    { label: 'Headcount in buy box (6–75)', pts: empPts, max: 30 },
    { label: 'Reachable (website + email)', pts: reachPts, max: 20 },
    { label: 'Longevity (15+ yrs in business)', pts: agePts, max: 10 },
  ];
}

export function computeFitScore(c: FitInput): number {
  return Math.min(100, computeFitBreakdown(c).reduce((sum, p) => sum + p.pts, 0));
}

// ------------------------------------------------------------- builders

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');

function buildCompanies(n: number): Company[] {
  const out: Company[] = [];
  const seen = new Set<string>();
  let i = 0;
  while (out.length < n) {
    i++;
    const def = pick(CATEGORIES);
    const naics = pick(def.naics);
    const loc = pick(CITIES);
    const useSurname = chance(0.45);
    const stem = useSurname ? pick(SURNAMES) : pick(NAME_PREFIX);
    const name = `${stem} ${pick(def.nouns)}`;
    if (seen.has(name)) continue;
    seen.add(name);

    // Revenue skews toward the buy box but with outliers on both ends.
    const revM = chance(0.78) ? between(1.5, 25) : chance(0.5) ? between(0.4, 1.5) : between(25, 42);
    const employees = chance(0.8) ? int(6, 75) : chance(0.5) ? int(2, 5) : int(76, 140);
    const yearFounded = int(1968, 2018);
    const website = chance(0.72) ? `https://www.${slug(name)}.com` : null;
    const email = chance(0.58) ? `info@${slug(name)}.com` : null;
    const source: LeadSource = chance(0.86) ? 'bbb-scrape' : pick(['referral', 'broker', 'manual'] as const);

    const base = {
      estimatedRevenue: Math.round(revM * 1_000_000),
      numberOfEmployees: employees,
      website,
      email,
      yearFounded,
    };
    const fitScore = computeFitScore(base);

    // Disposition: most leads are untouched; some already worked.
    const statusRoll = rand();
    const status: LeadStatus =
      statusRoll < 0.62 ? 'new' : statusRoll < 0.78 ? 'contacted' : statusRoll < 0.9 ? 'qualified' : 'passed';
    const owner = status === 'new' ? (chance(0.12) ? pick(TEAM).name : null) : chance(0.85) ? pick(TEAM).name : null;

    const createdAt = new Date(Date.UTC(2026, int(0, 4), int(1, 28), int(8, 20))).toISOString();
    const hubspotSyncedAt =
      status === 'contacted' || (status === 'qualified' && chance(0.6))
        ? new Date(Date.UTC(2026, 4, int(1, 28), int(8, 20))).toISOString()
        : null;

    out.push({
      id: `co_${String(i).padStart(4, '0')}`,
      name,
      category: def.category,
      naics: naics.code,
      naicsLabel: naics.label,
      city: loc.city,
      state: loc.state,
      address: `${int(100, 9800)} ${pick(['Main St', 'Industrial Blvd', 'Commerce Dr', 'Old Hwy 90', 'Oak Ave', 'Frontage Rd'])}`,
      ...base,
      phone: `(${int(210, 919)}) 555-${String(int(100, 999))}${int(0, 9)}`,
      source,
      fitScore,
      status,
      owner,
      notes:
        status === 'qualified' && chance(0.7)
          ? pick([
              'Owner is 64, wants to retire within 18 months. Asking ~4.2x SDE.',
              'Strong recurring commercial contracts. Owner open to seller note.',
              'Second call done — books are clean, CPA-prepared. Wants LOI before July.',
              'Owner’s kids not interested in taking over. Motivated but wants legacy preserved.',
            ])
          : '',
      hubspotSyncedAt,
      createdAt,
    });
  }
  return out;
}

function buildContacts(companies: Company[]): Contact[] {
  const out: Contact[] = [];
  let i = 0;
  for (const c of companies) {
    const nContacts = chance(0.75) ? 1 : 2;
    for (let k = 0; k < nContacts; k++) {
      i++;
      const first = pick(FIRST_NAMES);
      const last = pick(SURNAMES);
      const isOwner = k === 0;
      out.push({
        id: `ct_${String(i).padStart(4, '0')}`,
        companyId: c.id,
        name: `${first} ${last}`,
        title: isOwner ? pick(TITLES_OWNER) : pick(TITLES_OTHER),
        email: chance(0.7) ? `${first.toLowerCase()}@${slug(c.name)}.com` : c.email,
        phone: chance(0.65) ? `(${int(210, 919)}) 555-${String(int(100, 999))}${int(0, 9)}` : null,
        isOwner,
      });
    }
  }
  return out;
}

function buildOperators(): Operator[] {
  const defs: Array<[string, string, string, number, Operator['status'], string]> = [
    ['Marcus Webb', 'HVAC', 'Dallas, TX', 14, 'placed', 'Ran a 40-tech residential HVAC operation; grew revenue 3.1x in five years before exit.'],
    ['Sofia Andrade', 'Cleaning', 'Tampa, FL', 11, 'matched', 'Built a commercial janitorial firm from 8 to 120 FTEs; expert in B2B contract sales.'],
    ['Dan Whitaker', 'Auto Repair', 'Phoenix, AZ', 18, 'available', 'Former regional director over 12 auto-care locations; deep bench in shop ops and parts margin.'],
    ['Rachel Kim', 'Landscaping', 'Atlanta, GA', 9, 'available', 'Scaled a grounds-care company to $9M; strong on route density and crew utilization.'],
    ['Jorge Mendes', 'Plumbing', 'Houston, TX', 16, 'placed', 'Master plumber turned GM; led a 55-person shop through a successful PE exit.'],
    ['Annie Lowell', 'Laundromat', 'Nashville, TN', 7, 'matched', 'Operated six laundromats with attended service model; doubled per-store EBITDA.'],
    ['Chris Okafor', 'Electrical', 'Charlotte, NC', 13, 'available', 'IBEW-trained, ran commercial electrical projects up to $4M; strong estimator pipeline.'],
    ['Beth Marlowe', 'Painting', 'Denver, CO', 10, 'available', 'Grew a repaint-focused painting business to 22 crews across two metros.'],
    ['Sam Petrov', 'Roofing', 'Orlando, FL', 12, 'matched', 'Storm-restoration veteran; built supplement and insurance workflows that lifted margin 9 pts.'],
    ['Grace Nakamura', 'Pest Control', 'Austin, TX', 8, 'available', 'Recurring-revenue operator; took a pest route business from 1.8k to 6.4k contracts.'],
  ];
  return defs.map((d, idx) => ({
    id: `op_${String(idx + 1).padStart(2, '0')}`,
    name: d[0],
    industry: d[1],
    location: d[2],
    yearsExperience: d[3],
    status: d[4],
    background: d[5],
    placedCompanyId: null,
  }));
}

function buildDeals(companies: Company[], operators: Operator[]): Deal[] {
  const qualified = companies.filter((c) => c.status === 'qualified' && c.fitScore >= 70);
  const stages: Deal['stage'][] = ['sourced', 'loi', 'loi', 'diligence', 'diligence', 'closing', 'closed', 'closed'];
  const docNames = [
    'CIM_v2.pdf', 'P&L_2023-2025.xlsx', 'Tax_Returns_3yr.pdf', 'LOI_executed.pdf',
    'QoE_Report_draft.pdf', 'Customer_Concentration.xlsx', 'Lease_Agreement.pdf',
    'Equipment_List.xlsx', 'Org_Chart.pdf', 'Insurance_Policies.pdf',
  ];
  const placedOps = operators.filter((o) => o.status !== 'available');

  return stages.slice(0, Math.min(stages.length, qualified.length)).map((stage, i) => {
    const company = qualified[i];
    const nDocs = stage === 'sourced' ? 2 : stage === 'loi' ? 4 : int(6, 9);
    const docs: DealDoc[] = Array.from({ length: nDocs }, (_, k) => ({
      id: `doc_${i}_${k}`,
      name: docNames[k % docNames.length],
      sizeKb: int(120, 8400),
      uploadedAt: new Date(Date.UTC(2026, 4, int(1, 28))).toISOString(),
      uploadedBy: pick(TEAM).name,
    }));
    const operator = i < placedOps.length ? placedOps[i] : null;
    if (operator) operator.placedCompanyId = company.id;
    return {
      id: `dl_${String(i + 1).padStart(2, '0')}`,
      companyId: company.id,
      stage,
      askingPrice: Math.round((company.estimatedRevenue * between(0.55, 1.1)) / 50000) * 50000,
      operatorId: operator ? operator.id : null,
      openedAt: new Date(Date.UTC(2026, int(0, 3), int(1, 28))).toISOString(),
      targetClose: new Date(Date.UTC(2026, int(6, 10), int(1, 28))).toISOString(),
      docs,
    };
  });
}

// --------------------------------------------------------------- export

export const db = (() => {
  const companies = buildCompanies(347);
  const contacts = buildContacts(companies);
  const operators = buildOperators();
  const deals = buildDeals(companies, operators);
  return { companies, contacts, operators, deals };
})();

export const ALL_CATEGORIES = CATEGORIES.map((c) => c.category);
export const ALL_STATES = [...new Set(CITIES.map((c) => c.state))].sort();
export const ALL_NAICS = CATEGORIES.flatMap((c) => c.naics.map((n) => ({ ...n, category: c.category })));
