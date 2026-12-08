import { useState, useEffect } from 'react';
import api from '../../api/client';
import toast from 'react-hot-toast';
import EmptyState from '../../components/ui/EmptyState';
import { IconCalendarOff, IconAlert } from '../../components/ui/Icons';
import { formatDateUTC, getLocalDateStr, getApiErrorMessage } from '../../utils/formatters';

export default function ManageLeave() {
  const [doctors, setDoctors] = useState([]);
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [leaveDate, setLeaveDate] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadDoctors();
  }, []);

  useEffect(() => {
    if (selectedDoc) loadLeaves();
  }, [selectedDoc]);

  const loadDoctors = async () => {
    try {
      const { data } = await api.get('/admin/doctors');
      const list = Array.isArray(data) ? data : [];
      setDoctors(list);
      if (list.length > 0) setSelectedDoc(list[0].id);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load doctors'));
    } finally {
      setLoading(false);
    }
  };

  const loadLeaves = async () => {
    try {
      const { data } = await api.get(`/admin/doctors/${selectedDoc}/leave`);
      setLeaves(Array.isArray(data) ? data : []);
    } catch {
      setLeaves([]);
    }
  };

  const handleAddLeave = async () => {
    if (!selectedDoc) return toast.error('Select a doctor');
    if (!leaveDate) return toast.error('Select a leave date');
    setSubmitting(true);
    try {
      const { data } = await api.post(`/admin/doctors/${selectedDoc}/leave`, {
        leaveDate,
        reason: reason.trim() || undefined,
      });
      toast.success(`Leave added. ${data.affectedAppointments || 0} appointment(s) cancelled & notified.`);
      setLeaveDate('');
      setReason('');
      loadLeaves();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to add leave'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (leaveId) => {
    if (!confirm('Remove this leave entry?')) return;
    try {
      await api.delete(`/admin/doctors/${selectedDoc}/leave/${leaveId}`);
      toast.success('Leave removed');
      loadLeaves();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to remove leave'));
    }
  };

  if (loading) return <div className="loader"><div className="spinner" /></div>;

  return (
    <>
      <div className="page-header">
        <h1>Doctor Leave</h1>
        <p>Manage clinician leave days and automatically resolve conflicting appointments</p>
      </div>

      <div className="page-content">
        <div className="two-col-grid">
          {/* Add Leave */}
          <div className="card">
            <h2 className="section-title" style={{ marginBottom: 16 }}>Schedule Leave Day</h2>
            <div className="auth-form">
              <div className="input-group">
                <label htmlFor="leaveDoc">Doctor</label>
                <select
                  id="leaveDoc"
                  className="input"
                  value={selectedDoc || ''}
                  onChange={(e) => setSelectedDoc(e.target.value)}
                >
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      Dr. {d.user?.firstName} {d.user?.lastName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="input-group">
                <label htmlFor="leaveDateInput">Leave Date *</label>
                <input
                  id="leaveDateInput"
                  type="date"
                  className="input"
                  value={leaveDate}
                  onChange={(e) => setLeaveDate(e.target.value)}
                  min={getLocalDateStr(0)}
                />
              </div>

              <div className="input-group">
                <label htmlFor="leaveReasonInput">Reason (optional)</label>
                <input
                  id="leaveReasonInput"
                  className="input"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Conference, personal leave, etc."
                />
              </div>

              <div className="notice-box">
                <IconAlert size={16} />
                <span>
                  Scheduling leave automatically cancels any confirmed or held appointments on that date and notifies affected patients.
                </span>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                style={{ width: '100%' }}
                onClick={handleAddLeave}
                disabled={submitting || !selectedDoc}
              >
                {submitting ? 'Scheduling...' : 'Add Leave Day'}
              </button>
            </div>
          </div>

          {/* Scheduled Leaves */}
          <div>
            <h2 className="section-title" style={{ marginBottom: 16 }}>Scheduled Leaves</h2>
            {leaves.length === 0 ? (
              <EmptyState
                icon={<IconCalendarOff size={20} />}
                title="No leaves scheduled"
                description="This doctor has no upcoming leave dates."
              />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {leaves.map((l) => (
                  <div
                    className="card"
                    key={l.id}
                    style={{ padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{formatDateUTC(l.leaveDate)}</div>
                      {l.reason && (
                        <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
                          {l.reason}
                        </div>
                      )}
                    </div>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleDelete(l.id)}>
                      Remove
                    </button>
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
