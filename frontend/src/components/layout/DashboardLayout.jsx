import { useState, useEffect, useRef } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/client';
import {
  IconPlusCross,
  IconHome,
  IconSearch,
  IconCalendar,
  IconPill,
  IconStethoscope,
  IconTag,
  IconClock,
  IconCalendarOff,
  IconUsers,
  IconClipboard,
  IconSettings,
  IconBell,
  IconLogout,
  IconMenu,
  IconClose,
} from '../ui/Icons';

const navConfig = {
  PATIENT: [
    { path: '/patient', label: 'Dashboard', icon: <IconHome />, end: true },
    { path: '/patient/doctors', label: 'Find Doctors', icon: <IconSearch /> },
    { path: '/patient/appointments', label: 'Appointments', icon: <IconCalendar /> },
    { path: '/patient/prescriptions', label: 'Prescriptions', icon: <IconPill /> },
    { path: '/patient/settings', label: 'Profile & Settings', icon: <IconSettings /> },
  ],
  DOCTOR: [
    { path: '/doctor', label: 'Dashboard', icon: <IconHome />, end: true },
    { path: '/doctor/schedule', label: 'My Schedule', icon: <IconClock /> },
    { path: '/doctor/settings', label: 'Profile & Settings', icon: <IconSettings /> },
  ],
  ADMIN: [
    { path: '/admin', label: 'Dashboard', icon: <IconHome />, end: true },
    { path: '/admin/appointments', label: 'Appointments', icon: <IconClipboard /> },
    { path: '/admin/doctors', label: 'Doctors', icon: <IconStethoscope /> },
    { path: '/admin/specialisations', label: 'Specialisations', icon: <IconTag /> },
    { path: '/admin/schedule', label: 'Working Hours', icon: <IconClock /> },
    { path: '/admin/leave', label: 'Doctor Leave', icon: <IconCalendarOff /> },
    { path: '/admin/users', label: 'Users', icon: <IconUsers /> },
    { path: '/admin/settings', label: 'Settings', icon: <IconSettings /> },
  ],
};

const roleLabels = {
  PATIENT: 'Patient Portal',
  DOCTOR: 'Clinician Portal',
  ADMIN: 'Admin Console',
};

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const notifRef = useRef(null);

  const links = navConfig[user?.role] || [];
  const unreadCount = notifications.filter((n) => !n.sentAt).length;

  useEffect(() => {
    setSidebarOpen(false);
    setNotifOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    loadNotifications();
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const loadNotifications = async () => {
    try {
      const { data } = await api.get('/notifications');
      setNotifications(Array.isArray(data) ? data : []);
    } catch {
      // ignore silently
    }
  };

  const markRead = async (id) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, sentAt: new Date().toISOString() } : n))
      );
    } catch {
      // ignore
    }
  };

  const markAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      const now = new Date().toISOString();
      setNotifications((prev) => prev.map((n) => ({ ...n, sentAt: n.sentAt || now })));
    } catch {
      // ignore
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const initials = `${user?.firstName?.[0] || ''}${user?.lastName?.[0] || ''}`.toUpperCase() || 'U';

  return (
    <div className="dashboard-layout">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Main navigation">
        <div className="sidebar-brand">
          <div className="sidebar-brand-left">
            <div className="sidebar-brand-icon">
              <IconPlusCross size={16} />
            </div>
            <div>
              <div className="sidebar-brand-text">HealthCare</div>
              <div className="sidebar-brand-sub">{roleLabels[user?.role] || 'Portal'}</div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon mobile-menu-btn"
            aria-label="Close navigation menu"
            onClick={() => setSidebarOpen(false)}
          >
            <IconClose size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          <div className="sidebar-section-title">Workspace</div>
          {links.map((link) => (
            <NavLink
              key={link.path}
              to={link.path}
              end={link.end}
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            >
              <span className="icon">{link.icon}</span>
              <span>{link.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="user-avatar-sm">{initials}</div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {user?.role === 'DOCTOR' ? `Dr. ${user?.firstName} ${user?.lastName}` : `${user?.firstName} ${user?.lastName}`}
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {user?.email}
              </div>
            </div>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" style={{ width: '100%' }} onClick={handleLogout}>
            <IconLogout size={15} />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="btn btn-secondary btn-icon mobile-menu-btn"
              aria-label="Open navigation menu"
              onClick={() => setSidebarOpen(true)}
            >
              <IconMenu size={18} />
            </button>
            <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 500 }}>
              {roleLabels[user?.role] || 'Workspace'}
            </span>
          </div>

          <div className="topbar-right" ref={notifRef}>
            <button
              type="button"
              className="btn btn-secondary btn-icon notif-trigger"
              aria-label="Notifications"
              aria-expanded={notifOpen}
              onClick={() => setNotifOpen((prev) => !prev)}
            >
              <IconBell size={17} />
              {unreadCount > 0 && <span className="notif-dot" />}
            </button>

            {notifOpen && (
              <div className="notif-popover" role="region" aria-label="Notifications list">
                <div className="notif-popover-header">
                  <span style={{ fontSize: 14, fontWeight: 600 }}>
                    Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}
                  </span>
                  {unreadCount > 0 && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={markAllRead}>
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="notif-list">
                  {notifications.length === 0 ? (
                    <div style={{ padding: 24, textAlign: 'center', fontSize: 13, color: 'var(--text-secondary)' }}>
                      No notifications yet
                    </div>
                  ) : (
                    notifications.slice(0, 12).map((n) => (
                      <div
                        key={n.id}
                        className={`notif-item ${!n.sentAt ? 'unread' : ''}`}
                        onClick={() => !n.sentAt && markRead(n.id)}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                            {n.subject}
                          </span>
                          {!n.sentAt && <span className="badge badge-solid" style={{ fontSize: 10, padding: '1px 6px' }}>New</span>}
                        </div>
                        <p style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>{n.body}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        <Outlet />
      </div>
    </div>
  );
}
