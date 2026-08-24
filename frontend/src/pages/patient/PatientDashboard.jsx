import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/client';

export default function PatientDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({ upcoming: 0, past: 0, prescriptions: 0 });
  const [upcoming, setUpcoming] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    try {
      const [apptRes, rxRes] = await Promise.all([
        api.get('/appointments?status=CONFIRMED&limit=5'),
        api.get('/prescriptions?limit=3'),
      ]);
      setUpcoming(apptRes.data.appointments || []);
      setStats({
        upcoming: apptRes.data.total || 0,
        prescriptions: rxRes.data.total || 0,
      });
    } catch (err) {
      console.error('Dashboard load error:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (d) => new Date(d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const formatTime = (d) => new Date(d).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

  if (loading) return <div className="loader"><div className="spinner" /></div>;

  return (
    <>
      <div className="page-header">
        <h1>Welcome, {user?.firstName} 👋</h1>
        <p>Manage your health appointments and prescriptions</p>
      </div>
      <div className="page-content">
        <div className="stats-grid">
          <div className="stat-card" onClick={() => navigate('/patient/appointments')} style={{ cursor: 'pointer' }}>
            <div className="stat-icon">📅</div>
            <div className="stat-label">Upcoming Appointments</div>
            <div className="stat-value">{stats.upcoming}</div>
          </div>
          <div className="stat-card" onClick={() => navigate('/patient/prescriptions')} style={{ cursor: 'pointer' }}>
            <div className="stat-icon">💊</div>
            <div className="stat-label">Active Prescriptions</div>
            <div className="stat-value">{stats.prescriptions}</div>
          </div>
          <div className="stat-card" onClick={() => navigate('/patient/doctors')} style={{ cursor: 'pointer' }}>
            <div className="stat-icon">🔍</div>
            <div className="stat-label">Find a Doctor</div>
            <div className="stat-value" style={{ fontSize: 16, marginTop: 6 }}>Search & Book →</div>
          </div>
        </div>

        <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 16 }}>Upcoming Appointments</h2>
        {upcoming.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">📋</div>
            <h3>No upcoming appointments</h3>
            <p>Search for a doctor to book your first appointment.</p>
            <button className="btn btn-primary" onClick={() => navigate('/patient/doctors')} style={{ marginTop: 16 }}>
              Find a Doctor
            </button>
          </div>
        ) : (
          upcoming.map((appt) => (
            <div className="appointment-card animate-in" key={appt.id}>
              <div className="appointment-info">
                <h4>Dr. {appt.doctor?.user?.firstName} {appt.doctor?.user?.lastName}</h4>
                <div style={{ fontSize: 13, color: 'var(--primary-400)', fontWeight: 500 }}>
                  {appt.doctor?.specialisation?.name}
                </div>
                <div className="appointment-meta">
                  <span>📅 {formatDate(appt.appointmentDate)}</span>
                  <span>🕐 {formatTime(appt.startTime)}</span>
                </div>
              </div>
              <div className="appointment-actions">
                <span className={`badge badge-status-${appt.status.toLowerCase()}`}>{appt.status}</span>
              </div>
            </div>
          ))
        )}
      </div>
    </>
  );
}
