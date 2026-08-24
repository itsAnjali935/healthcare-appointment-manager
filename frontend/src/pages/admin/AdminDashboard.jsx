import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/client';

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({ totalDoctors: 0, totalPatients: 0, todayAppointments: 0, totalAppointments: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/admin/stats').then(({ data }) => setStats(data)).catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="loader"><div className="spinner" /></div>;

  return (
    <>
      <div className="page-header">
        <h1>Admin Dashboard 🛡️</h1>
        <p>System overview and management</p>
      </div>
      <div className="page-content">
        <div className="stats-grid">
          <div className="stat-card" onClick={() => navigate('/admin/doctors')} style={{ cursor: 'pointer' }}>
            <div className="stat-icon">👨‍⚕️</div>
            <div className="stat-label">Active Doctors</div>
            <div className="stat-value">{stats.totalDoctors}</div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">👥</div>
            <div className="stat-label">Registered Patients</div>
            <div className="stat-value">{stats.totalPatients}</div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">📅</div>
            <div className="stat-label">Today's Appointments</div>
            <div className="stat-value">{stats.todayAppointments}</div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">📊</div>
            <div className="stat-label">Total Appointments</div>
            <div className="stat-value">{stats.totalAppointments}</div>
          </div>
        </div>

        <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 16 }}>Quick Actions</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
          {[
            { label: 'Manage Doctors', icon: '👨‍⚕️', desc: 'Create, edit, and manage doctor profiles', path: '/admin/doctors' },
            { label: 'Specialisations', icon: '🏷️', desc: 'Add and manage medical specialisations', path: '/admin/specialisations' },
            { label: 'Working Hours', icon: '⏰', desc: 'Set doctor schedules and slot durations', path: '/admin/schedule' },
            { label: 'Doctor Leave', icon: '🗓️', desc: 'Manage doctor leave and handle conflicts', path: '/admin/leave' },
          ].map((item) => (
            <div className="glass-card" key={item.path} style={{ cursor: 'pointer' }} onClick={() => navigate(item.path)}>
              <div style={{ fontSize: 32, marginBottom: 12 }}>{item.icon}</div>
              <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>{item.label}</h3>
              <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
