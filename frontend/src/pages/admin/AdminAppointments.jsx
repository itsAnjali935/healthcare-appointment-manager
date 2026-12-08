import { useState, useEffect } from 'react';
import api from '../../api/client';
import toast from 'react-hot-toast';
import EmptyState from '../../components/ui/EmptyState';
import { IconClipboard } from '../../components/ui/Icons';
import { formatDateUTC, formatTimeUTC, getApiErrorMessage } from '../../utils/formatters';

export default function AdminAppointments() {
  const [appointments, setAppointments] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAppointments();
  }, [statusFilter]);

  const loadAppointments = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '100' });
      if (statusFilter) params.set('status', statusFilter);
      const { data } = await api.get(`/appointments?${params}`);
      setAppointments(data.appointments || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load appointments'));
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async (id) => {
    if (!confirm('Cancel this appointment? Both patient and doctor will be notified.')) return;
    try {
      await api.put(`/appointments/${id}/cancel`, { reason: 'Cancelled by administrator' });
      toast.success('Appointment cancelled');
      loadAppointments();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to cancel appointment'));
    }
  };

  const filtered = appointments.filter((a) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    const pName = `${a.patient?.user?.firstName || ''} ${a.patient?.user?.lastName || ''}`.toLowerCase();
    const dName = `${a.doctor?.user?.firstName || ''} ${a.doctor?.user?.lastName || ''}`.toLowerCase();
    return pName.includes(q) || dName.includes(q);
  });

  return (
    <>
      <div className="page-header">
        <h1>All Appointments</h1>
        <p>Monitor clinic bookings across all doctors and patients</p>
      </div>

      <div className="page-content">
        <div className="search-bar">
          <input
            className="input"
            placeholder="Search by patient or doctor name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="input"
            style={{ maxWidth: 200 }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="COMPLETED">Completed</option>
            <option value="HELD">Held</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>

        {loading ? (
          <div className="loader"><div className="spinner" /></div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<IconClipboard size={20} />}
            title="No appointments found"
            description="No bookings match the selected filters."
          />
        ) : (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Doctor</th>
                  <th>Specialisation</th>
                  <th>Date</th>
                  <th>Time</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((appt) => (
                  <tr key={appt.id}>
                    <td style={{ fontWeight: 500 }}>
                      {appt.patient?.user?.firstName} {appt.patient?.user?.lastName}
                    </td>
                    <td>
                      Dr. {appt.doctor?.user?.firstName} {appt.doctor?.user?.lastName}
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>
                      {appt.doctor?.specialisation?.name || '—'}
                    </td>
                    <td>{formatDateUTC(appt.appointmentDate)}</td>
                    <td>{formatTimeUTC(appt.startTime)}</td>
                    <td>
                      <span className={`badge badge-status-${appt.status.toLowerCase()}`}>{appt.status}</span>
                    </td>
                    <td>
                      {['CONFIRMED', 'HELD'].includes(appt.status) ? (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleCancel(appt.id)}
                        >
                          Cancel
                        </button>
                      ) : (
                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>—</span>
                      )}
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
