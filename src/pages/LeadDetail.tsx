import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Building2,
  CalendarDays,
  ChevronRight,
  Globe,
  Handshake,
  Mail,
  MapPin,
  Phone,
  Send,
  UserRound,
  Users,
} from 'lucide-react';
import {
  fetchContactsForCompany,
  fetchDealForCompany,
  fetchLead,
  patchLead,
  pushToOutreach,
} from '../api/client';
import { computeFitBreakdown, TEAM } from '../api/db';
import type { Company, Contact, Deal, LeadStatus } from '../types';
import { LEAD_STATUSES } from '../types';
import { Avatar, FitScore, STATUS_LABEL, StatusBadge, SyncState } from '../components/ui';
import { domainOf, fmtDate, fmtMoneyFull, fmtRelative } from '../lib/format';
import { useToast } from '../state/toast';

export function LeadDetailPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();

  const [lead, setLead] = useState<Company | null>(null);
  const [missing, setMissing] = useState(false);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [deal, setDeal] = useState<Deal | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [pushing, setPushing] = useState(false);

  useEffect(() => {
    if (!id) return;
    let live = true;
    setLead(null);
    setMissing(false);
    void fetchLead(id).then((c) => {
      if (!live) return;
      if (!c) {
        setMissing(true);
        return;
      }
      setLead(c);
      setNotesDraft(c.notes);
    });
    void fetchContactsForCompany(id).then((cs) => live && setContacts(cs));
    void fetchDealForCompany(id).then((d) => live && setDeal(d));
    return () => {
      live = false;
    };
  }, [id]);

  const fitParts = useMemo(() => (lead ? computeFitBreakdown(lead) : []), [lead]);

  if (missing) {
    return (
      <div className="page">
        <div className="empty">
          <div className="empty__title">Lead not found</div>
          <Link to="/leads" className="btn btn--sm" style={{ marginTop: 6 }}>
            Back to leads
          </Link>
        </div>
      </div>
    );
  }

  const setStatus = async (status: LeadStatus) => {
    if (!lead) return;
    setLead({ ...lead, status });
    const updated = await patchLead(lead.id, { status });
    setLead(updated);
    toast(`Status → ${STATUS_LABEL[status]}`);
  };

  const setOwner = async (owner: string | null) => {
    if (!lead) return;
    setLead({ ...lead, owner });
    const updated = await patchLead(lead.id, { owner });
    setLead(updated);
    toast(owner ? `Assigned to ${owner.split(' ')[0]}` : 'Owner cleared');
  };

  const saveNotes = async () => {
    if (!lead) return;
    setSavingNotes(true);
    const updated = await patchLead(lead.id, { notes: notesDraft });
    setLead(updated);
    setSavingNotes(false);
    toast('Notes saved');
  };

  const push = async () => {
    if (!lead) return;
    setPushing(true);
    await pushToOutreach([lead.id]);
    const fresh = await fetchLead(lead.id);
    if (fresh) {
      setLead(fresh);
      setNotesDraft(fresh.notes);
    }
    setPushing(false);
    toast('Pushed to Instantly — sync recorded');
  };

  return (
    <div className="page">
      <div className="crumbs">
        <Link to="/leads">Leads</Link>
        <ChevronRight size={12} />
        <span>{lead ? lead.name : '…'}</span>
      </div>

      {!lead ? (
        <div>
          <span className="skeleton" style={{ width: 320, height: 26 }} />
          <div style={{ marginTop: 12 }}>
            <span className="skeleton" style={{ width: 220 }} />
          </div>
        </div>
      ) : (
        <>
          <div className="detail-head">
            <div>
              <h1 className="detail-head__title">{lead.name}</h1>
              <div className="detail-head__meta">
                <span className="badge badge--neutral">{lead.category}</span>
                <span>
                  <MapPin size={12} style={{ verticalAlign: '-1.5px', marginRight: 3 }} />
                  {lead.address}, {lead.city}, {lead.state}
                </span>
                <span className="sep">·</span>
                <span>
                  source: <strong>{lead.source}</strong>
                </span>
                <span className="sep">·</span>
                <span>added {fmtRelative(lead.createdAt)}</span>
              </div>
            </div>
            <FitScore score={lead.fitScore} />
          </div>

          {deal && (
            <div className="deal-note" style={{ marginBottom: 20 }}>
              <Handshake size={15} />
              <span>
                This company has an open deal in <strong>{deal.stage.toUpperCase()}</strong> — asking{' '}
                {fmtMoneyFull(deal.askingPrice)}. <Link to="/deals">View in Deals</Link>
              </span>
            </div>
          )}

          <div className="detail-grid">
            <div className="detail-col">
              <div className="card">
                <div className="card__head">
                  <span className="card__title">COMPANY</span>
                  <span className="badge badge--brass">{lead.naics}</span>
                </div>
                <div className="card__body">
                  <div className="fact-grid">
                    <div>
                      <div className="fact__label">Est. revenue</div>
                      <div className="fact__value t-num">{fmtMoneyFull(lead.estimatedRevenue)}</div>
                    </div>
                    <div>
                      <div className="fact__label">Employees</div>
                      <div className="fact__value t-num">
                        <Users size={13} />
                        {lead.numberOfEmployees}
                      </div>
                    </div>
                    <div>
                      <div className="fact__label">Founded</div>
                      <div className="fact__value t-num">
                        <CalendarDays size={13} />
                        {lead.yearFounded}
                      </div>
                    </div>
                    <div>
                      <div className="fact__label">NAICS</div>
                      <div className="fact__value">{lead.naicsLabel}</div>
                    </div>
                    <div>
                      <div className="fact__label">Phone</div>
                      <div className="fact__value">
                        <Phone size={13} />
                        {lead.phone}
                      </div>
                    </div>
                    <div>
                      <div className="fact__label">Website</div>
                      <div className="fact__value">
                        {lead.website ? (
                          <>
                            <Globe size={13} />
                            <a href={lead.website} target="_blank" rel="noreferrer">
                              {domainOf(lead.website)}
                            </a>
                          </>
                        ) : (
                          <span className="t-muted">—</span>
                        )}
                      </div>
                    </div>
                    <div>
                      <div className="fact__label">Email</div>
                      <div className="fact__value">
                        {lead.email ? (
                          <>
                            <Mail size={13} />
                            <a href={`mailto:${lead.email}`}>{lead.email}</a>
                          </>
                        ) : (
                          <span className="t-muted">—</span>
                        )}
                      </div>
                    </div>
                    <div>
                      <div className="fact__label">Loaded</div>
                      <div className="fact__value t-num">{fmtDate(lead.createdAt)}</div>
                    </div>
                    <div>
                      <div className="fact__label">Outreach</div>
                      <div className="fact__value">
                        <SyncState
                          syncedAt={lead.hubspotSyncedAt}
                          relative={lead.hubspotSyncedAt ? fmtRelative(lead.hubspotSyncedAt) : null}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="card">
                <div className="card__head">
                  <span className="card__title">CONTACTS</span>
                  <span className="t-muted" style={{ fontSize: 12 }}>
                    {contacts.length} on file
                  </span>
                </div>
                <div className="card__body">
                  {contacts.length === 0 && (
                    <span className="t-muted" style={{ fontSize: 13 }}>
                      No contacts on file yet.
                    </span>
                  )}
                  {contacts.map((ct) => (
                    <div key={ct.id} className="contact-line">
                      <Avatar name={ct.name} lg />
                      <span>
                        <div className="contact-line__name">
                          {ct.name}
                          {ct.isOwner && (
                            <span className="badge badge--brass" style={{ marginLeft: 8 }}>
                              Owner
                            </span>
                          )}
                        </div>
                        <div className="contact-line__title">{ct.title}</div>
                      </span>
                      <span className="contact-line__links">
                        {ct.email && (
                          <a className="icon-btn" href={`mailto:${ct.email}`} title={ct.email}>
                            <Mail size={13} />
                          </a>
                        )}
                        {ct.phone && (
                          <a className="icon-btn" href={`tel:${ct.phone}`} title={ct.phone}>
                            <Phone size={13} />
                          </a>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="detail-col">
              <div className="card">
                <div className="card__head">
                  <span className="card__title">DISPOSITION</span>
                  <StatusBadge status={lead.status} />
                </div>
                <div className="card__body">
                  <div className="dispo-row">
                    <label>Status</label>
                    <div className="status-seg">
                      {LEAD_STATUSES.map((s) => (
                        <button
                          key={s}
                          type="button"
                          className={`is-${s}`}
                          data-on={lead.status === s}
                          onClick={() => void setStatus(s)}
                        >
                          {STATUS_LABEL[s]}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="dispo-row">
                    <label htmlFor="d-owner">Owner</label>
                    <select
                      id="d-owner"
                      className="select"
                      value={lead.owner ?? ''}
                      onChange={(e) => void setOwner(e.target.value || null)}
                    >
                      <option value="">Unassigned</option>
                      {TEAM.map((m) => (
                        <option key={m.email} value={m.name}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="dispo-row" style={{ marginBottom: 10 }}>
                    <label htmlFor="d-notes">Notes</label>
                    <textarea
                      id="d-notes"
                      className="textarea"
                      placeholder="Owner conversations, valuation chatter, next steps…"
                      value={notesDraft}
                      onChange={(e) => setNotesDraft(e.target.value)}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn--primary"
                      disabled={savingNotes || notesDraft === lead.notes}
                      onClick={() => void saveNotes()}
                    >
                      {savingNotes ? 'Saving…' : 'Save notes'}
                    </button>
                    <button type="button" className="btn" disabled={pushing} onClick={() => void push()}>
                      <Send size={14} />
                      {pushing ? 'Pushing…' : lead.hubspotSyncedAt ? 'Re-push to outreach' : 'Push to outreach'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="card">
                <div className="card__head">
                  <span className="card__title">BUY-BOX FIT</span>
                </div>
                <div className="card__body">
                  <div className="fit-breakdown">
                    {fitParts.map((p) => (
                      <div key={p.label} className="fit-line">
                        <div className="fit-line__top">
                          <span className="t-muted">{p.label}</span>
                          <span className="pts">
                            {p.pts}/{p.max}
                          </span>
                        </div>
                        <div className="fit-line__bar">
                          <div className="fit-line__fill" style={{ width: `${(p.pts / p.max) * 100}%` }} />
                        </div>
                      </div>
                    ))}
                    <div className="fit-total">
                      <span className="t-muted" style={{ fontSize: 12.5 }}>
                        Composite score
                      </span>
                      <span className="fit-total__num">
                        {lead.fitScore}
                        <span className="t-muted" style={{ fontSize: 14, fontFamily: 'var(--font-ui)' }}>
                          /100
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="card">
                <div className="card__head">
                  <span className="card__title">WORKING IT</span>
                </div>
                <div className="card__body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <span className="t-muted" style={{ fontSize: 12.5, lineHeight: 1.55 }}>
                    <UserRound size={12} style={{ verticalAlign: '-1.5px', marginRight: 5 }} />
                    {lead.owner ? (
                      <>
                        <strong style={{ color: 'var(--ink-2)' }}>{lead.owner}</strong> owns this lead.
                      </>
                    ) : (
                      'No one owns this lead yet — assign it above to keep the team from double-dialing.'
                    )}
                  </span>
                  <span className="t-muted" style={{ fontSize: 12.5, lineHeight: 1.55 }}>
                    <Building2 size={12} style={{ verticalAlign: '-1.5px', marginRight: 5 }} />
                    Dispositions write straight back to the lead database — no side spreadsheets.
                  </span>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
