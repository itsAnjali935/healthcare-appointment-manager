import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/client';
import toast from 'react-hot-toast';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';
import {
  IconCalendar,
  IconClock,
  IconFileText,
  IconArrowLeft,
  IconSparkles,
} from '../../components/ui/Icons';
import {
  formatDateUTC,
  formatTimeUTC,
  formatDateStr,
  getLocalDateStr,
  getApiErrorMessage,
} from '../../utils/formatters';

export default function MyAppointments() {
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('upcoming');
  const [cancelModal, setCancelModal] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  // Visit detail modal (notes, AI summary, prescriptions)
  const [detailAppt, setDetailAppt] = useState(null);
  const [viewSummary, setViewSummary] = useState(null);

  // Reschedule state
  const [rescheduleAppt, setRescheduleAppt] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleSlots, setRescheduleSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [rescheduleSlot, setRescheduleSlot] = useState(null);
  const [rescheduleStep, setRescheduleStep] = useState(1);
  const [rescheduling, setRescheduling] = useState(false);

  useEffect(() => {
    loadAppointments();
  }, [tab]);

  useEffect(() => {
    if (rescheduleDate && rescheduleAppt) loadRescheduleSlots();
  }, [rescheduleDate, rescheduleAppt]);

  const loadAppointments = async () => {
    setLoading(true);
    try {
      const statusMap = {
        upcoming: 'CONFIRMED',
        held: 'HELD',
        past: 'COMPLETED',
        cancelled: 'CANCELLED',
      };
      const { data } = await api.get(`/appointments?status=${statusMap[tab]}&limit=50`);
      setAppointments(data.appointments || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load appointments'));
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!cancelModal) return;
    setCancelling(true);
    try {
      await api.put(`/appointments/${cancelModal}/cancel`, { reason: cancelReason });
      toast.success('Appointment cancelled');
      setCancelModal(null);
      setCancelReason('');
      loadAppointments();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Cancellation failed'));
    } finally {
      setCancelling(false);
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
    setLoadingSlots(true);
    try {
      const { data } = await api.get(`/doctors/${rescheduleAppt.doctorId}/availability?date=${rescheduleDate}`);
      setRescheduleSlots(data.slots || []);
      if (data.isOnLeave) toast('Doctor is on leave on this date');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load slots'));
      setRescheduleSlots([]);
    } finally {
      setLoadingSlots(false);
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
      toast.success('Appointment rescheduled');
      setRescheduleAppt(null);
      loadAppointments();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Reschedule failed'));
    } finally {
      setRescheduling(false);
    }
  };

  const openVisitDetails = async (appt) => {
    setDetailAppt(appt);
    setViewSummary(null);
    if (appt.aiSummaries?.some((s) => s.type === 'POST_VISIT')) {
      try {
        const { data } = await api.get(`/appointments/${appt.id}/ai-summary/POST_VISIT`);
        setViewSummary(data);
      } catch {
        // ignore
      }
    }
  };

  const minDate = getLocalDateStr(1);

  return (
    <>
      <div className="page-header">
        <div className="page-header-row">
          <div>
            <h1>My Appointments</h1>
            <p>Track scheduled consultations, reschedule visits, and review post-visit notes</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/patient/doctors')}>
            New Appointment
          </button>
        </div>
      </div>

      <div className="page-content">
        <div className="tabs" role="tablist">
          {[
            { id: 'upcoming', label: 'Upcoming' },
            { id: 'past', label: 'Completed' },
            { id: 'held', label: 'Held' },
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

        {loading ? (
          <div className="loader"><div className="spinner" /></div>
        ) : appointments.length === 0 ? (
          <EmptyState
            icon={<IconCalendar size={20} />}
            title={`No ${tab} appointments`}
            description={
              tab === 'upcoming'
                ? 'Book an appointment from the doctor directory to get started.'
                : `You do not have any ${tab} appointments.`
            }
          />
        ) : (
          appointments.map((appt) => (
            <div className="appointment-card animate-in" key={appt.id}>
              <div className="appointment-info">
                <h4>Dr. {appt.doctor?.user?.firstName} {appt.doctor?.user?.lastName}</h4>
                <div className="appointment-spec">{appt.doctor?.specialisation?.name}</div>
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
                    Symptoms: {appt.symptoms.description.length > 100
                      ? `${appt.symptoms.description.slice(0, 100)}...`
                      : appt.symptoms.description}
                  </p>
                )}
                {appt.cancellationReason && appt.status === 'CANCELLED' && (
                  <p style={{ marginTop: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
                    Reason: {appt.cancellationReason}
                  </p>
                )}
              </div>

              <div className="appointment-actions">
                <span className={`badge badge-status-${appt.status.toLowerCase()}`}>{appt.status}</span>
                {appt.status === 'CONFIRMED' && (
                  <>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => openReschedule(appt)}>
                      Reschedule
                    </button>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => setCancelModal(appt.id)}>
                      Cancel
                    </button>
                  </>
                )}
                {appt.status === 'HELD' && (
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => setCancelModal(appt.id)}>
                    Release Hold
                  </button>
                )}
                {appt.status === 'COMPLETED' && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => openVisitDetails(appt)}>
                    <IconFileText size={14} /> Visit Summary
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Cancel Modal */}
      {cancelModal && (
        <Modal
          title="Cancel Appointment"
          onClose={() => setCancelModal(null)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setCancelModal(null)}>
                Keep Appointment
              </button>
              <button type="button" className="btn btn-primary" onClick={handleCancel} disabled={cancelling}>
                {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
              </button>
            </>
          }
        >
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 16 }}>
            Are you sure you want to cancel this appointment? This will release the slot.
          </p>
          <div className="input-group">
            <label htmlFor="cancelReason">Reason (optional)</label>
            <textarea
              id="cancelReason"
              className="input"
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Optional reason for cancellation..."
            />
          </div>
        </Modal>
      )}

      {/* Reschedule Modal */}
      {rescheduleAppt && (
        <Modal
          title="Reschedule Appointment"
          maxWidth={520}
          onClose={() => setRescheduleAppt(null)}
          footer={
            rescheduleStep === 2 ? (
              <>
                <button type="button" className="btn btn-secondary" onClick={() => setRescheduleAppt(null)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleReschedule}
                  disabled={rescheduling || !rescheduleSlot}
                >
                  {rescheduling ? 'Rescheduling...' : 'Confirm Reschedule'}
                </button>
              </>
            ) : null
          }
        >
          <div className="notice-box" style={{ marginBottom: 16 }}>
            <IconCalendar size={16} />
            <div>
              <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                Dr. {rescheduleAppt.doctor?.user?.firstName} {rescheduleAppt.doctor?.user?.lastName}
              </div>
              <div>
                Current: {formatDateUTC(rescheduleAppt.appointmentDate)} at {formatTimeUTC(rescheduleAppt.startTime)}
              </div>
            </div>
          </div>

          {rescheduleStep === 1 && (
            <div className="input-group">
              <label htmlFor="reschedDate">Select New Date</label>
              <input
                id="reschedDate"
                type="date"
                className="input"
                value={rescheduleDate}
                min={minDate}
                onChange={(e) => {
                  setRescheduleDate(e.target.value);
                  if (e.target.value) {
                    setRescheduleStep(2);
                    setRescheduleSlot(null);
                  }
                }}
              />
            </div>
          )}

          {rescheduleStep === 2 && (
            <div>
              <div className="section-header" style={{ marginBottom: 12 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>
                  Available Slots — {formatDateStr(rescheduleDate, { month: 'short', day: 'numeric', year: 'numeric' })}
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setRescheduleStep(1);
                    setRescheduleSlot(null);
                  }}
                >
                  <IconArrowLeft size={14} /> Change Date
                </button>
              </div>

              {loadingSlots ? (
                <div className="loader"><div className="spinner" /></div>
              ) : rescheduleSlots.length === 0 ? (
                <p style={{ fontSize: 14, color: 'var(--text-secondary)', padding: '16px 0' }}>
                  No available slots on this date. Try selecting another date.
                </p>
              ) : (
                <div className="slot-grid">
                  {rescheduleSlots.map((slot) => (
                    <button
                      type="button"
                      key={slot.startStr}
                      className={`slot-btn ${rescheduleSlot?.startStr === slot.startStr ? 'selected' : ''}`}
                      onClick={() => setRescheduleSlot(slot)}
                    >
                      {slot.startStr} – {slot.endStr}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </Modal>
      )}

      {/* Completed Visit Summary Modal */}
      {detailAppt && (
        <Modal
          title="Visit Summary & Notes"
          maxWidth={640}
          onClose={() => setDetailAppt(null)}
          footer={
            <button type="button" className="btn btn-primary" onClick={() => setDetailAppt(null)}>
              Close
            </button>
          }
        >
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontWeight: 600, fontSize: 15 }}>
              Dr. {detailAppt.doctor?.user?.firstName} {detailAppt.doctor?.user?.lastName}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              {detailAppt.doctor?.specialisation?.name} · {formatDateUTC(detailAppt.appointmentDate)} at {formatTimeUTC(detailAppt.startTime)}
            </div>
          </div>

          {detailAppt.visitNote && (
            <div style={{ padding: 16, background: 'var(--bg-page)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', marginBottom: 16 }}>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Clinical Notes</div>
              {detailAppt.visitNote.diagnosis && (
                <p style={{ fontSize: 13, marginBottom: 6 }}>
                  <strong>Diagnosis:</strong> {detailAppt.visitNote.diagnosis}
                </p>
              )}
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                {detailAppt.visitNote.clinicalNotes}
              </p>
            </div>
          )}

          {viewSummary && (
            <div className="ai-panel" style={{ marginBottom: 16 }}>
              <div className="ai-panel-header">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <IconSparkles size={16} /> AI Post-Visit Summary
                </span>
                <span className={`badge ${viewSummary.status === 'COMPLETED' ? 'badge-solid' : 'badge-neutral'}`}>
                  {viewSummary.status}
                </span>
              </div>
              <div className="ai-panel-content">
                {viewSummary.response || 'Summary is being generated...'}
              </div>
            </div>
          )}

          {detailAppt.prescriptions?.length > 0 && (
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Prescriptions</div>
              {detailAppt.prescriptions.map((rx) => (
                <div key={rx.id} className="table-container" style={{ marginBottom: 10 }}>
                  <table>
                    <thead>
                      <tr>
                        <th>Medication</th>
                        <th>Dosage</th>
                        <th>Frequency</th>
                        <th>Duration</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(rx.medications || []).map((med, i) => (
                        <tr key={i}>
                          <td style={{ fontWeight: 600 }}>{med.name}</td>
                          <td>{med.dosage}</td>
                          <td>{med.frequency}</td>
                          <td>{med.duration}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}

          {!detailAppt.visitNote && !viewSummary && (!detailAppt.prescriptions || detailAppt.prescriptions.length === 0) && (
            <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
              No visit notes or summary have been published for this appointment yet.
            </p>
          )}
        </Modal>
      )}
    </>
  );
}
