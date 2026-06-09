import { useEffect, useState } from 'react';
import { Briefcase, MapPin } from 'lucide-react';
import { fetchOperators } from '../api/client';
import type { Operator, OperatorStatus } from '../types';
import { Avatar } from '../components/ui';

const STATUS_META: Record<OperatorStatus, { label: string; color: string }> = {
  available: { label: 'Available', color: '#2e7d4f' },
  matched: { label: 'Matched', color: '#b8862e' },
  placed: { label: 'Placed', color: '#7c8278' },
};

export function OperatorsPage() {
  const [ops, setOps] = useState<Operator[] | null>(null);

  useEffect(() => {
    let live = true;
    void fetchOperators().then((o) => live && setOps(o));
    return () => {
      live = false;
    };
  }, []);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Operators</h1>
          <p className="page-sub">
            Proven industry operators AO installs as owner-CEOs of acquired companies.
          </p>
        </div>
      </div>

      <div className="op-grid">
        {(ops ?? Array.from({ length: 6 }, () => null)).map((op, i) =>
          op === null ? (
            <div key={i} className="op-card">
              <span className="skeleton" style={{ width: '55%' }} />
              <span className="skeleton" style={{ width: '90%' }} />
              <span className="skeleton" style={{ width: '70%' }} />
            </div>
          ) : (
            <div key={op.id} className="op-card">
              <div className="op-card__top">
                <Avatar name={op.name} lg />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <div className="op-card__name">{op.name}</div>
                  <div className="op-card__meta">
                    <Briefcase size={11} style={{ verticalAlign: '-1px', marginRight: 4 }} />
                    {op.industry}
                    <span style={{ margin: '0 6px', color: 'var(--line-strong)' }}>·</span>
                    <MapPin size={11} style={{ verticalAlign: '-1px', marginRight: 3 }} />
                    {op.location}
                  </div>
                </span>
                <span
                  className="badge badge--neutral"
                  style={{ color: STATUS_META[op.status].color }}
                >
                  <span className="dot" style={{ background: STATUS_META[op.status].color }} />
                  {STATUS_META[op.status].label}
                </span>
              </div>
              <p className="op-card__bio">{op.background}</p>
              <div className="op-card__foot">
                <span>{op.yearsExperience} yrs operating experience</span>
                <span className="badge badge--stage">{op.industry}</span>
              </div>
            </div>
          ),
        )}
      </div>
    </div>
  );
}
