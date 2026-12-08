import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../api/client';
import toast from 'react-hot-toast';
import EmptyState from '../../components/ui/EmptyState';
import {
  IconCalendar,
  IconClock,
  IconCheck,
  IconArrowLeft,
  IconAlert,
} from '../../components/ui/Icons';
import {
  DAY_SHORT,
  formatDateStr,
  formatDateUTC,
  getLocalDateStr,
  getApiErrorMessage,
} from '../../utils/formatters';

export default function BookAppointment() {
  const { doctorId } = useParams();
  const navigate = useNavigate();
  const [doctor, setDoctor] = useState(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [slots, setSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotNotice, setSlotNotice] = useState('');
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [heldAppointment, setHeldAppointment] = useState(null);
  const [symptoms, setSymptoms] = useState('');
  const [step, setStep] = useState(1); // 1=date, 2=slot, 3=symptoms, 4=success
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [countdown, setCountdown] = useState(300);
  const timerRef = useRef(null);

  useEffect(() => {
    loadDoctor();
    return () => clearInterval(timerRef.current);
  }, [doctorId]);

  useEffect(() => {
    if (selectedDate) loadSlots();
  }, [selectedDate]);

  useEffect(() => {
    if (heldAppointment && step === 3) {
      clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            toast.error('Slot hold expired. Please select a slot again.');
            setStep(2);
            setHeldAppointment(null);
            setSelectedSlot(null);
            loadSlots();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timerRef.current);
    }
  }, [heldAppointment, step]);

  const loadDoctor = async () => {
    try {
      const { data } = await api.get(`/doctors/${doctorId}`);
      setDoctor(data);
    } catch {
      toast.error('Doctor not found');
      navigate('/patient/doctors');
    } finally {
      setLoading(false);
    }
  };

  const loadSlots = async () => {
    setLoadingSlots(true);
    setSlotNotice('');
    setSelectedSlot(null);
    try {
      const { data } = await api.get(`/doctors/${doctorId}/availability?date=${selectedDate}`);
      setSlots(data.slots || []);
      if (data.isOnLeave) {
        setSlotNotice(`Doctor is on leave on this date${data.leaveReason ? ` (${data.leaveReason})` : ''}.`);
      } else if (data.message) {
        setSlotNotice(data.message);
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load slots'));
      setSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  };

  const handleHoldSlot = async () => {
    if (!selectedSlot) return;
    setSubmitting(true);
    try {
      const { data } = await api.post('/appointments/hold', {
        doctorId,
        appointmentDate: selectedDate,
        startTime: selectedSlot.start,
        endTime: selectedSlot.end,
      });
      setHeldAppointment(data.appointment);
      setCountdown(300);
      setStep(3);
      toast.success('Slot reserved for 5 minutes');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to hold slot'));
      loadSlots();
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelHoldAndBack = async () => {
    clearInterval(timerRef.current);
    if (heldAppointment?.id) {
      try {
        await api.put(`/appointments/${heldAppointment.id}/cancel`, { reason: 'Patient changed slot selection' });
      } catch {
        // ignore if already expired
      }
    }
    setHeldAppointment(null);
    setStep(2);
    loadSlots();
  };

  const handleConfirm = async () => {
    if (!symptoms.trim()) return toast.error('Please describe your symptoms');
    setSubmitting(true);
    try {
      await api.post(`/appointments/${heldAppointment.id}/confirm`, { symptoms: symptoms.trim() });
      clearInterval(timerRef.current);
      setStep(4);
      toast.success('Appointment confirmed');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Confirmation failed'));
    } finally {
      setSubmitting(false);
    }
  };

  const formatCountdown = () => `${Math.floor(countdown / 60)}:${String(countdown % 60).padStart(2, '0')}`;
  const minDate = getLocalDateStr(1);

  if (loading) return <div className="loader"><div className="spinner" /></div>;

  return (
    <>
      <div className="page-header">
        <div className="page-header-row">
          <div>
            <h1>Book Appointment</h1>
            <p>
              {doctor && (
                <>
                  Dr. {doctor.user?.firstName} {doctor.user?.lastName} — {doctor.specialisation?.name}
                </>
              )}
            </p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate('/patient/doctors')}>
            <IconArrowLeft size={14} /> Directory
          </button>
        </div>
      </div>

      <div className="page-content">
        <div className="stepper" aria-label="Booking progress">
          {['Select Date', 'Choose Slot', 'Symptoms', 'Confirmed'].map((label, i) => {
            const stateClass = step > i + 1 ? 'done' : step === i + 1 ? 'active' : '';
            return (
              <div key={label} className={`step-item ${stateClass}`}>
                <span className="step-num">{step > i + 1 ? '✓' : i + 1}</span>
                <span>{label}</span>
              </div>
            );
          })}
        </div>

        {step === 1 && (
          <div className="card animate-in" style={{ maxWidth: 540 }}>
            <h2 className="section-title" style={{ marginBottom: 16 }}>Choose Appointment Date</h2>
            <div className="input-group">
              <label htmlFor="apptDate">Appointment Date</label>
              <input
                id="apptDate"
                type="date"
                className="input"
                value={selectedDate}
                min={minDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedDate(val);
                  if (val) setStep(2);
                }}
              />
              <span className="field-hint">Appointments can be scheduled starting tomorrow.</span>
            </div>

            {doctor?.workingHours?.length > 0 && (
              <div style={{ marginTop: 20 }}>
                <p style={{ fontSize: 13, fontWeight: 500, marginBottom: 8 }}>Weekly Working Hours</p>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {doctor.workingHours.map((wh) => (
                    <span key={wh.id} className="badge badge-neutral">
                      {DAY_SHORT[wh.dayOfWeek]} {wh.startTime}–{wh.endTime}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {doctor?.leaves?.length > 0 && (
              <div className="notice-box" style={{ marginTop: 16 }}>
                <IconAlert size={16} />
                <div>
                  <strong style={{ color: 'var(--text-primary)' }}>Scheduled Leave Dates:</strong>{' '}
                  {doctor.leaves.slice(0, 4).map((l) => formatDateUTC(l.leaveDate, { month: 'short', day: 'numeric' })).join(', ')}
                </div>
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="card animate-in">
            <div className="section-header">
              <div>
                <h2 className="section-title">Available Time Slots</h2>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
                  {formatDateStr(selectedDate)}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setStep(1);
                  setSelectedSlot(null);
                }}
              >
                <IconArrowLeft size={14} /> Change Date
              </button>
            </div>

            {loadingSlots ? (
              <div className="loader"><div className="spinner" /></div>
            ) : slots.length === 0 ? (
              <EmptyState
                icon={<IconCalendar size={20} />}
                title="No slots available"
                description={slotNotice || 'Please select another date or choose another clinician.'}
                action={
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStep(1)}>
                    Choose Another Date
                  </button>
                }
              />
            ) : (
              <>
                <div className="slot-grid">
                  {slots.map((slot) => (
                    <button
                      type="button"
                      key={slot.startStr}
                      className={`slot-btn ${selectedSlot?.startStr === slot.startStr ? 'selected' : ''}`}
                      onClick={() => setSelectedSlot(slot)}
                    >
                      {slot.startStr} – {slot.endStr}
                    </button>
                  ))}
                </div>
                {selectedSlot && (
                  <div style={{ marginTop: 24, paddingTop: 16, borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                    <div style={{ fontSize: 14 }}>
                      Selected: <strong>{selectedSlot.startStr} – {selectedSlot.endStr}</strong> on {formatDateStr(selectedDate, { month: 'short', day: 'numeric', year: 'numeric' })}
                    </div>
                    <button type="button" className="btn btn-primary" onClick={handleHoldSlot} disabled={submitting}>
                      {submitting ? 'Reserving...' : 'Continue to Symptoms'}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {step === 3 && heldAppointment && (
          <div className="card animate-in" style={{ maxWidth: 620 }}>
            <div className="countdown" style={{ marginBottom: 20 }}>
              <IconClock size={16} />
              <span>Slot reserved — complete within {formatCountdown()}</span>
            </div>

            <h2 className="section-title" style={{ marginBottom: 6 }}>Pre-Visit Symptoms</h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 16 }}>
              Your description helps Dr. {doctor?.user?.lastName} prepare before the consultation.
            </p>

            <div className="input-group">
              <label htmlFor="symptomsInput">Describe your symptoms or reason for visit *</label>
              <textarea
                id="symptomsInput"
                className="input"
                rows={5}
                placeholder="Include onset, duration, severity, and any relevant concerns..."
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
              />
            </div>

            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={handleCancelHoldAndBack} disabled={submitting}>
                <IconArrowLeft size={14} /> Release & Change Slot
              </button>
              <button type="button" className="btn btn-primary" onClick={handleConfirm} disabled={submitting || !symptoms.trim()}>
                {submitting ? 'Confirming...' : 'Confirm Appointment'}
              </button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="card animate-in" style={{ textAlign: 'center', maxWidth: 520, margin: '0 auto' }}>
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: '50%',
                background: 'var(--color-black)',
                color: 'var(--color-white)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px',
              }}
            >
              <IconCheck size={24} />
            </div>
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>Appointment Confirmed</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 24 }}>
              Your visit with Dr. {doctor?.user?.firstName} {doctor?.user?.lastName} on {formatDateStr(selectedDate, { month: 'short', day: 'numeric', year: 'numeric' })} at {selectedSlot?.startStr} is scheduled.
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" onClick={() => navigate('/patient/appointments')}>
                View Appointments
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => navigate('/patient')}>
                Back to Dashboard
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
