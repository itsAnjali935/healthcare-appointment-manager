import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/client';
import EmptyState from '../../components/ui/EmptyState';
import {
  IconCalendar,
  IconClock,
  IconCheck,
  IconSparkles,
  IconArrowRight,
  IconClipboard,
} from '../../components/ui/Icons';
import { formatDateUTC, formatTimeUTC, getLocalDateStr } from '../../utils/formatters';

export default function DoctorDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState([]);
  const [stats, setStats] = useState({ today: 0, upcoming: 0, completed: 0 });
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('upcoming');

  useEffect(() => {
    loadStats();
  }, []);

  useEffect(() => {
    loadAppointments();
  }, [tab]);

  const loadStats = async () => {
    try {
      const [confRes, compRes] = await Promise.all([
        api.get('/appointments?status=CONFIRMED&limit=100'),
        api.get('/appointments?status=COMPLETED&limit=1'),
      ]);
      const todayStr = getLocalDateStr(0);
      const todayCount = (confRes.data.appointments || []).filter(
        (a) => String(a.appointmentDate).split('T')[0] === todayStr
      ).length;
      setStats({
        today: todayCount,
        upcoming: confRes.data.total || 0,
        completed: compRes.data.total || 0,
      });
    } catch {
      // ignore
    }
  };

  const loadAppointments = async () => {
    setLoading(true);
    try {
      const statusMap = {
        upcoming: 'CONFIRMED',
        completed: 'COMPLETED',
        cancelled: 'CANCELLED',
      };
      const { data } = await api.get(`/appointments?status=${statusMap[tab]}&limit=50`);
      setAppointments(data.appointments || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const filtered = appointments.filter((a) => {
    if (!search.trim()) return true;
    const name = `${a.patient?.user?.firstName || ''} ${a.patient?.user?.lastName || ''}`.toLowerCase();
    return name.includes(search.trim().toLowerCase());
  });

  return (
    <>
      <div className="page-header">
        <div className="page-header-row">
          <div>
            <h1>Dr. {user?.firstName} {user?.lastName}</h1>
            <p>
              {user?.doctor?.specialisation?.name
                ? `${user.doctor.specialisation.name} · Clinical Schedule & Consultations`
                : 'Manage your appointments and patient consultations'}
            </p>
          </div>
          <button type="button" className="btn btn-secondary" onClick={() => navigate('/doctor/schedule')}>
            <IconClock size={16} /> My Schedule
          </button>
        </div>
      </div>

      <div className="page-content">
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Today's Visits</span>
              <span className="stat-icon-box"><IconClock size={16} /></span>
            </div>
            <div className="stat-value">{stats.today}</div>
            <div className="stat-sub">Confirmed for today</div>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Upcoming</span>
              <span className="stat-icon-box"><IconCalendar size={16} /></span>
            </div>
            <div className="stat-value">{stats.upcoming}</div>
            <div className="stat-sub">Confirmed queue</div>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Completed</span>
              <span className="stat-icon-box"><IconCheck size={16} /></span>
            </div>
            <div className="stat-value">{stats.completed}</div>
            <div className="stat-sub">Total consultations</div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
          <div className="tabs" role="tablist" style={{ marginBottom: 0 }}>
            {[
              { id: 'upcoming', label: 'Upcoming' },
              { id: 'completed', label: 'Completed' },
              { id: 'cancelled', label: 'Cancelled' },
            ].map((t) => (
              <button
                type="button"
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                className={`tab ${tab === t.id ? 'active' : ''}`}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <input
            className="input"
            style={{ maxWidth: 260 }}
            placeholder="Filter by patient name..."
            aria-label="Filter appointments by patient name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {loading ? (
          <div className="loader"><div className="spinner" /></div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<IconClipboard size={20} />}
            title={`No ${tab} appointments`}
            description={search ? 'Try clearing the patient search filter.' : `You have no ${tab} consultations.`}
          />
        ) : (
          filtered.map((appt) => {
            const hasPreVisit = appt.aiSummaries?.some(
              (s) => s.type === 'PRE_VISIT' && s.status === 'COMPLETED'
            );

            return (
              <div
                className="appointment-card clickable animate-in"
                key={appt.id}
                onClick={() => navigate(`/doctor/appointment/${appt.id}`)}
              >
                <div className="appointment-info">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <h4>
                      {appt.patient?.user?.firstName} {appt.patient?.user?.lastName}
                    </h4>
                    {hasPreVisit && (
                      <span className="badge badge-info" style={{ fontSize: 11 }}>
                        <IconSparkles size={11} /> AI Pre-Visit Ready
                      </span>
                    )}
                  </div>
                  <div className="appointment-meta">
                    <span className="appointment-meta-item">
                      <IconCalendar size={14} /> {formatDateUTC(appt.appointmentDate)}
                    </span>
                    <span className="appointment-meta-item">
                      <IconClock size={14} /> {formatTimeUTC(appt.startTime)} – {formatTimeUTC(appt.endTime)}
                    </span>
                  </div>
                  {appt.symptoms?.description && (
                    <p style={{ marginTop: 8, fontSize: 13, color: 'var(--text-secondary)' }}>
                      Symptoms: {appt.symptoms.description.length > 110
                        ? `${appt.symptoms.description.slice(0, 110)}...`
                        : appt.symptoms.description}
                    </p>
                  )}
                </div>

                <div className="appointment-actions">
                  <span className={`badge badge-status-${appt.status.toLowerCase()}`}>{appt.status}</span>
                  <button type="button" className="btn btn-primary btn-sm">
                    Open <IconArrowRight size={14} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </>
  );
}
