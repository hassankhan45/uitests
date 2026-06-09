# Master Lead List

The internal Leads Platform for **American Operator** — the front door to AO's
deal-sourcing pipeline. The scrape engine (`bbb-scrape`) fills the lead
database; this is the cockpit the team uses to mine it and run acquisitions
through to close.

Built with **React 19 + TypeScript + Vite 6**.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build
```

Sign-in is a mocked Google SSO gate (allowlist-style) — click
**Continue with Google** to enter as the first allowlisted team member.

## What's inside

| Area | What it does |
| --- | --- |
| **Leads** | Server-side search + filter (category / NAICS / location / revenue / employees / has-website / has-email / source / fit / sync state), sortable columns, limit-offset pagination — never fetches all rows. |
| **Lead detail** | Full company record, contacts, buy-box fit breakdown, dispositioning. |
| **Contacts** | Owners & decision-makers tied to leads, searchable + paginated. |
| **Operators** | The owner-CEO bench AO places into acquired companies. |
| **Deals** | Acquisitions in motion, with a Box-backed data-room drawer. |
| **⌘K** | Global search across leads + contacts, plus quick navigation. |

### The five platform improvements, implemented in the UI

1. **Write path + dispositioning** — `status` (new → contacted → qualified →
   passed), `owner` and `notes` live on every company. Inline edit from the
   table (status/owner menus) and the detail page (segmented control, owner
   select, notes), all flowing through `PATCH`-shaped API calls.
2. **Buy-box fit score** — computed against the buy box (revenue $1.5–25M,
   headcount 6–75, reachability, longevity), surfaced as a sortable column,
   a min-fit filter, and a per-lead breakdown card.
3. **Saved / shareable segments** — filter state lives entirely in the URL;
   name the current view to save it (localStorage), one-click re-run from
   chips or the home page, copy-link sharing.
4. **Bulk actions** — select rows → floating action bar: bulk set status,
   bulk assign owner, CSV export (selection or whole filtered set), push to
   outreach.
5. **Outreach loop** — `hubspot_synced_at` shown as a sync column + filter;
   pushing a lead/selection to outreach (Instantly) records the sync and
   advances `new → contacted`.

## Architecture notes

- `src/api/db.ts` — deterministic, seeded in-memory mock of the Neon Postgres
  lead database (347 companies, contacts, operators, deals).
- `src/api/client.ts` — the API layer. Mirrors the real REST surface
  (`GET /leads` with limit/offset, `PATCH /companies/:id`, bulk + outreach
  endpoints) including latency, so swapping in `fetch()` against the live
  backend is a drop-in change.
- `src/lib/leadQuery.ts` — `LeadQuery ⇄ URLSearchParams`; the URL is the
  single source of truth for list state, which is what makes segments
  shareable.
- No component library — hand-rolled design system in `src/styles/`
  (warm paper neutrals, deep-green accent, Fraunces display serif + Inter).
