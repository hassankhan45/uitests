import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bookmark,
  BookmarkPlus,
  Check,
  ChevronDown,
  Download,
  Globe,
  Link2,
  Mail,
  Search,
  Send,
  SlidersHorizontal,
  UserRound,
  X,
} from 'lucide-react';
import {
  bulkPatchLeads,
  DEFAULT_PAGE_SIZE,
  fetchLeads,
  fetchLeadsForExport,
  patchLead,
  pushToOutreach,
} from '../api/client';
import { ALL_CATEGORIES, ALL_NAICS, ALL_STATES, TEAM } from '../api/db';
import type { Company, LeadQuery, LeadSortKey, LeadStatus } from '../types';
import { LEAD_SOURCES, LEAD_STATUSES } from '../types';
import { countActiveFilters, parseLeadQuery, serializeLeadQuery } from '../lib/leadQuery';
import { addSegment, loadSegments, removeSegment, type Segment } from '../lib/segments';
import { downloadLeadsCsv } from '../lib/csv';
import { fmtMoney, fmtRelative } from '../lib/format';
import {
  Avatar,
  EmptyState,
  FitScore,
  Menu,
  Pager,
  SkeletonRows,
  STATUS_LABEL,
  StatusBadge,
  SyncState,
} from '../components/ui';
import { useToast } from '../state/toast';

const COL_COUNT = 10;

// --------------------------------------------------------------- header

function Th({
  label,
  sortKey,
  query,
  onSort,
  numeric,
}: {
  label: string;
  sortKey?: LeadSortKey;
  query: LeadQuery;
  onSort: (k: LeadSortKey) => void;
  numeric?: boolean;
}) {
  if (!sortKey) return <th style={numeric ? { textAlign: 'right' } : undefined}>{label}</th>;
  const active = (query.sort ?? 'fitScore') === sortKey;
  const dir = active ? (query.dir ?? defaultDir(sortKey)) : undefined;
  const Icon = !active ? ArrowUpDown : dir === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th style={numeric ? { textAlign: 'right' } : undefined}>
      <button type="button" className="th-sort" data-active={active} onClick={() => onSort(sortKey)}>
        {label}
        <Icon size={11} />
      </button>
    </th>
  );
}

function defaultDir(k: LeadSortKey): 'asc' | 'desc' {
  return k === 'name' || k === 'category' || k === 'state' || k === 'status' ? 'asc' : 'desc';
}

// ----------------------------------------------------------------- page

