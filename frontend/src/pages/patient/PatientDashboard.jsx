import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/client';
import EmptyState from '../../components/ui/EmptyState';
import {
  IconCalendar,
  IconCheck,
  IconPill,
  IconSearch,
  IconClock,
  IconArrowRight,
  IconClipboard,
} from '../../components/ui/Icons';
import { formatDateUTC, formatTimeUTC } from '../../utils/formatters';

export default function PatientDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({ upcoming: 0, past: 0, prescriptions: 0 });
  const [upcoming, setUpcoming] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    try {
      const [upcomingRes, pastRes, rxRes, remRes] = await Promise.all([
        api.get('/appointments?status=CONFIRMED&limit=5'),
        api.get('/appointments?status=COMPLETED&limit=1'),
        api.get('/prescriptions?limit=3'),
        api.get('/prescriptions/reminders').catch(() => ({ data: [] })),
      ]);
      setUpcoming(upcomingRes.data.appointments || []);
      setReminders(Array.isArray(remRes.data) ? remRes.data.slice(0, 4) : []);
      setStats({
        upcoming: upcomingRes.data.total || 0,
        past: pastRes.data.total || 0,
        prescriptions: rxRes.data.total || 0,
      });
    } catch (err) {
      console.error('Dashboard load error:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="loader"><div className="spinner" /></div>;

  return (
    <>
      <div className="page-header">
        <div className="page-header-row">
          <div>
            <h1>Welcome, {user?.firstName}</h1>
            <p>Overview of your upcoming visits, prescriptions, and medication reminders</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/patient/doctors')}>
            <IconSearch size={16} /> Book Appointment
          </button>
        </div>
      </div>

      <div className="page-content">
        <div className="stats-grid">
          <div className="stat-card clickable" onClick={() => navigate('/patient/appointments')}>
            <div className="stat-top">
              <span className="stat-label">Upcoming Visits</span>
              <span className="stat-icon-box"><IconCalendar size={16} /></span>
            </div>
            <div className="stat-value">{stats.upcoming}</div>
            <div className="stat-sub">Confirmed appointments</div>
          </div>

          <div className="stat-card clickable" onClick={() => navigate('/patient/appointments')}>
            <div className="stat-top">
              <span className="stat-label">Completed Visits</span>
              <span className="stat-icon-box"><IconCheck size={16} /></span>
            </div>
            <div className="stat-value">{stats.past}</div>
            <div className="stat-sub">Past consultations</div>
          </div>

          <div className="stat-card clickable" onClick={() => navigate('/patient/prescriptions')}>
            <div className="stat-top">
              <span className="stat-label">Prescriptions</span>
              <span className="stat-icon-box"><IconPill size={16} /></span>
            </div>
            <div className="stat-value">{stats.prescriptions}</div>
            <div className="stat-sub">Active records</div>
          </div>

          <div className="stat-card clickable" onClick={() => navigate('/patient/doctors')}>
            <div className="stat-top">
              <span className="stat-label">Find a Doctor</span>
              <span className="stat-icon-box"><IconSearch size={16} /></span>
            </div>
            <div style={{ fontSize: 16, fontWeight: 600, marginTop: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
              Browse Directory <IconArrowRight size={15} />
            </div>
            <div className="stat-sub">Filter by specialisation</div>
          </div>
        </div>

        <div className="two-col-grid">
          <div>
            <div className="section-header">
              <h2 className="section-title">Upcoming Appointments</h2>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate('/patient/appointments')}>
                View all
              </button>
            </div>

            {upcoming.length === 0 ? (
              <EmptyState
                icon={<IconClipboard size={20} />}
                title="No upcoming appointments"
                description="Search our clinician directory to schedule your next consultation."
                action={
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/patient/doctors')}>
                    Find a Doctor
                  </button>
                }
              />
            ) : (
              upcoming.map((appt) => (
                <div className="appointment-card animate-in" key={appt.id}>
                  <div className="appointment-info">
                    <h4>Dr. {appt.doctor?.user?.firstName} {appt.doctor?.user?.lastName}</h4>
                    <div className="appointment-spec">{appt.doctor?.specialisation?.name}</div>
                    <div className="appointment-meta">
                      <span className="appointment-meta-item">
                        <IconCalendar size={14} /> {formatDateUTC(appt.appointmentDate)}
                      </span>
                      <span className="appointment-meta-item">
                        <IconClock size={14} /> {formatTimeUTC(appt.startTime)}
                      </span>
                    </div>
                  </div>
                  <div className="appointment-actions">
                    <span className={`badge badge-status-${appt.status.toLowerCase()}`}>{appt.status}</span>
                  </div>
                </div>
              ))
            )}
          </div>

          <div>
            <div className="section-header">
              <h2 className="section-title">Upcoming Medication Reminders</h2>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate('/patient/prescriptions')}>
                View all
              </button>
            </div>

            {reminders.length === 0 ? (
              <EmptyState
                icon={<IconPill size={20} />}
                title="No pending reminders"
                description="Scheduled reminders from your prescriptions will appear here."
              />
            ) : (
              <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                {reminders.map((rem, idx) => (
                  <div
                    key={rem.id}
                    style={{
                      padding: '14px 18px',
                      borderBottom: idx < reminders.length - 1 ? '1px solid var(--border-color)' : 'none',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 600 }}>{rem.medicationName}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        Dr. {rem.prescription?.doctor?.user?.firstName} {rem.prescription?.doctor?.user?.lastName}
                      </div>
                    </div>
                    <span className="badge badge-neutral">
                      {new Date(rem.scheduledAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} ·{' '}
                      {new Date(rem.scheduledAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
