import { useState, useEffect } from 'react';
import api from '../../api/client';
import toast from 'react-hot-toast';

export default function MyAppointments() {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('upcoming');
  const [cancelModal, setCancelModal] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [viewSummary, setViewSummary] = useState(null);
  
  // Reschedule state
  const [rescheduleAppt, setRescheduleAppt] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleSlots, setRescheduleSlots] = useState([]);
  const [rescheduleSlot, setRescheduleSlot] = useState(null);
  const [rescheduleStep, setRescheduleStep] = useState(1);
  const [rescheduling, setRescheduling] = useState(false);

  useEffect(() => { loadAppointments(); }, [tab]);

  useEffect(() => {
    if (rescheduleDate && rescheduleAppt) loadRescheduleSlots();
  }, [rescheduleDate, rescheduleAppt]);

  const loadAppointments = async () => {
    setLoading(true);
    try {
      const statusMap = { upcoming: 'CONFIRMED', past: 'COMPLETED', cancelled: 'CANCELLED' };
      const { data } = await api.get(`/appointments?status=${statusMap[tab]}&limit=50`);
      setAppointments(data.appointments || []);
    } catch (err) {
      toast.error('Failed to load appointments');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!cancelModal) return;
    try {
      await api.put(`/appointments/${cancelModal}/cancel`, { reason: cancelReason });
      toast.success('Appointment cancelled');
      setCancelModal(null);
      setCancelReason('');
      loadAppointments();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Cancellation failed');
    }
  };

  const openReschedule = (appt) => {
    setRescheduleAppt(appt);
    setRescheduleStep(1);
    setRescheduleDate('');
    setRescheduleSlots([]);
    setRescheduleSlot(null);
  };

  const loadRescheduleSlots = async () => {
    try {
      const { data } = await api.get(`/doctors/${rescheduleAppt.doctorId}/availability?date=${rescheduleDate}`);
      setRescheduleSlots(data.slots || []);
      if (data.isOnLeave) toast('Doctor is on leave on this date', { icon: '⚠️' });
    } catch (err) {
      toast.error('Failed to load slots');
    }
  };

  const handleReschedule = async () => {
    if (!rescheduleSlot) return;
    setRescheduling(true);
    try {
      await api.put(`/appointments/${rescheduleAppt.id}/reschedule`, {
        newDate: rescheduleDate,
        newStartTime: rescheduleSlot.start,
        newEndTime: rescheduleSlot.end,
      });
      toast.success('Appointment rescheduled successfully!');
      setRescheduleAppt(null);
      loadAppointments();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Reschedule failed');
    } finally {
      setRescheduling(false);
    }
  };

  const loadAiSummary = async (appointmentId, type) => {
    try {
      const { data } = await api.get(`/appointments/${appointmentId}/ai-summary/${type}`);
      setViewSummary(data);
    } catch {
      toast.error('Summary not available');
    }
  };

  const formatDate = (d) => new Date(d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  const formatTime = (d) => new Date(d).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

  const getMinDate = () => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  };

  return (
    <>
      <div className="page-header">
        <h1>My Appointments 📋</h1>
        <p>View and manage your healthcare appointments</p>
      </div>
      <div className="page-content">
        <div className="tabs">
          {['upcoming', 'past', 'cancelled'].map((t) => (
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
            <p>{tab === 'upcoming' ? 'Book a new appointment to get started.' : `You have no ${tab} appointments.`}</p>
          </div>
        ) : (
          appointments.map((appt) => (
            <div className="appointment-card animate-in" key={appt.id}>
              <div className="appointment-info">
                <h4>Dr. {appt.doctor?.user?.firstName} {appt.doctor?.user?.lastName}</h4>
                <div style={{ fontSize: 13, color: 'var(--primary-400)', fontWeight: 500 }}>
                  {appt.doctor?.specialisation?.name}
                </div>
                <div className="appointment-meta">
                  <span>📅 {formatDate(appt.appointmentDate)}</span>
                  <span>🕐 {formatTime(appt.startTime)} - {formatTime(appt.endTime)}</span>
                </div>
                {appt.symptoms && (
                  <div style={{ marginTop: 8, fontSize: 13, color: 'var(--text-muted)' }}>
                    💬 Symptoms: {appt.symptoms.description?.slice(0, 80)}...
                  </div>
                )}
              </div>
              <div className="appointment-actions">
                <span className={`badge badge-status-${appt.status.toLowerCase()}`}>{appt.status}</span>
                {appt.status === 'CONFIRMED' && (
                  <>
                    <button className="btn btn-secondary btn-sm" onClick={() => openReschedule(appt)}>📅 Reschedule</button>
                    <button className="btn btn-danger btn-sm" onClick={() => setCancelModal(appt.id)}>Cancel</button>
                  </>
                )}
                {appt.status === 'COMPLETED' && appt.aiSummaries?.some(s => s.type === 'POST_VISIT') && (
                  <button className="btn btn-secondary btn-sm" onClick={() => loadAiSummary(appt.id, 'POST_VISIT')}>
                    🤖 Summary
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Cancel Modal */}
      {cancelModal && (
        <div className="modal-overlay" onClick={() => setCancelModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Cancel Appointment</h2>
              <button className="modal-close" onClick={() => setCancelModal(null)}>×</button>
            </div>
            <p style={{ color: 'var(--text-secondary)', marginBottom: 16 }}>Are you sure you want to cancel this appointment?</p>
            <div className="input-group">
              <label>Reason (optional)</label>
              <textarea className="input" rows={3} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Why are you cancelling?" />
            </div>
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => setCancelModal(null)}>Keep Appointment</button>
              <button className="btn btn-danger" onClick={handleCancel}>Confirm Cancellation</button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleAppt && (
        <div className="modal-overlay" onClick={() => setRescheduleAppt(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 500 }}>
            <div className="modal-header">
              <h2>Reschedule Appointment</h2>
              <button className="modal-close" onClick={() => setRescheduleAppt(null)}>×</button>
            </div>
            <p style={{ color: 'var(--text-secondary)', marginBottom: 16 }}>
              Rescheduling appointment with Dr. {rescheduleAppt.doctor?.user?.firstName} {rescheduleAppt.doctor?.user?.lastName}.
              <br />
              Current Date: {formatDate(rescheduleAppt.appointmentDate)} at {formatTime(rescheduleAppt.startTime)}
            </p>

            {rescheduleStep === 1 && (
              <div className="animate-in">
                <div className="input-group">
                  <label>Select New Date</label>
                  <input type="date" className="input" value={rescheduleDate} min={getMinDate()}
                    onChange={(e) => { setRescheduleDate(e.target.value); setRescheduleStep(2); setRescheduleSlot(null); }} />
                </div>
              </div>
            )}

            {rescheduleStep === 2 && (
              <div className="animate-in">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <label>Available Slots for {new Date(rescheduleDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</label>
                  <button className="btn btn-ghost btn-sm" onClick={() => { setRescheduleStep(1); setRescheduleSlot(null); }}>← Change Date</button>
                </div>
                
                {rescheduleSlots.length === 0 ? (
                  <div className="empty-state" style={{ padding: '20px' }}>
                    <p>No available slots for this date.</p>
                  </div>
                ) : (
                  <div className="slot-grid">
                    {rescheduleSlots.map((slot, i) => (
                      <button key={i}
                        className={`slot-btn ${rescheduleSlot?.startStr === slot.startStr ? 'selected' : ''}`}
                        onClick={() => setRescheduleSlot(slot)}
                      >
                        {slot.startStr}
                      </button>
                    ))}
                  </div>
                )}

                <div className="modal-actions" style={{ marginTop: 24 }}>
                  <button className="btn btn-ghost" onClick={() => setRescheduleAppt(null)}>Cancel</button>
                  <button className="btn btn-primary" onClick={handleReschedule} disabled={rescheduling || !rescheduleSlot}>
                    {rescheduling ? 'Rescheduling...' : 'Confirm Reschedule'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* AI Summary Modal */}
      {viewSummary && (
        <div className="modal-overlay" onClick={() => setViewSummary(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 640 }}>
            <div className="modal-header">
              <h2>🤖 AI Post-Visit Summary</h2>
              <button className="modal-close" onClick={() => setViewSummary(null)}>×</button>
            </div>
            <div className="ai-panel">
              <div className="ai-panel-header">
                <span>✨</span>
                Status: <span className={`badge ${viewSummary.status === 'COMPLETED' ? 'badge-success' : viewSummary.status === 'FAILED' ? 'badge-danger' : 'badge-warning'}`}>
                  {viewSummary.status}
                </span>
              </div>
              <div className="ai-panel-content">
                {viewSummary.response || 'Summary is being generated...'}
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn btn-primary" onClick={() => setViewSummary(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