export function LeadsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();

  const query = useMemo(() => parseLeadQuery(searchParams), [searchParams]);
  const page = query.page ?? 1;

  const [rows, setRows] = useState<Company[]>([]);
  const [total, setTotal] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [segments, setSegments] = useState<Segment[]>(loadSegments);
  const [saveOpen, setSaveOpen] = useState(false);

  // search input is debounced against the URL
  const [searchText, setSearchText] = useState(query.q ?? '');
  useEffect(() => setSearchText(query.q ?? ''), [query.q]);

  const reqId = useRef(0);
  const load = useCallback(() => {
    const id = ++reqId.current;
    setFetching(true);
    void fetchLeads(query).then((p) => {
      if (reqId.current !== id) return;
      setRows(p.rows);
      setTotal(p.total);
      setFetching(false);
      setLoaded(true);
    });
  }, [query]);

  useEffect(() => {
    load();
    setSelected(new Set());
  }, [load]);

  /** Merge a partial change into the URL; non-page changes reset paging. */
  const update = useCallback(
    (patch: Partial<LeadQuery>) => {
      const next: LeadQuery = { ...query, ...patch };
      if (!('page' in patch)) next.page = undefined;
      setSearchParams(serializeLeadQuery(next), { replace: false });
    },
    [query, setSearchParams],
  );

  // debounce free-text search → URL
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const onSearch = (text: string) => {
    setSearchText(text);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => update({ q: text || undefined }), 280);
  };

  const onSort = (k: LeadSortKey) => {
    const active = (query.sort ?? 'fitScore') === k;
    const dir = active ? ((query.dir ?? defaultDir(k)) === 'asc' ? 'desc' : 'asc') : defaultDir(k);
    update({ sort: k, dir });
  };

  const nActive = countActiveFilters(query);

  // ------------------------------------------------------- row mutations

  const applyRow = (updated: Company) =>
    setRows((rs) => rs.map((r) => (r.id === updated.id ? updated : r)));

  const setStatus = async (c: Company, status: LeadStatus) => {
    applyRow({ ...c, status }); // optimistic
    const updated = await patchLead(c.id, { status });
    applyRow(updated);
    toast(`${c.name} → ${STATUS_LABEL[status]}`);
  };

  const setOwner = async (c: Company, owner: string | null) => {
    applyRow({ ...c, owner });
    const updated = await patchLead(c.id, { owner });
    applyRow(updated);
    toast(owner ? `Assigned to ${owner.split(' ')[0]}` : 'Owner cleared');
  };

  // -------------------------------------------------------- bulk actions

  const ids = useMemo(() => [...selected], [selected]);

  const bulkStatus = async (status: LeadStatus) => {
    const n = await bulkPatchLeads(ids, { status });
    toast(`${n} leads → ${STATUS_LABEL[status]}`);
    setSelected(new Set());
    load();
  };

  const bulkOwner = async (owner: string | null) => {
    const n = await bulkPatchLeads(ids, { owner });
    toast(owner ? `${n} leads assigned to ${owner.split(' ')[0]}` : `${n} leads unassigned`);
    setSelected(new Set());
    load();
  };

  const bulkPush = async () => {
    const n = await pushToOutreach(ids);
    toast(`Pushed ${n} leads to Instantly — sync recorded`);
    setSelected(new Set());
    load();
  };

  const exportCsv = async (selectionOnly: boolean) => {
    const all = await fetchLeadsForExport(query);
    const out = selectionOnly ? all.filter((c) => selected.has(c.id)) : all;
    downloadLeadsCsv(out, selectionOnly ? 'leads-selection.csv' : 'leads-filtered.csv');
    toast(`Exported ${out.length} leads to CSV`);
  };

  // ----------------------------------------------------------- segments

  const currentSearch = useMemo(() => {
    const sp = serializeLeadQuery({ ...query, page: undefined });
    return sp.toString();
  }, [query]);

  const sameSearch = (a: string, b: string) => {
    const norm = (s: string) => new URLSearchParams(s).toString().split('&').sort().join('&');
    return norm(a) === norm(b);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast('Link copied — filters included');
    } catch {
      toast('Could not access clipboard', 'error');
    }
  };

  // ------------------------------------------------------------- render

  const pageIds = rows.map((r) => r.id);
  const allChecked = pageIds.length > 0 && pageIds.every((id) => selected.has(id));
  const someChecked = pageIds.some((id) => selected.has(id));

  const toggleAll = () => {
    setSelected((s) => {
      const next = new Set(s);
      if (allChecked) pageIds.forEach((id) => next.delete(id));
      else pageIds.forEach((id) => next.add(id));
      return next;
    });
  };

  const toggleOne = (id: string) => {
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Leads</h1>
          <p className="page-sub">
            Every company the engine has qualified against the buy box — search it, slice it, work it.
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn" onClick={copyLink}>
            <Link2 size={14} />
            Share view
          </button>
          <button type="button" className="btn" onClick={() => exportCsv(false)}>
            <Download size={14} />
            Export
          </button>
        </div>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={14} />
          <input
            className="input"
            placeholder="Search name, city, NAICS…"
            value={searchText}
            onChange={(e) => onSearch(e.target.value)}
          />
        </div>
        <button
          type="button"
          className="btn filter-trigger"
          onClick={() => setShowFilters((v) => !v)}
          aria-expanded={showFilters}
        >
          <SlidersHorizontal size={14} />
          Filters
          {nActive > 0 && <span className="filter-count">{nActive}</span>}
        </button>
        {nActive > 0 && (
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => setSearchParams(new URLSearchParams())}
          >
            <X size={13} />
            Clear
          </button>
        )}
        <div className="toolbar__spacer" />
        {(nActive > 0 || query.sort) && (
          <button type="button" className="btn" onClick={() => setSaveOpen(true)}>
            <BookmarkPlus size={14} />
            Save segment
          </button>
        )}
      </div>

      <div className="chip-row">
        <span className="chip-row__label">
          <Bookmark size={11} />
          Segments
        </span>
        {segments.map((s) => {
          const active = sameSearch(s.search, currentSearch);
          return (
            <button
              key={s.id}
              type="button"
              className={`seg-chip${active ? ' seg-chip--active' : ''}`}
              onClick={() => setSearchParams(new URLSearchParams(s.search))}
              title={`/leads?${s.search}`}
            >
              {s.name}
              <span
                className="seg-chip__x"
                role="button"
                aria-label={`Delete segment ${s.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setSegments(removeSegment(s.id));
                  toast('Segment removed');
                }}
              >
                <X size={11} />
              </span>
            </button>
          );
        })}
        {segments.length === 0 && (
          <span className="t-muted" style={{ fontSize: 12.5 }}>
            none saved yet — filter the list, then “Save segment”
          </span>
        )}
      </div>

      {showFilters && (
        <FilterPanel query={query} update={update} onClose={() => setShowFilters(false)} />
      )}

      <div className="table-card">
        <div className="table-scroll">
          <table className={`data${fetching && loaded ? ' is-fetching' : ''}`}>
            <thead>
              <tr>
                <th className="col-check">
                  <input
                    type="checkbox"
                    className="checkbox"
                    checked={allChecked}
                    ref={(el) => {
                      if (el) el.indeterminate = !allChecked && someChecked;
                    }}
                    onChange={toggleAll}
                    aria-label="Select page"
                  />
                </th>
                <Th label="Company" sortKey="name" query={query} onSort={onSort} />
                <Th label="Category" sortKey="category" query={query} onSort={onSort} />
                <Th label="Location" sortKey="state" query={query} onSort={onSort} />
                <Th label="Revenue" sortKey="estimatedRevenue" query={query} onSort={onSort} numeric />
                <Th label="Emp" sortKey="numberOfEmployees" query={query} onSort={onSort} numeric />
                <Th label="Fit" sortKey="fitScore" query={query} onSort={onSort} />
                <Th label="Status" sortKey="status" query={query} onSort={onSort} />
                <th>Owner</th>
                <th>Outreach</th>
              </tr>
            </thead>
            <tbody>
              {!loaded ? (
                <SkeletonRows cols={COL_COUNT} />
              ) : rows.length === 0 ? (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={COL_COUNT}>
                    <EmptyState
                      title="No leads match this view"
                      hint="Loosen a filter or clear the search to widen the slice."
                      action={
                        <button
                          type="button"
                          className="btn btn--sm"
                          onClick={() => setSearchParams(new URLSearchParams())}
                        >
                          Clear all filters
                        </button>
                      }
                    />
                  </td>
                </tr>
              ) : (
                rows.map((c) => (
                  <tr
                    key={c.id}
                    data-selected={selected.has(c.id)}
                    onClick={() => navigate(`/leads/${c.id}`)}
                  >
                    <td className="col-check" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        className="checkbox"
                        checked={selected.has(c.id)}
                        onChange={() => toggleOne(c.id)}
                        aria-label={`Select ${c.name}`}
                      />
                    </td>
                    <td>
                      <div className="cell-co">
                        <span className="cell-co__name">
                          {c.name}
                          {c.website && <Globe size={11.5} aria-label="Has website" />}
                          {c.email && <Mail size={11.5} aria-label="Has email" />}
                        </span>
                        <span className="cell-co__sub">
                          {c.naics} · {c.naicsLabel}
                        </span>
                      </div>
                    </td>
                    <td>{c.category}</td>
                    <td>
                      {c.city}, {c.state}
                    </td>
                    <td className="cell-num" style={{ textAlign: 'right' }}>
                      {fmtMoney(c.estimatedRevenue)}
                    </td>
                    <td className="cell-num" style={{ textAlign: 'right' }}>
                      {c.numberOfEmployees}
                    </td>
                    <td>
                      <FitScore score={c.fitScore} />
                    </td>
                    <td>
                      <Menu
                        stop
                        buttonClass="cell-edit"
                        button={
                          <>
                            <StatusBadge status={c.status} />
                            <ChevronDown size={12} />
                          </>
                        }
                      >
                        {(close) => (
                          <>
                            <div className="menu__label">Set status</div>
                            {LEAD_STATUSES.map((s) => (
                              <button
                                key={s}
                                type="button"
                                className={`menu__item${s === c.status ? ' menu__item--active' : ''}`}
                                onClick={() => {
                                  close();
                                  void setStatus(c, s);
                                }}
                              >
                                {s === c.status ? <Check size={13} /> : <span style={{ width: 13 }} />}
                                {STATUS_LABEL[s]}
                              </button>
                            ))}
                          </>
                        )}
                      </Menu>
                    </td>
                    <td>
                      <Menu
                        stop
                        buttonClass="cell-edit"
                        button={
                          c.owner ? (
                            <span className="owner-cell">
                              <Avatar name={c.owner} />
                              {c.owner.split(' ')[0]}
                            </span>
                          ) : (
                            <span className="owner-cell owner-cell--none">
                              <UserRound size={14} />
                              Assign
                            </span>
                          )
                        }
                      >
                        {(close) => (
                          <>
                            <div className="menu__label">Assign owner</div>
                            {TEAM.map((m) => (
                              <button
                                key={m.email}
                                type="button"
                                className={`menu__item${m.name === c.owner ? ' menu__item--active' : ''}`}
                                onClick={() => {
                                  close();
                                  void setOwner(c, m.name);
                                }}
                              >
                                <Avatar name={m.name} />
                                {m.name}
                              </button>
                            ))}
                            <div className="menu__sep" />
                            <button
                              type="button"
                              className="menu__item"
                              onClick={() => {
                                close();
                                void setOwner(c, null);
                              }}
                            >
                              <span style={{ width: 26 }} />
                              Unassigned
                            </button>
                          </>
                        )}
                      </Menu>
                    </td>
                    <td>
                      <SyncState
                        syncedAt={c.hubspotSyncedAt}
                        relative={c.hubspotSyncedAt ? fmtRelative(c.hubspotSyncedAt) : null}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pager
          page={page}
          pageSize={DEFAULT_PAGE_SIZE}
          total={total}
          onPage={(p) => update({ page: p })}
        />
      </div>

      {selected.size > 0 && (
        <div className="bulk-bar">
          <span className="bulk-bar__count">
            <em>{selected.size}</em> selected
          </span>
          <Menu
            up
            buttonClass="bulk-btn"
            button={
              <>
                Set status <ChevronDown size={12} />
              </>
            }
          >
            {(close) => (
              <>
                {LEAD_STATUSES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className="menu__item"
                    onClick={() => {
                      close();
                      void bulkStatus(s);
                    }}
                  >
                    <StatusBadge status={s} />
                  </button>
                ))}
              </>
            )}
          </Menu>
          <Menu
            up
            buttonClass="bulk-btn"
            button={
              <>
                Assign <ChevronDown size={12} />
              </>
            }
          >
            {(close) => (
              <>
                {TEAM.map((m) => (
                  <button
                    key={m.email}
                    type="button"
                    className="menu__item"
                    onClick={() => {
                      close();
                      void bulkOwner(m.name);
                    }}
                  >
                    <Avatar name={m.name} />
                    {m.name}
                  </button>
                ))}
                <div className="menu__sep" />
                <button
                  type="button"
                  className="menu__item"
                  onClick={() => {
                    close();
                    void bulkOwner(null);
                  }}
                >
                  <span style={{ width: 26 }} />
                  Unassigned
                </button>
              </>
            )}
          </Menu>
          <div className="bulk-bar__sep" />
          <button type="button" className="bulk-btn" onClick={() => void bulkPush()}>
            <Send size={13} />
            Push to outreach
          </button>
          <button type="button" className="bulk-btn" onClick={() => void exportCsv(true)}>
            <Download size={13} />
            Export
          </button>
          <div className="bulk-bar__sep" />
          <button
            type="button"
            className="bulk-btn"
            onClick={() => setSelected(new Set())}
            aria-label="Clear selection"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {saveOpen && (
        <SaveSegmentModal
          onClose={() => setSaveOpen(false)}
          onSave={(name) => {
            setSegments(addSegment(name, currentSearch));
            setSaveOpen(false);
            toast(`Segment “${name}” saved`);
          }}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------- filter panel

function FilterPanel({
  query,
  update,
  onClose,
}: {
  query: LeadQuery;
  update: (p: Partial<LeadQuery>) => void;
  onClose: () => void;
}) {
  const naicsOptions = query.category
    ? ALL_NAICS.filter((n) => n.category === query.category)
    : ALL_NAICS;

  const numOr = (v: string): number | undefined => (v === '' ? undefined : Number(v));

  return (
    <div className="filter-panel">
      <div className="filter-grid">
        <div className="ffield">
          <label htmlFor="f-cat">Category</label>
          <select
            id="f-cat"
            className="select"
            value={query.category ?? ''}
            onChange={(e) => update({ category: e.target.value || undefined, naics: undefined })}
          >
            <option value="">All categories</option>
            {ALL_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="ffield">
          <label htmlFor="f-naics">NAICS</label>
          <select
            id="f-naics"
            className="select"
            value={query.naics ?? ''}
            onChange={(e) => update({ naics: e.target.value || undefined })}
          >
            <option value="">All codes</option>
            {naicsOptions.map((n) => (
              <option key={n.code} value={n.code}>
                {n.code} — {n.label}
              </option>
            ))}
          </select>
        </div>
        <div className="ffield">
          <label htmlFor="f-state">State</label>
          <select
            id="f-state"
            className="select"
            value={query.state ?? ''}
            onChange={(e) => update({ state: e.target.value || undefined })}
          >
            <option value="">All states</option>
            {ALL_STATES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <div className="ffield">
          <label htmlFor="f-status">Status</label>
          <select
            id="f-status"
            className="select"
            value={query.status ?? ''}
            onChange={(e) => update({ status: (e.target.value || undefined) as LeadStatus | undefined })}
          >
            <option value="">Any status</option>
            {LEAD_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
        <div className="ffield">
          <label htmlFor="f-owner">Owner</label>
          <select
            id="f-owner"
            className="select"
            value={query.owner ?? ''}
            onChange={(e) => update({ owner: e.target.value || undefined })}
          >
            <option value="">Anyone</option>
            <option value="unassigned">Unassigned</option>
            {TEAM.map((m) => (
              <option key={m.email} value={m.name}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
        <div className="ffield">
          <label htmlFor="f-source">Source</label>
          <select
            id="f-source"
            className="select"
            value={query.source ?? ''}
            onChange={(e) => update({ source: (e.target.value || undefined) as LeadQuery['source'] })}
          >
            <option value="">Any source</option>
            {LEAD_SOURCES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <div className="ffield">
          <label>Revenue ($M)</label>
          <div className="range-pair">
            <input
              className="input"
              type="number"
              min={0}
              step={0.5}
              placeholder="1.5"
              value={query.revMin ?? ''}
              onChange={(e) => update({ revMin: numOr(e.target.value) })}
            />
            <span>–</span>
            <input
              className="input"
              type="number"
              min={0}
              step={0.5}
              placeholder="25"
              value={query.revMax ?? ''}
              onChange={(e) => update({ revMax: numOr(e.target.value) })}
            />
          </div>
        </div>
        <div className="ffield">
          <label>Employees</label>
          <div className="range-pair">
            <input
              className="input"
              type="number"
              min={0}
              placeholder="6"
              value={query.empMin ?? ''}
              onChange={(e) => update({ empMin: numOr(e.target.value) })}
            />
            <span>–</span>
            <input
              className="input"
              type="number"
              min={0}
              placeholder="75"
              value={query.empMax ?? ''}
              onChange={(e) => update({ empMax: numOr(e.target.value) })}
            />
          </div>
        </div>
        <div className="ffield">
          <label htmlFor="f-fit">Min fit score</label>
          <select
            id="f-fit"
            className="select"
            value={query.minFit ?? ''}
            onChange={(e) => update({ minFit: e.target.value ? Number(e.target.value) : undefined })}
          >
            <option value="">Any fit</option>
            <option value="90">90+ — bullseye</option>
            <option value="80">80+ — strong</option>
            <option value="60">60+ — workable</option>
          </select>
        </div>
        <div className="ffield">
          <label htmlFor="f-sync">Outreach</label>
          <select
            id="f-sync"
            className="select"
            value={query.synced ?? ''}
            onChange={(e) => update({ synced: (e.target.value || undefined) as LeadQuery['synced'] })}
          >
            <option value="">Any</option>
            <option value="synced">Synced</option>
            <option value="unsynced">Never synced</option>
          </select>
        </div>
      </div>
      <div className="filter-panel__foot">
        <div style={{ display: 'flex', gap: 8 }}>
          <label className="check-pill" data-on={!!query.hasWebsite}>
            <input
              type="checkbox"
              checked={!!query.hasWebsite}
              onChange={(e) => update({ hasWebsite: e.target.checked || undefined })}
            />
            <Globe size={13} />
            Has website
          </label>
          <label className="check-pill" data-on={!!query.hasEmail}>
            <input
              type="checkbox"
              checked={!!query.hasEmail}
              onChange={(e) => update({ hasEmail: e.target.checked || undefined })}
            />
            <Mail size={13} />
            Has email
          </label>
        </div>
        <button type="button" className="btn btn--sm" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
}

// ------------------------------------------------------ save segment UI

function SaveSegmentModal({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (name: string) => void;
}) {
  const [name, setName] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => inputRef.current?.focus(), []);

  const submit = () => {
    if (name.trim()) onSave(name.trim());
  };

  return (
    <div className="modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-label="Save segment">
        <h2 className="modal__title">Save this segment</h2>
        <p className="modal__desc">
          Names the current filters + sort so anyone on the team can re-run this exact view. The
          link is shareable as-is.
        </p>
        <input
          ref={inputRef}
          className="input"
          style={{ width: '100%', marginTop: 16 }}
          placeholder="e.g. HVAC in TX · 10–50 emp · has website"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
        />
        <div className="modal__actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" disabled={!name.trim()} onClick={submit}>
            <BookmarkPlus size={14} />
            Save segment
          </button>
        </div>
      </div>
    </div>
  );
}
