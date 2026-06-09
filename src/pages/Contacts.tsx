import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Mail, Phone, Search } from 'lucide-react';
import { DEFAULT_PAGE_SIZE, fetchContacts, type ContactWithCompany } from '../api/client';
import { Avatar, EmptyState, Pager, SkeletonRows } from '../components/ui';

export function ContactsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') ?? '';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);

  const [rows, setRows] = useState<ContactWithCompany[]>([]);
  const [total, setTotal] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [searchText, setSearchText] = useState(q);

  useEffect(() => setSearchText(q), [q]);

  const reqId = useRef(0);
  useEffect(() => {
    const id = ++reqId.current;
    setFetching(true);
    void fetchContacts({ q: q || undefined, page }).then((p) => {
      if (reqId.current !== id) return;
      setRows(p.rows);
      setTotal(p.total);
      setFetching(false);
      setLoaded(true);
    });
  }, [q, page]);

  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const onSearch = (text: string) => {
    setSearchText(text);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      const sp = new URLSearchParams();
      if (text) sp.set('q', text);
      setSearchParams(sp);
    }, 280);
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Contacts</h1>
          <p className="page-sub">Owners and decision-makers tied to the lead list.</p>
        </div>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={14} />
          <input
            className="input"
            placeholder="Search people, titles, companies…"
            value={searchText}
            onChange={(e) => onSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="table-card">
        <div className="table-scroll">
          <table className={`data${fetching && loaded ? ' is-fetching' : ''}`}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Title</th>
                <th>Company</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Location</th>
              </tr>
            </thead>
            <tbody>
              {!loaded ? (
                <SkeletonRows cols={6} />
              ) : rows.length === 0 ? (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={6}>
                    <EmptyState title="No contacts found" hint="Try a different name, title or company." />
                  </td>
                </tr>
              ) : (
                rows.map((ct) => (
                  <tr key={ct.id} style={{ cursor: 'default' }}>
                    <td>
                      <span className="owner-cell">
                        <Avatar name={ct.name} />
                        <strong>{ct.name}</strong>
                        {ct.isOwner && (
                          <span className="badge badge--brass" style={{ marginLeft: 2 }}>
                            Owner
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="t-muted">{ct.title}</td>
                    <td>
                      <Link
                        to={`/leads/${ct.company.id}`}
                        style={{ fontWeight: 600, color: 'var(--accent)' }}
                      >
                        {ct.company.name}
                      </Link>
                      <span className="t-muted"> · {ct.company.category}</span>
                    </td>
                    <td>
                      {ct.email ? (
                        <a className="t-muted" href={`mailto:${ct.email}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <Mail size={12} />
                          {ct.email}
                        </a>
                      ) : (
                        <span className="t-muted">—</span>
                      )}
                    </td>
                    <td className="t-muted">
                      {ct.phone ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <Phone size={12} />
                          {ct.phone}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="t-muted">
                      {ct.company.city}, {ct.company.state}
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
          onPage={(p) => {
            const sp = new URLSearchParams(searchParams);
            if (p > 1) sp.set('page', String(p));
            else sp.delete('page');
            setSearchParams(sp);
          }}
        />
      </div>
    </div>
  );
}
