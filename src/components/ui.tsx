/** Small shared UI primitives. */
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { CheckCheck, ChevronLeft, ChevronRight, CircleDashed, SearchX } from 'lucide-react';
import type { LeadStatus } from '../types';
import { initialsOf } from '../lib/format';

// ----------------------------------------------------------------- badges

export const STATUS_LABEL: Record<LeadStatus, string> = {
  new: 'New',
  contacted: 'Contacted',
  qualified: 'Qualified',
  passed: 'Passed',
};

export function StatusBadge({ status }: { status: LeadStatus }) {
  return <span className={`badge badge--${status}`}>{STATUS_LABEL[status]}</span>;
}

export function FitScore({ score }: { score: number }) {
  const tier = score >= 75 ? 'high' : score >= 50 ? 'mid' : 'low';
  return (
    <span className={`fit fit--${tier}`} title={`Buy-box fit ${score}/100`}>
      <span className="fit__bar">
        <span className="fit__fill" style={{ width: `${score}%` }} />
      </span>
      {score}
    </span>
  );
}

export function SyncState({ syncedAt, relative }: { syncedAt: string | null; relative: string | null }) {
  if (!syncedAt) {
    return (
      <span className="sync-cell sync-cell--none" title="Not pushed to outreach yet">
        <CircleDashed size={13} />
        —
      </span>
    );
  }
  return (
    <span className="sync-cell" title={`Synced to outreach ${new Date(syncedAt).toLocaleString()}`}>
      <CheckCheck size={14} />
      {relative}
    </span>
  );
}

export function Avatar({ name, lg }: { name: string; lg?: boolean }) {
  return <span className={`avatar${lg ? ' avatar--lg' : ''}`}>{initialsOf(name)}</span>;
}

// ------------------------------------------------------------------ menu

interface MenuProps {
  button: ReactNode;
  children: (close: () => void) => ReactNode;
  align?: 'left' | 'right';
  up?: boolean;
  buttonClass?: string;
  stop?: boolean; // stop click propagation (menus inside table rows)
}

export function Menu({ button, children, align = 'left', up = false, buttonClass, stop }: MenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div
      className="menu-wrap"
      ref={ref}
      onClick={stop ? (e) => e.stopPropagation() : undefined}
    >
      <button
        type="button"
        className={buttonClass}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        {button}
      </button>
      {open && (
        <div
          className={`menu ${up ? 'menu--up' : 'menu--down'}${align === 'right' ? ' menu--right' : ''}`}
          role="menu"
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------- pagination

interface PagerProps {
  page: number;
  pageSize: number;
  total: number;
  onPage: (p: number) => void;
}

export function Pager({ page, pageSize, total, onPage }: PagerProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="table-foot">
      <span className="t-num">
        {total === 0 ? 'No results' : `${from.toLocaleString()}–${to.toLocaleString()} of ${total.toLocaleString()}`}
      </span>
      <div className="pager">
        <button
          type="button"
          className="pager__btn"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft size={15} />
        </button>
        <span className="pager__pages">
          {page} / {pages}
        </span>
        <button
          type="button"
          className="pager__btn"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
          aria-label="Next page"
        >
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------ empty state

export function EmptyState({
  title,
  hint,
  action,
}: {
  title: string;
  hint: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <SearchX size={30} strokeWidth={1.5} />
      <div className="empty__title">{title}</div>
      <div>{hint}</div>
      {action}
    </div>
  );
}

// --------------------------------------------------------------- skeleton

export function SkeletonRows({ cols, rows = 8 }: { cols: number; rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }, (_, r) => (
        <tr key={r} style={{ cursor: 'default' }}>
          {Array.from({ length: cols }, (_, c) => (
            <td key={c}>
              <span className="skeleton" style={{ width: c === 1 ? '72%' : '52%' }} />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
