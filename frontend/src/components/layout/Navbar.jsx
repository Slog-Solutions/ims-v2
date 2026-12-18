import usePagination from '../common/usePagination.jsx';
import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { flushSync } from 'react-dom';
import { useSelector, useDispatch } from 'react-redux';
import { toggleSidebar } from '../../store/slices/uiSlice.js';
import { logoutUser } from '../../store/slices/authSlice.js';
import { useTheme } from '../../context/ThemeContext.jsx';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  AnimatePresence, motion, useAnimationControls, useReducedMotion,
} from 'framer-motion';
import {
  Menu, Sun, Moon, Bell, LogOut, User,
  Settings, ChevronDown, ChevronRight, FileSpreadsheet,
  Grid, BookOpen, LayoutDashboard, ShieldAlert
} from 'lucide-react';
import api from '../../api/api.js';
import BrandMark from './BrandMark.jsx';
import { easeOut } from '../../motion/tokens.ts';

const TOP_LINKS = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/catalog', label: 'Items' },
  { to: '/vouchers', label: 'Voucher Logs' },
  { to: '/condemnations', label: 'Condemnation' },
  { to: '/reports', label: 'Ledgers' },
];

const PROFILE_MENU = {
  master: [
    { icon: LayoutDashboard, label: 'HQ Dashboard', to: '/dashboard' },
    { icon: Grid, label: 'Nomenclature Master', to: '/items' },
    { icon: FileSpreadsheet, label: 'Vouchers Approval', to: '/vouchers' },
    { icon: ShieldAlert, label: 'Condemnations', to: '/condemnations' },
    { icon: BookOpen, label: 'Stock Ledgers', to: '/reports' },
    { icon: Settings, label: 'Profile Settings', to: '/profile' },
  ],
  establishment: [
    { icon: LayoutDashboard, label: 'Unit Dashboard', to: '/dashboard' },
    { icon: FileSpreadsheet, label: 'My Voucher Logs', to: '/vouchers' },
    { icon: ShieldAlert, label: 'Condemnation Boards', to: '/condemnations' },
    { icon: BookOpen, label: 'My Stock Ledgers', to: '/reports' },
    { icon: Settings, label: 'Profile Settings', to: '/profile' },
  ],
};

