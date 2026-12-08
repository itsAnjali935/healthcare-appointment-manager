import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/client';
import {
  IconStethoscope,
  IconUsers,
  IconCalendar,
  IconClipboard,
  IconTag,
  IconClock,
  IconCalendarOff,
  IconArrowRight,
} from '../../components/ui/Icons';
import { formatDateUTC, formatTimeUTC } from '../../utils/formatters';

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    totalDoctors: 0,
    totalPatients: 0,
    todayAppointments: 0,
    totalAppointments: 0,
    confirmedAppointments: 0,
    completedAppointments: 0,
    cancelledAppointments: 0,
  });
  const [recentAppointments, setRecentAppointments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/admin/stats'),
      api.get('/appointments?limit=8'),
    ])
      .then(([statsRes, apptRes]) => {
        setStats(statsRes.data);
        setRecentAppointments(apptRes.data.appointments || []);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="loader"><div className="spinner" /></div>;

  return (
    <>
      <div className="page-header">
        <div className="page-header-row">
          <div>
            <h1>Admin Console</h1>
            <p>Clinic capacity, staffing, and appointment metrics at a glance</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/admin/doctors')}>
            Manage Doctors
          </button>
        </div>
      </div>

      <div className="page-content">
        <div className="stats-grid">
          <div className="stat-card clickable" onClick={() => navigate('/admin/doctors')}>
            <div className="stat-top">
              <span className="stat-label">Active Doctors</span>
              <span className="stat-icon-box"><IconStethoscope size={16} /></span>
            </div>
            <div className="stat-value">{stats.totalDoctors}</div>
            <div className="stat-sub">Available clinicians</div>
          </div>

          <div className="stat-card clickable" onClick={() => navigate('/admin/users')}>
            <div className="stat-top">
              <span className="stat-label">Registered Patients</span>
              <span className="stat-icon-box"><IconUsers size={16} /></span>
            </div>
            <div className="stat-value">{stats.totalPatients}</div>
            <div className="stat-sub">Total patient profiles</div>
          </div>

          <div className="stat-card clickable" onClick={() => navigate('/admin/appointments')}>
            <div className="stat-top">
              <span className="stat-label">Today's Confirmed</span>
              <span className="stat-icon-box"><IconCalendar size={16} /></span>
            </div>
            <div className="stat-value">{stats.todayAppointments}</div>
            <div className="stat-sub">Scheduled for today</div>
          </div>

          <div className="stat-card clickable" onClick={() => navigate('/admin/appointments')}>
            <div className="stat-top">
              <span className="stat-label">Total Appointments</span>
              <span className="stat-icon-box"><IconClipboard size={16} /></span>
            </div>
            <div className="stat-value">{stats.totalAppointments}</div>
            <div className="stat-sub">
              {stats.confirmedAppointments || 0} confirmed · {stats.completedAppointments || 0} completed
            </div>
          </div>
        </div>

        <div className="section-header">
          <h2 className="section-title">Quick Management</h2>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14, marginBottom: 28 }}>
          {[
            { label: 'Doctors', icon: <IconStethoscope size={18} />, desc: 'Add, update, or toggle clinician profiles', path: '/admin/doctors' },
            { label: 'Specialisations', icon: <IconTag size={18} />, desc: 'Maintain medical departments & tags', path: '/admin/specialisations' },
            { label: 'Working Hours', icon: <IconClock size={18} />, desc: 'Configure weekly shifts & slot lengths', path: '/admin/schedule' },
            { label: 'Doctor Leave', icon: <IconCalendarOff size={18} />, desc: 'Schedule leave & notify patients', path: '/admin/leave' },
          ].map((item) => (
            <div className="card card-interactive" key={item.path} onClick={() => navigate(item.path)}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <span className="stat-icon-box">{item.icon}</span>
                <IconArrowRight size={15} />
              </div>
              <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 4 }}>{item.label}</h3>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{item.desc}</p>
            </div>
          ))}
        </div>

        <div className="section-header">
          <h2 className="section-title">Recent Appointments</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate('/admin/appointments')}>
            View all
          </button>
        </div>

        {recentAppointments.length === 0 ? (
          <div className="card">
            <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>No appointments recorded yet.</p>
          </div>
        ) : (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Doctor</th>
                  <th>Date</th>
                  <th>Time</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentAppointments.map((appt) => (
                  <tr key={appt.id}>
                    <td style={{ fontWeight: 500 }}>
                      {appt.patient?.user?.firstName} {appt.patient?.user?.lastName}
                    </td>
                    <td>
                      Dr. {appt.doctor?.user?.firstName} {appt.doctor?.user?.lastName}
                    </td>
                    <td>{formatDateUTC(appt.appointmentDate)}</td>
                    <td>{formatTimeUTC(appt.startTime)}</td>
                    <td>
                      <span className={`badge badge-status-${appt.status.toLowerCase()}`}>{appt.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
