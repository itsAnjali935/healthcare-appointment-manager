import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const navConfig = {
  PATIENT: [
    { path: '/patient', label: 'Dashboard', icon: '🏠', end: true },
    { path: '/patient/doctors', label: 'Find Doctors', icon: '🔍' },
    { path: '/patient/appointments', label: 'My Appointments', icon: '📅' },
    { path: '/patient/prescriptions', label: 'Prescriptions', icon: '💊' },
  ],
  DOCTOR: [
    { path: '/doctor', label: 'Dashboard', icon: '🏠', end: true },
  ],
  ADMIN: [
    { path: '/admin', label: 'Dashboard', icon: '🏠', end: true },
    { path: '/admin/doctors', label: 'Manage Doctors', icon: '👨‍⚕️' },
    { path: '/admin/specialisations', label: 'Specialisations', icon: '🏷️' },
    { path: '/admin/schedule', label: 'Working Hours', icon: '⏰' },
    { path: '/admin/leave', label: 'Doctor Leave', icon: '🗓️' },
  ],
};

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const links = navConfig[user?.role] || [];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const roleName = {
    PATIENT: 'Patient',
    DOCTOR: 'Doctor',
    ADMIN: 'Administrator',
  };

  return (
    <div className="dashboard-layout">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-brand-icon">🏥</div>
          <div>
            <div className="sidebar-brand-text">HealthCare</div>
            <div className="sidebar-brand-sub">Appointment Manager</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          <div className="sidebar-section-title">Navigation</div>
          {links.map((link) => (
            <NavLink
              key={link.path}
              to={link.path}
              end={link.end}
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            >
              <span className="icon">{link.icon}</span>
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div style={{ padding: '8px 14px', marginBottom: 8 }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
              {user?.firstName} {user?.lastName}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {roleName[user?.role] || user?.role}
            </div>
          </div>
          <button className="btn btn-ghost" style={{ width: '100%' }} onClick={handleLogout}>
            🚪 Logout
          </button>
        </div>
      </aside>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}
