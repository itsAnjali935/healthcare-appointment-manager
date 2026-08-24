import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/client';

export default function DoctorDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('upcoming');

  useEffect(() => { loadAppointments(); }, [tab]);

  const loadAppointments = async () => {
    setLoading(true);
    try {
      const statusMap = { upcoming: 'CONFIRMED', completed: 'COMPLETED' };
      const { data } = await api.get(`/appointments?status=${statusMap[tab]}&limit=50`);
      setAppointments(data.appointments || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (d) => new Date(d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const formatTime = (d) => new Date(d).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

  const todayAppts = appointments.filter(a => {
    const today = new Date().toDateString();
    return new Date(a.appointmentDate).toDateString() === today;
  });

  return (
    <>
      <div className="page-header">
        <h1>Dr. {user?.firstName}'s Dashboard 🩺</h1>
        <p>Manage your appointments and patient consultations</p>
      </div>
      <div className="page-content">
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon">📋</div>
            <div className="stat-label">Today's Appointments</div>
            <div className="stat-value">{todayAppts.length}</div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">📅</div>
            <div className="stat-label">Total {tab === 'upcoming' ? 'Upcoming' : 'Completed'}</div>
            <div className="stat-value">{appointments.length}</div>
          </div>
        </div>

        <div className="tabs">
          {['upcoming', 'completed'].map((t) => (
            <button key={t} className={`tab ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="loader"><div className="spinner" /></div>
        ) : appointments.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">📭</div>
            <h3>No {tab} appointments</h3>
          </div>
        ) : (
          appointments.map((appt) => (
            <div className="appointment-card animate-in" key={appt.id}
              style={{ cursor: 'pointer' }} onClick={() => navigate(`/doctor/appointment/${appt.id}`)}>
              <div className="appointment-info">
                <h4>{appt.patient?.user?.firstName} {appt.patient?.user?.lastName}</h4>
                <div className="appointment-meta">
                  <span>📅 {formatDate(appt.appointmentDate)}</span>
                  <span>🕐 {formatTime(appt.startTime)} - {formatTime(appt.endTime)}</span>
                </div>
                {appt.symptoms && (
                  <div style={{ marginTop: 8, fontSize: 13, color: 'var(--text-muted)' }}>
                    💬 {appt.symptoms.description?.slice(0, 100)}...
                  </div>
                )}
                {appt.aiSummaries?.find(s => s.type === 'PRE_VISIT' && s.status === 'COMPLETED') && (
                  <span className="badge badge-info" style={{ marginTop: 8 }}>🤖 AI Summary Available</span>
                )}
              </div>
              <div className="appointment-actions">
                <span className={`badge badge-status-${appt.status.toLowerCase()}`}>{appt.status}</span>
                <button className="btn btn-primary btn-sm">View Details →</button>
              </div>
            </div>
          ))
        )}
      </div>
    </>
  );
}
