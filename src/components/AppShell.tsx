import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Building2,
  Handshake,
  Home,
  LogOut,
  Search,
  UserRound,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../state/auth';
import { Avatar, Menu } from './ui';
import { CommandPalette } from './CommandPalette';

const NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/leads', label: 'Leads', icon: Building2 },
  { to: '/contacts', label: 'Contacts', icon: UserRound },
] as const;

const NAV_2 = [
  { to: '/operators', label: 'Operators', icon: Wrench },
  { to: '/deals', label: 'Deals', icon: Handshake },
] as const;

export function AppShell() {
  const { user, signOut } = useAuth();
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="sidebar__brand">
          <div className="brand-mark">AO</div>
          <div>
            <div className="sidebar__brand-name">Master Lead List</div>
            <div className="sidebar__brand-sub">American Operator</div>
          </div>
        </div>

        <button type="button" className="sidebar__search" onClick={() => setPaletteOpen(true)}>
          <Search size={14} />
          <span>Search…</span>
          <kbd>⌘K</kbd>
        </button>

        <nav className="sidebar__nav">
          {NAV.map(({ to, label, icon: Icon, ...rest }) => (
            <NavLink key={to} to={to} className="nav-item" {...rest}>
              <Icon size={16} strokeWidth={2} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar__section">Acquisitions</div>
        <nav className="sidebar__nav">
          {NAV_2.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className="nav-item">
              <Icon size={16} strokeWidth={2} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar__foot">
          <Menu
            up
            buttonClass="user-chip"
            button={
              <>
                <Avatar name={user?.name ?? '?'} />
                <span>
                  <span className="user-chip__name">{user?.name}</span>
                  <span className="user-chip__email">{user?.email}</span>
                </span>
              </>
            }
          >
            {(close) => (
              <button
                type="button"
                className="menu__item menu__item--danger"
                onClick={() => {
                  close();
                  signOut();
                }}
              >
                <LogOut size={14} />
                Sign out
              </button>
            )}
          </Menu>
        </div>
      </aside>

      <main className="main">
        <Outlet />
      </main>

      {paletteOpen && <CommandPalette onClose={() => setPaletteOpen(false)} />}
    </div>
  );
}
