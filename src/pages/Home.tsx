import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  Building2,
  Car,
  Droplets,
  Flame,
  Handshake,
  Inbox,
  Paintbrush,
  Bug,
  Shirt,
  Sparkles,
  ThumbsUp,
  TreePine,
  Wind,
  Zap,
  Home as HomeIcon,
} from 'lucide-react';
import { fetchLeads, fetchStats } from '../api/client';
import type { Company, PipelineStats } from '../types';
import { useAuth } from '../state/auth';
import { FitScore, StatusBadge } from '../components/ui';
import { loadSegments, type Segment } from '../lib/segments';
import { fmtMoney } from '../lib/format';

const CAT_ICONS: Record<string, typeof Wind> = {
  HVAC: Wind,
  Plumbing: Droplets,
  Electrical: Zap,
  Painting: Paintbrush,
  Roofing: HomeIcon,
  Landscaping: TreePine,
  Laundromat: Shirt,
  'Auto Repair': Car,
  Cleaning: Sparkles,
  'Pest Control': Bug,
};

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export function HomePage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<PipelineStats | null>(null);
  const [hot, setHot] = useState<Company[]>([]);
  const [segments] = useState<Segment[]>(loadSegments);

  useEffect(() => {
    let live = true;
    void fetchStats().then((s) => live && setStats(s));
    void fetchLeads({ status: 'new', sort: 'fitScore', dir: 'desc', pageSize: 5 }).then(
      (p) => live && setHot(p.rows),
    );
    return () => {
      live = false;
    };
  }, []);

  const firstName = user?.name.split(' ')[0] ?? 'there';

  return (
    <div className="page">
      <div className="hero">
        <div className="hero__eyebrow">American Operator · Deal Sourcing</div>
        <h1 className="hero__title">
          {greeting()}, {firstName}.
        </h1>
        <p className="hero__sub">
          The scrape engine keeps the well full — here’s the pipeline as it stands today. Pick a
          category or a saved segment and start working leads.
        </p>
      </div>

      <div className="stat-row">
        <Link to="/leads" className="stat">
          <span className="stat__label">
            <Building2 size={13} /> Total leads
          </span>
          <div className="stat__value">{stats ? stats.totalLeads.toLocaleString() : '–'}</div>
          <div className="stat__hint">qualified against the buy box</div>
        </Link>
        <Link to="/leads?status=new&sort=fitScore&dir=desc" className="stat">
          <span className="stat__label">
            <Inbox size={13} /> New / unworked
          </span>
          <div className="stat__value">{stats ? stats.newLeads.toLocaleString() : '–'}</div>
          <div className="stat__hint">never contacted</div>
        </Link>
        <Link to="/leads?status=qualified" className="stat">
          <span className="stat__label">
            <ThumbsUp size={13} /> Qualified
          </span>
          <div className="stat__value">{stats ? stats.qualified.toLocaleString() : '–'}</div>
          <div className="stat__hint">owner conversations live</div>
        </Link>
        <Link to="/deals" className="stat">
          <span className="stat__label">
            <Handshake size={13} /> Active deals
          </span>
          <div className="stat__value">{stats ? stats.activeDeals.toLocaleString() : '–'}</div>
          <div className="stat__hint">LOI through closing</div>
        </Link>
      </div>

      <div className="home-grid">
        <div>
          <div className="section-title">
            <h2 className="display">Browse by category</h2>
            <Link to="/leads">
              All leads <ArrowRight size={12} style={{ verticalAlign: '-1px' }} />
            </Link>
          </div>
          <div className="cat-grid">
            {(stats?.categories ?? []).map((c) => {
              const Icon = CAT_ICONS[c.category] ?? Flame;
              return (
                <Link
                  key={c.category}
                  to={`/leads?category=${encodeURIComponent(c.category)}`}
                  className="cat-chip"
                >
                  <span className="cat-chip__icon">
                    <Icon size={16} />
                  </span>
                  <span>
                    <div className="cat-chip__name">{c.category}</div>
                    <div className="cat-chip__meta">
                      {c.count} leads · {c.newCount} new
                    </div>
                  </span>
                  <ArrowRight size={14} className="cat-chip__arrow" />
                </Link>
              );
            })}
          </div>

          <div className="section-title" style={{ marginTop: 28 }}>
            <h2 className="display">Best-fit untouched leads</h2>
            <Link to="/leads?status=new&minFit=80&sort=fitScore&dir=desc">
              Work the list <ArrowRight size={12} style={{ verticalAlign: '-1px' }} />
            </Link>
          </div>
          <div className="card">
            <div className="mini-table">
              {hot.length === 0
                ? Array.from({ length: 5 }, (_, i) => (
                    <div className="mini-row" key={i}>
                      <span className="skeleton" style={{ width: '40%' }} />
                    </div>
                  ))
                : hot.map((c) => (
                    <Link key={c.id} to={`/leads/${c.id}`} className="mini-row">
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <div className="mini-row__name">{c.name}</div>
                        <div className="mini-row__meta">
                          {c.category} · {c.city}, {c.state} · {fmtMoney(c.estimatedRevenue)} ·{' '}
                          {c.numberOfEmployees} emp
                        </div>
                      </span>
                      <StatusBadge status={c.status} />
                      <FitScore score={c.fitScore} />
                    </Link>
                  ))}
            </div>
          </div>
        </div>

        <div>
          <div className="section-title">
            <h2 className="display">Saved segments</h2>
          </div>
          <div className="seg-list">
            {segments.map((s) => (
              <Link key={s.id} to={`/leads?${s.search}`} className="seg-link">
                <Bookmark size={14} />
                {s.name}
              </Link>
            ))}
            {segments.length === 0 && (
              <div className="card__body t-muted" style={{ fontSize: 13 }}>
                Save a filtered view from the Leads page and it will appear here.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