const Navbar = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useSelector((state) => state.auth);
  const { unreadNotificationsCount, notifications, sidebarOpen } = useSelector((state) => state.ui);
  const { theme, toggleTheme } = useTheme();
  const reduceMotion = useReducedMotion();
  const navbarControls = useAnimationControls();
  const bellControls = useAnimationControls();
  const isCatalogPage = location.pathname === '/catalog';

  const [openMenu, setOpenMenu] = useState(null);
  const profileOpen = openMenu === 'profile';
  const notificationsOpen = openMenu === 'notifications';
  const alertsPage = usePagination(notifications ?? [], notificationsOpen);
  const [scrolled, setScrolled] = useState(false);
  const menuRef = useRef(null);
  const linksSlot = useRef(null);
  const links = useRef(null);

  // Keep the links measurable when hidden so they can return as soon as they fit.
  useLayoutEffect(() => {
    const slot = linksSlot.current;
    const row = links.current;
    const update = () => slot.classList.toggle('is-compact', row.offsetWidth > slot.clientWidth);
    const observer = new ResizeObserver(update);
    observer.observe(slot);
    observer.observe(row);
    update();
    return () => observer.disconnect();
  }, []);
  const themeFadeTimeout = useRef(null);
  const previousUnreadCount = useRef(unreadNotificationsCount);

  useEffect(() => {
    if (isCatalogPage && !reduceMotion) {
      navbarControls.set({ y: -24, opacity: 0, filter: 'blur(8px)' });
      navbarControls.start({
        y: 0,
        opacity: 1,
        filter: 'blur(0px)',
        transition: { duration: 0.4, ease: easeOut },
      });
    } else {
      navbarControls.set({ y: 0, opacity: 1, filter: 'blur(0px)' });
    }
  }, [isCatalogPage, navbarControls, reduceMotion]);

  useEffect(() => {
    if (unreadNotificationsCount > previousUnreadCount.current && !reduceMotion) {
      bellControls.start({
        rotate: [0, -12, 12, -9, 9, 0],
        transition: { duration: 0.5, ease: easeOut },
      });
    }
    previousUnreadCount.current = unreadNotificationsCount;
  }, [bellControls, reduceMotion, unreadNotificationsCount]);

  useEffect(() => () => window.clearTimeout(themeFadeTimeout.current), []);

  useEffect(() => {
    const getScrollEl = () => document.querySelector('.main-content');
    const checkScroll = () => {
      const el = getScrollEl();
      const offset = el ? el.scrollTop : window.scrollY;
      setScrolled(offset > 6);
    };

    const el = getScrollEl();
    if (el) {
      el.addEventListener('scroll', checkScroll, { passive: true });
    }
    window.addEventListener('scroll', checkScroll, { passive: true });
    checkScroll();

    const timer = setTimeout(checkScroll, 100);

    return () => {
      clearTimeout(timer);
      const el = getScrollEl();
      if (el) el.removeEventListener('scroll', checkScroll);
      window.removeEventListener('scroll', checkScroll);
    };
  }, [location.pathname]);

  useEffect(() => {
    const handler = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') setOpenMenu(null); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  const handleLogout = () => {
    setOpenMenu(null);
    dispatch(logoutUser()).then(() => navigate('/login'));
  };

  const handleThemeToggle = (event) => {
    const root = document.documentElement;
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    root.style.setProperty('--theme-reveal-x', `${left + width / 2}px`);
    root.style.setProperty('--theme-reveal-y', `${top + height / 2}px`);

    if (!reduceMotion && typeof document.startViewTransition === 'function') {
      document.startViewTransition(() => flushSync(toggleTheme));
      return;
    }

    root.classList.remove('theme-motion-fade');
    window.clearTimeout(themeFadeTimeout.current);
    void root.offsetWidth;
    root.classList.add('theme-motion-fade');
    flushSync(toggleTheme);
    themeFadeTimeout.current = window.setTimeout(
      () => root.classList.remove('theme-motion-fade'),
      300,
    );
  };

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      dispatch({ type: 'ui/markAllNotificationsRead' });
    } catch (err) {
      console.error(err);
    }
  };

  const menuItems = PROFILE_MENU[user?.role] ?? PROFILE_MENU.establishment;

  return (
    <motion.nav
      className={`navbar-farm ${scrolled ? 'navbar-scrolled' : ''}${isCatalogPage ? ' navbar-catalog-motion' : ''}`}
      role="banner"
      initial={isCatalogPage && !reduceMotion ? { y: -24, opacity: 0, filter: 'blur(8px)' } : false}
      animate={navbarControls}
    >
      <div className="navbar-left">
        <button
          className="sidebar-toggle"
          aria-controls="main-sidebar"
          aria-expanded={sidebarOpen}
          onClick={() => dispatch(toggleSidebar())}
          aria-label={sidebarOpen ? 'Collapse navigation menu' : 'Expand navigation menu'}
          title={sidebarOpen ? 'Collapse menu' : 'Expand menu'}
        >
          <Menu size={24} stroke="currentColor" strokeWidth={2.2} />
        </button>
        <Link to="/dashboard" className="navbar-brand-farm text-decoration-none">
          <BrandMark />
          <span className="navbar-brand-title">BEG &amp; Centre</span>
        </Link>
        {user?.role === 'establishment' && (
          <span title={user.establishmentName} className="badge-pending px-2 py-1 rounded-3" style={{ fontSize: 'var(--fs-xs)' }}>
            {user?.establishmentName}
          </span>
        )}
      </div>

      <div className="navbar-links-slot" ref={linksSlot}>
        <div ref={links} className="navbar-main-links" aria-label="Quick navigation">
          {TOP_LINKS.map(({ to, label }) => {
            const isActive = location.pathname === to;
            return (
              <NavLink
                key={to}
                to={to}
                className={({ isActive: routeIsActive }) => `navbar-main-link${routeIsActive ? ' is-active' : ''}`}
              >
                {label}
                {isActive && (
                  <motion.span
                    className="navbar-active-indicator"
                    layoutId="navbar-active-indicator"
                    transition={{ duration: reduceMotion ? 0.01 : 0.35, ease: easeOut }}
                    aria-hidden="true"
                  />
                )}
              </NavLink>
            );
          })}
        </div>
      </div>

      <div className="navbar-right">
        <button
          className="nav-icon-btn press-scale navbar-theme-toggle"
          onClick={handleThemeToggle}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
        >
          <AnimatePresence mode="sync" initial={false}>
            <motion.span
              key={theme}
              className="navbar-theme-icon"
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, rotate: -180 }}
              animate={{ opacity: 1, rotate: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, rotate: 180 }}
              transition={{ duration: reduceMotion ? 0.01 : 0.3, ease: easeOut }}
              aria-hidden="true"
            >
              {theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
            </motion.span>
          </AnimatePresence>
        </button>

        <div className="dropdown" ref={notificationsOpen ? menuRef : null}>
          <button
            className="nav-icon-btn position-relative press-scale"
            type="button"
            id="notificationsDropdown"
            onClick={() => setOpenMenu(notificationsOpen ? null : 'notifications')}
            aria-expanded={notificationsOpen}
            aria-label={`Notifications${unreadNotificationsCount > 0 ? `, ${unreadNotificationsCount} unread` : ''}`}
          >
            <motion.span animate={bellControls}>
              <Bell size={19} />
            </motion.span>
            {unreadNotificationsCount > 0 && (
              <span className="notif-badge">
                {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
              </span>
            )}
          </button>

          <div
            className={`dropdown-menu notifications-menu card-farm p-0 border-0${notificationsOpen ? " show" : ""}`}
            aria-labelledby="notificationsDropdown"
          >
            <div
              className="d-flex justify-content-between align-items-center px-3 py-2"
              style={{ borderBottom: '1px solid var(--border-color)' }}
            >
              <span className="fw-bold" style={{ fontSize: 'var(--fs-body)' }}>Notifications</span>
              {unreadNotificationsCount > 0 && (
                <button
                  className="btn btn-link text-success text-decoration-none p-0"
                  style={{ fontSize: 'var(--fs-xs)', fontWeight: 600, color: 'var(--primary-green-light)' }}
                  onClick={handleMarkAllRead}
                >
                  Mark all read
                </button>
              )}
            </div>
            <div style={{ maxHeight: '280px', overflowY: 'auto' }}>
              {!notifications || notifications.length === 0 ? (
                <p className="text-center text-muted py-4 mb-0" style={{ fontSize: 'var(--fs-sm)' }}>
                  No notifications yet
                </p>
              ) : (
                alertsPage.rows.map((n) => (
                  <div
                    key={n._id}
                    className={`data-row px-3 py-2 ${n.status?.isRead ? '' : 'notif-unread'}`}
                    style={{ borderBottom: '1px solid var(--border-color)' }}
                  >
                    <div className="fw-semibold text-success" style={{ fontSize: 'var(--fs-sm)', lineHeight: 1.3, color: 'var(--primary-green-light)' }}>
                      {n.title}
                    </div>
                    <div className="text-muted mt-1" style={{ fontSize: 'var(--fs-xs)', lineHeight: 1.4 }}>
                      {n.message}
                    </div>
                  </div>
                ))
              )}
            </div>
            {alertsPage.controls}
          </div>
        </div>

        <span className="navbar-control-divider" aria-hidden="true" />

        {/* Profile Dropdown */}
        <div className="profile-dropdown-wrap" ref={profileOpen ? menuRef : null}>
          <button
            className="user-pill press-scale"
            onClick={() => setOpenMenu(profileOpen ? null : 'profile')}
            aria-haspopup="true"
            aria-expanded={profileOpen}
            aria-label="Account menu"
          >
            {user?.avatar ? (
              <img
                src={user.avatar}
                alt={user?.fullName}
                className="user-avatar"
              />
            ) : (
              <div className="user-avatar-placeholder gradient-bg">
                {user?.firstName?.charAt(0)?.toUpperCase() ?? <User size={16} />}
              </div>
            )}
            <div className="user-info d-none d-sm-block text-start">
              <div className="user-name" title={user?.fullName}>{user?.fullName || 'Military Officer'}</div>
              <div className="user-role" style={{ textTransform: 'capitalize' }}>
                {user?.role === 'master' ? 'HQ Master' : user?.establishmentName}
              </div>
            </div>
            <ChevronDown className="user-pill-chevron" size={16} aria-hidden="true" />
          </button>

          {profileOpen && (
            <div className="profile-dropdown-menu" role="menu">
              <div className="profile-dropdown-header">
                <div className="pd-avatar pd-avatar--placeholder gradient-bg">
                  {user?.firstName?.charAt(0)?.toUpperCase() ?? <User size={18} />}
                </div>
                <div className="pd-user-info text-start">
                  <div className="pd-user-name">{user?.fullName || 'Military Officer'}</div>
                  <div className="pd-user-sub" style={{ fontSize: 'var(--fs-2xs)', color: 'var(--text-muted)' }}>
                    {user?.serviceNumber} | {user?.designation}
                  </div>
                  <div className="pd-user-sub">{user?.email}</div>
                </div>
              </div>

              <div className="profile-dropdown-divider" />

              <nav className="pd-nav">
                {menuItems.map(({ icon: Icon, label, to }) => (
                  <button
                    key={to}
                    className="pd-item"
                    role="menuitem"
                    onClick={() => { setOpenMenu(null); navigate(to); }}
                  >
                    <span className="pd-item-icon">
                      <Icon size={18} />
                    </span>
                    <span className="pd-item-label">{label}</span>
                    <ChevronRight size={15} className="pd-item-arrow" />
                  </button>
                ))}
              </nav>

              <div className="profile-dropdown-divider" />

              <button className="pd-logout" role="menuitem" onClick={handleLogout}>
                <LogOut size={17} />
                Log Out
              </button>
            </div>
          )}
        </div>
      </div>
    </motion.nav>
  );
};

export default Navbar;
