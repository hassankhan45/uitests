import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, FolderLock, X } from 'lucide-react';
import { fetchDeals, type DealWithRefs } from '../api/client';
import { DEAL_STAGES, type DealStage } from '../types';
import { Avatar, EmptyState, SkeletonRows } from '../components/ui';
import { fmtDate, fmtMoney, fmtMoneyFull, fmtSizeKb } from '../lib/format';

const STAGE_LABEL: Record<DealStage, string> = {
  sourced: 'Sourced',
  loi: 'LOI',
  diligence: 'Diligence',
  closing: 'Closing',
  closed: 'Closed',
};

export function DealsPage() {
  const [deals, setDeals] = useState<DealWithRefs[] | null>(null);
  const [openDeal, setOpenDeal] = useState<DealWithRefs | null>(null);

  useEffect(() => {
    let live = true;
    void fetchDeals().then((d) => live && setDeals(d));
    return () => {
      live = false;
    };
  }, []);

  const byStage = useMemo(() => {
    const m = new Map<DealStage, { count: number; sum: number }>();
    for (const s of DEAL_STAGES) m.set(s, { count: 0, sum: 0 });
    for (const d of deals ?? []) {
      const e = m.get(d.stage)!;
      e.count++;
      e.sum += d.askingPrice;
    }
    return m;
  }, [deals]);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Deals</h1>
          <p className="page-sub">
            Acquisitions in motion — each linked to a company, with a Box-backed data room.
          </p>
        </div>
      </div>

      <div className="stage-row">
        {DEAL_STAGES.map((s) => {
          const e = byStage.get(s)!;
          return (
            <div key={s} className="stage-card">
              <div className="stage-card__label">{STAGE_LABEL[s]}</div>
              <div className="stage-card__count">{deals ? e.count : '–'}</div>
              <div className="stage-card__sum">{e.sum > 0 ? `${fmtMoney(e.sum)} asking` : '—'}</div>
            </div>
          );
        })}
      </div>

      <div className="table-card">
        <div className="table-scroll">
          <table className="data">
            <thead>
              <tr>
                <th>Company</th>
                <th>Stage</th>
                <th style={{ textAlign: 'right' }}>Asking</th>
                <th>Operator</th>
                <th>Opened</th>
                <th>Target close</th>
                <th>Data room</th>
              </tr>
            </thead>
            <tbody>
              {deals === null ? (
                <SkeletonRows cols={7} rows={6} />
              ) : deals.length === 0 ? (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={7}>
                    <EmptyState title="No deals yet" hint="Qualify a lead and open a deal to see it here." />
                  </td>
                </tr>
              ) : (
                deals.map((d) => (
                  <tr key={d.id} onClick={() => setOpenDeal(d)}>
                    <td>
                      <div className="cell-co">
                        <span className="cell-co__name">{d.company.name}</span>
                        <span className="cell-co__sub">
                          {d.company.category} · {d.company.city}, {d.company.state}
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="badge badge--stage">{STAGE_LABEL[d.stage]}</span>
                    </td>
                    <td className="cell-num" style={{ textAlign: 'right' }}>
                      {fmtMoneyFull(d.askingPrice)}
                    </td>
                    <td>
                      {d.operator ? (
                        <span className="owner-cell">
                          <Avatar name={d.operator.name} />
                          {d.operator.name}
                        </span>
                      ) : (
                        <span className="t-muted">Unmatched</span>
                      )}
                    </td>
                    <td className="t-muted t-num">{fmtDate(d.openedAt)}</td>
                    <td className="t-muted t-num">{fmtDate(d.targetClose)}</td>
                    <td>
                      <span className="sync-cell">
                        <FolderLock size={13} />
                        {d.docs.length} docs
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {openDeal && <DealDrawer deal={openDeal} onClose={() => setOpenDeal(null)} />}
    </div>
  );
}

function DealDrawer({ deal, onClose }: { deal: DealWithRefs; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <>
      <div className="drawer-overlay" onMouseDown={onClose} />
      <aside className="drawer" role="dialog" aria-label={`Deal — ${deal.company.name}`}>
        <div className="drawer__head">
          <div>
            <div className="display" style={{ fontSize: 19 }}>
              {deal.company.name}
            </div>
            <div className="t-muted" style={{ fontSize: 12.5, marginTop: 3 }}>
              <span className="badge badge--stage" style={{ marginRight: 8 }}>
                {STAGE_LABEL[deal.stage]}
              </span>
              opened {fmtDate(deal.openedAt)} · target close {fmtDate(deal.targetClose)}
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={14} />
          </button>
        </div>
        <div className="drawer__body">
          <div className="fact-grid" style={{ gridTemplateColumns: '1fr 1fr', marginBottom: 22 }}>
            <div>
              <div className="fact__label">Asking price</div>
              <div className="fact__value t-num">{fmtMoneyFull(deal.askingPrice)}</div>
            </div>
            <div>
              <div className="fact__label">Operator</div>
              <div className="fact__value">
                {deal.operator ? (
                  <>
                    <Avatar name={deal.operator.name} />
                    {deal.operator.name}
                  </>
                ) : (
                  <span className="t-muted">Unmatched</span>
                )}
              </div>
            </div>
            <div>
              <div className="fact__label">Company</div>
              <div className="fact__value">
                <Link to={`/leads/${deal.company.id}`} style={{ color: 'var(--accent)', fontWeight: 600 }}>
                  View lead record →
                </Link>
              </div>
            </div>
            <div>
              <div className="fact__label">Revenue / Emp</div>
              <div className="fact__value t-num">
                {fmtMoney(deal.company.estimatedRevenue)} · {deal.company.numberOfEmployees} emp
              </div>
            </div>
          </div>

          <div className="card__title" style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 6 }}>
            <FolderLock size={13} />
            DATA ROOM
            <span className="t-muted" style={{ fontWeight: 500, textTransform: 'none', letterSpacing: 0 }}>
              · Box · {deal.docs.length} files
            </span>
          </div>
          <div>
            {deal.docs.map((doc) => (
              <div key={doc.id} className="doc-line">
                <FileText size={14} />
                <span style={{ fontWeight: 550 }}>{doc.name}</span>
                <span className="doc-line__meta">
                  {fmtSizeKb(doc.sizeKb)} · {doc.uploadedBy.split(' ')[0]} · {fmtDate(doc.uploadedAt)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </aside>
    </>
  );
}
