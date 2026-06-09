/** CSV export for bulk actions. */
import type { Company } from '../types';

function esc(v: string | number | null): string {
  const s = v === null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function downloadLeadsCsv(rows: Company[], filename = 'leads.csv'): void {
  const header = [
    'name', 'category', 'naics', 'city', 'state', 'estimated_revenue', 'employees',
    'fit_score', 'status', 'owner', 'website', 'email', 'phone', 'source', 'hubspot_synced_at',
  ];
  const lines = [
    header.join(','),
    ...rows.map((c) =>
      [
        esc(c.name), esc(c.category), esc(c.naics), esc(c.city), esc(c.state),
        c.estimatedRevenue, c.numberOfEmployees, c.fitScore, esc(c.status),
        esc(c.owner), esc(c.website), esc(c.email), esc(c.phone), esc(c.source),
        esc(c.hubspotSyncedAt),
      ].join(','),
    ),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
