/** ⌘K global search across leads + contacts, plus quick navigation. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CornerDownLeft,
  Handshake,
  Home,
  Search,
  UserRound,
  Wrench,
} from 'lucide-react';
import { globalSearch } from '../api/client';
import type { SearchHit } from '../types';

interface NavCmd {
  type: 'nav';
  id: string;
  title: string;
  to: string;
  icon: typeof Home;
}

const NAV_CMDS: NavCmd[] = [
  { type: 'nav', id: 'nav-home', title: 'Go to Home', to: '/', icon: Home },
  { type: 'nav', id: 'nav-leads', title: 'Go to Leads', to: '/leads', icon: Building2 },
  { type: 'nav', id: 'nav-contacts', title: 'Go to Contacts', to: '/contacts', icon: UserRound },
  { type: 'nav', id: 'nav-operators', title: 'Go to Operators', to: '/operators', icon: Wrench },
  { type: 'nav', id: 'nav-deals', title: 'Go to Deals', to: '/deals', icon: Handshake },
];

type Item = SearchHit | NavCmd;

export function CommandPalette({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const reqId = useRef(0);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Debounced server search.
  useEffect(() => {
    const id = ++reqId.current;
    if (!q.trim()) {
      setHits([]);
      setActive(0);
      return;
    }
    const t = setTimeout(() => {
      void globalSearch(q).then((res) => {
        if (reqId.current === id) {
          setHits(res);
          setActive(0);
        }
      });
    }, 120);
    return () => clearTimeout(t);
  }, [q]);

  const navMatches = useMemo(
    () =>
      q.trim()
        ? NAV_CMDS.filter((c) => c.title.toLowerCase().includes(q.trim().toLowerCase()))
        : NAV_CMDS,
    [q],
  );

  const leadHits = hits.filter((h) => h.type === 'lead');
  const contactHits = hits.filter((h) => h.type === 'contact');
  const items: Item[] = [...leadHits, ...contactHits, ...navMatches];

  const go = (item: Item) => {
    onClose();
    if (item.type === 'nav') navigate(item.to);
    else navigate(`/leads/${item.companyId}`);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(items.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter' && items[active]) {
      e.preventDefault();
      go(items[active]);
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  let idx = -1;
  const renderItem = (item: Item) => {
    idx++;
    const i = idx;
    const Icon = item.type === 'nav' ? item.icon : item.type === 'lead' ? Building2 : UserRound;
    return (
      <button
        type="button"
        key={item.type === 'nav' ? item.id : `${item.type}-${item.id}`}
        className="palette__item"
        data-active={i === active}
        onMouseEnter={() => setActive(i)}
        onClick={() => go(item)}
      >
        <span className="palette__item-icon">
          <Icon size={14} />
        </span>
        <span style={{ minWidth: 0 }}>
          <div className="palette__item-title">{item.title}</div>
          {item.type !== 'nav' && <div className="palette__item-sub">{item.subtitle}</div>}
        </span>
        {item.type === 'nav' && <ArrowRight size={13} style={{ marginLeft: 'auto', color: 'var(--faint)' }} />}
      </button>
    );
  };

  return (
    <div className="palette-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="palette" role="dialog" aria-label="Global search">
        <div className="palette__input-row">
          <Search size={17} />
          <input
            ref={inputRef}
            className="palette__input"
            placeholder="Search leads, contacts…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKeyDown}
          />
          <kbd>esc</kbd>
        </div>
        <div className="palette__list">
          {leadHits.length > 0 && <div className="palette__group">Leads</div>}
          {leadHits.map(renderItem)}
          {contactHits.length > 0 && <div className="palette__group">Contacts</div>}
          {contactHits.map(renderItem)}
          {navMatches.length > 0 && <div className="palette__group">Navigate</div>}
          {navMatches.map(renderItem)}
          {q.trim() && items.length === 0 && (
            <div className="empty" style={{ padding: '28px 16px' }}>
              No matches for “{q}”
            </div>
          )}
        </div>
        <div className="palette__hint">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> navigate
          </span>
          <span>
            <CornerDownLeft size={11} /> open
          </span>
        </div>
      </div>
    </div>
  );
}
