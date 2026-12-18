import { useRef, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { createPortal } from 'react-dom';
import { toggleSidebar, setSidebarOpen } from '../../store/slices/uiSlice.js';
import { logoutUser } from '../../store/slices/authSlice.js';
import {
  LayoutDashboard,
  Grid,
  FileSpreadsheet,
  ShieldAlert,
  BookOpen,
  UserCircle,
  LogOut,
  Layers,
  CalendarRange,
  Radio,
  X,
  ShoppingBag
} from 'lucide-react';
import { bouncy, snappy, staggerBase } from '../../motion/tokens.ts';
import { sidebarIconVariants } from '../../motion/variants.js';

const NAV_MAIN = [
  { to: '/dashboard',   icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/catalog',     icon: ShoppingBag,     label: 'Items' },
  { to: '/items',       icon: Grid,            label: 'Nomenclature Master' },
  { to: '/vouchers',     icon: FileSpreadsheet, label: 'Voucher Logs' },
  { to: '/condemnations',icon: ShieldAlert,     label: 'Condemnation Boards' },
  { to: '/reports',      icon: BookOpen,        label: 'Stock Ledgers' },
];

const NAV_OPS = [
  { to: '/equipment-sets', icon: Layers,       label: 'Equipment Central' },
  { to: '/tasks',          icon: CalendarRange, label: 'Task Planner' },
  { to: '/rfid-simulator', icon: Radio,         label: 'RFID Simulator' },
];

const reducedSidebarIconVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.25 } },
};

const SidebarLink = ({
  to, icon: Icon, label, onNavigate, collapsed, catalogMotion, reduceMotion, index,
}) => {
  const [tooltipPosition, setTooltipPosition] = useState(null);
  const linkRef = useRef(null);
  const showTooltip = catalogMotion && collapsed;

  const revealTooltip = () => {
    if (!showTooltip || !linkRef.current) return;
    const bounds = linkRef.current.getBoundingClientRect();
    setTooltipPosition({ left: bounds.right + 10, top: bounds.top + bounds.height / 2 });
  };

  return (
    <>
      <NavLink
        ref={linkRef}
        to={to}
        title={catalogMotion ? undefined : label}
        aria-label={label}
        onClick={onNavigate}
        onMouseEnter={revealTooltip}
        onMouseLeave={() => setTooltipPosition(null)}
        onFocus={revealTooltip}
        onBlur={() => setTooltipPosition(null)}
        className={({ isActive }) =>
          `sidebar-link${isActive ? ' sidebar-link--active' : ''}${catalogMotion ? ' sidebar-link--catalog-motion' : ''}`
        }
      >
        {({ isActive }) => (
          <>
            {isActive && (
              <motion.span
                className="sidebar-active-indicator"
                layoutId="sidebar-active-pill"
                transition={reduceMotion ? { duration: 0.01 } : snappy}
                aria-hidden="true"
              />
            )}
            <motion.span
              key={catalogMotion ? `catalog-${to}` : `static-${to}`}
              className="sidebar-icon"
              aria-hidden="true"
              custom={catalogMotion && !reduceMotion ? index * staggerBase : 0}
              variants={reduceMotion ? reducedSidebarIconVariants : sidebarIconVariants}
              initial={catalogMotion && !isActive ? 'hidden' : false}
              animate="visible"
              whileHover={reduceMotion ? undefined : { scale: 1.12, transition: snappy }}
            >
              <Icon size={collapsed ? 22 : 18} />
            </motion.span>
            <span className="sidebar-link-label" title={label}>{label}</span>
          </>
        )}
      </NavLink>
      {tooltipPosition && showTooltip && createPortal(
        <motion.span
          className="sidebar-motion-tooltip"
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -6 }}
          animate={{ opacity: 1, x: 0 }}
          transition={reduceMotion ? { duration: 0.2 } : snappy}
          style={{ left: tooltipPosition.left, top: tooltipPosition.top, y: '-50%' }}
          aria-hidden="true"
        >
          {label}
        </motion.span>,
        document.body,
      )}
    </>
  );
};

const Sidebar = () => {
  const sidebarOpen = useSelector((state) => state.ui.sidebarOpen);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  const catalogMotion = location.pathname === '/catalog';

  const handleLogout = () => {
    dispatch(logoutUser()).then(() => {
      navigate('/login');
    });
  };

  const closeMobile = () => {
    if (window.innerWidth < 992) {
      dispatch(setSidebarOpen(false));
    }
  };

  return (
    <>
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => dispatch(setSidebarOpen(false))}
          aria-hidden="true"
        />
      )}

      <aside
        id="main-sidebar"
        className={`sidebar-panel${sidebarOpen ? ' sidebar-open' : ' sidebar-collapsed'}`}
        role="navigation"
        aria-label="Main navigation"
      >
        {sidebarOpen && (
          <div className="sidebar-header">
            <button
              className="sidebar-collapse"
              onClick={() => dispatch(toggleSidebar())}
              aria-label="Collapse navigation menu"
              title="Collapse menu"
            >
              <X size={20} />
            </button>
          </div>
        )}

        {/* Navigation links */}
        <nav className="sidebar-nav" onClick={closeMobile}>
          {NAV_MAIN.map((item, index) => (
            <SidebarLink
              key={`${location.pathname}:${item.to}`}
              {...item}
              onNavigate={closeMobile}
              collapsed={!sidebarOpen}
              catalogMotion={catalogMotion}
              reduceMotion={reduceMotion}
              index={index}
            />
          ))}

          {sidebarOpen && (
            <>
              <div className="sidebar-divider" />
              <span
                className="sidebar-section-label"
                title="Engineer Operations"
                tabIndex={0}
              >
                Engineer Operations
              </span>
            </>
          )}

          {NAV_OPS.map((item, index) => (
            <SidebarLink
              key={`${location.pathname}:${item.to}`}
              {...item}
              onNavigate={closeMobile}
              collapsed={!sidebarOpen}
              catalogMotion={catalogMotion}
              reduceMotion={reduceMotion}
              index={NAV_MAIN.length + index}
            />
          ))}

          {sidebarOpen && <div className="sidebar-divider" />}
          <SidebarLink
            key={`${location.pathname}:/profile`}
            to="/profile"
            icon={UserCircle}
            label="Profile"
            onNavigate={closeMobile}
            collapsed={!sidebarOpen}
            catalogMotion={catalogMotion}
            reduceMotion={reduceMotion}
            index={NAV_MAIN.length + NAV_OPS.length}
          />
        </nav>

        <div className="sidebar-logout-wrap">
          <button className="sidebar-logout" onClick={handleLogout} title="Log out" aria-label="Log out">
            <motion.span
              className="sidebar-icon"
              aria-hidden="true"
              initial={catalogMotion ? { opacity: 0, scale: reduceMotion ? 1 : 0.6 } : false}
              animate={{ opacity: 1, scale: 1 }}
              transition={reduceMotion
                ? { duration: 0.25 }
                : { ...bouncy, delay: (NAV_MAIN.length + NAV_OPS.length + 1) * staggerBase }}
              whileHover={reduceMotion ? undefined : { scale: 1.12, transition: snappy }}
            >
              <LogOut size={22} />
            </motion.span>
            {sidebarOpen && <span>Log Out</span>}
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
