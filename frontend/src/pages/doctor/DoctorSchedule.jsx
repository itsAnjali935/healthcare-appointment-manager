import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/client';
import EmptyState from '../../components/ui/EmptyState';
import { IconClock, IconCalendarOff } from '../../components/ui/Icons';
import { DAY_NAMES, formatDateUTC } from '../../utils/formatters';

export default function DoctorSchedule() {
  const { user } = useAuth();
  const doctorId = user?.doctor?.id || user?.doctorId;
  const [hours, setHours] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!doctorId) {
      setLoading(false);
      return;
    }
    Promise.all([
      api.get(`/doctors/${doctorId}/schedule`),
      api.get(`/doctors/${doctorId}/leaves`),
    ])
      .then(([schedRes, leaveRes]) => {
        setHours(Array.isArray(schedRes.data) ? schedRes.data : []);
        setLeaves(Array.isArray(leaveRes.data) ? leaveRes.data : []);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [doctorId]);

  if (loading) return <div className="loader"><div className="spinner" /></div>;

  return (
    <>
      <div className="page-header">
        <h1>My Weekly Schedule</h1>
        <p>Your configured clinic hours and upcoming approved leave dates</p>
      </div>

      <div className="page-content">
        <div className="section-header">
          <h2 className="section-title">Weekly Working Hours</h2>
          <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Managed by clinic administrator</span>
        </div>

        <div className="week-grid">
          {DAY_NAMES.map((day, idx) => {
            const wh = hours.find((h) => h.dayOfWeek === idx);
            return (
              <div key={day} className={`week-day-card ${wh ? 'active-day' : ''}`}>
                <div style={{ fontSize: 12, fontWeight: 600, color: wh ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
                  {day}
                </div>
                {wh ? (
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 600, marginTop: 8 }}>
                      {wh.startTime} – {wh.endTime}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                      {wh.slotDurationMinutes} min slots
                    </div>
                  </div>
                ) : (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8 }}>Off duty</div>
                )}
              </div>
            );
          })}
        </div>

        <div className="section-header" style={{ marginTop: 28 }}>
          <h2 className="section-title">Upcoming Leave Days</h2>
        </div>

        {leaves.length === 0 ? (
          <EmptyState
            icon={<IconCalendarOff size={20} />}
            title="No upcoming leave scheduled"
            description="Your scheduled clinic days are currently open for patient bookings."
          />
        ) : (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Reason</th>
                </tr>
              </thead>
              <tbody>
                {leaves.map((l) => (
                  <tr key={l.id}>
                    <td style={{ fontWeight: 600 }}>{formatDateUTC(l.leaveDate)}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{l.reason || 'Personal leave'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {hours.length === 0 && (
          <div className="notice-box" style={{ marginTop: 16 }}>
            <IconClock size={16} />
            <span>No working hours configured yet. Please contact an administrator to assign your schedule.</span>
          </div>
        )}
      </div>
    </>
  );
}
