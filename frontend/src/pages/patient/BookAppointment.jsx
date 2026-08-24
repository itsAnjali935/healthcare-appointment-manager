import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../api/client';
import toast from 'react-hot-toast';

export default function BookAppointment() {
  const { doctorId } = useParams();
  const navigate = useNavigate();
  const [doctor, setDoctor] = useState(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [slots, setSlots] = useState([]);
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
  }, [doctorId]);

  useEffect(() => {
    if (selectedDate) loadSlots();
  }, [selectedDate]);

  useEffect(() => {
    if (heldAppointment && step === 3) {
      timerRef.current = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            toast.error('Hold expired. Please try again.');
            setStep(2);
            setHeldAppointment(null);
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
    try {
      const { data } = await api.get(`/doctors/${doctorId}/availability?date=${selectedDate}`);
      setSlots(data.slots || []);
      if (data.isOnLeave) toast('Doctor is on leave on this date', { icon: '⚠️' });
    } catch (err) {
      toast.error('Failed to load slots');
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
      toast.success('Slot held! You have 5 minutes to confirm.');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to hold slot');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirm = async () => {
    if (!symptoms.trim()) return toast.error('Please describe your symptoms');
    setSubmitting(true);
    try {
      await api.post(`/appointments/${heldAppointment.id}/confirm`, { symptoms });
      clearInterval(timerRef.current);
      setStep(4);
      toast.success('Appointment confirmed! 🎉');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Confirmation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const formatCountdown = () => `${Math.floor(countdown / 60)}:${String(countdown % 60).padStart(2, '0')}`;

  const getMinDate = () => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  };

  if (loading) return <div className="loader"><div className="spinner" /></div>;

  return (
    <>
      <div className="page-header">
        <h1>Book Appointment 📅</h1>
        <p>
          {doctor && <>Dr. {doctor.user?.firstName} {doctor.user?.lastName} — <span style={{ color: 'var(--primary-400)' }}>{doctor.specialisation?.name}</span></>}
        </p>
      </div>
      <div className="page-content">
        {/* Step indicator */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
          {['Select Date', 'Choose Slot', 'Add Symptoms', 'Confirmed'].map((label, i) => (
            <div key={i} style={{
              flex: 1, textAlign: 'center', padding: '10px 0', borderRadius: 'var(--radius-md)',
              background: step > i ? 'rgba(6,182,212,0.15)' : step === i + 1 ? 'rgba(6,182,212,0.1)' : 'var(--bg-glass)',
              color: step > i ? 'var(--primary-400)' : step === i + 1 ? 'var(--text-primary)' : 'var(--text-muted)',
              fontSize: 13, fontWeight: step === i + 1 ? 600 : 400,
              border: step === i + 1 ? '1px solid var(--primary-500)' : '1px solid transparent',
            }}>
              {i + 1}. {label}
            </div>
          ))}
        </div>

        {step === 1 && (
          <div className="glass-card animate-in" style={{ maxWidth: 500 }}>
            <h3 style={{ marginBottom: 16 }}>Select a Date</h3>
            <div className="input-group">
              <label>Appointment Date</label>
              <input type="date" className="input" value={selectedDate} min={getMinDate()}
                onChange={(e) => { setSelectedDate(e.target.value); setStep(2); }} />
            </div>
            {doctor?.workingHours?.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 8 }}>Working Days:</p>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {doctor.workingHours.map((wh) => (
                    <span key={wh.id} className="badge badge-info">{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][wh.dayOfWeek]} {wh.startTime}-{wh.endTime}</span>
                  ))}
                </div>
              </div>
            )}
            {doctor?.leaves?.length > 0 && (
              <div style={{ marginTop: 12 }}>
                <p style={{ fontSize: 13, color: 'var(--warning)', marginBottom: 4 }}>⚠️ Upcoming leave:</p>
                {doctor.leaves.slice(0, 3).map((l) => (
                  <span key={l.id} className="badge badge-warning" style={{ marginRight: 6 }}>{new Date(l.leaveDate).toLocaleDateString()}</span>
                ))}
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="glass-card animate-in">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3>Available Slots — {new Date(selectedDate).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</h3>
              <button className="btn btn-ghost btn-sm" onClick={() => { setStep(1); setSelectedSlot(null); }}>← Change Date</button>
            </div>
            {slots.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">📭</div>
                <h3>No available slots</h3>
                <p>Try another date or a different doctor.</p>
              </div>
            ) : (
              <>
                <div className="slot-grid">
                  {slots.map((slot, i) => (
                    <button key={i}
                      className={`slot-btn ${selectedSlot?.startStr === slot.startStr ? 'selected' : ''}`}
                      onClick={() => setSelectedSlot(slot)}
                    >
                      {slot.startStr} - {slot.endStr}
                    </button>
                  ))}
                </div>
                {selectedSlot && (
                  <div style={{ marginTop: 20, textAlign: 'center' }}>
                    <button className="btn btn-primary btn-lg" onClick={handleHoldSlot} disabled={submitting}>
                      {submitting ? 'Holding...' : `Hold Slot: ${selectedSlot.startStr} - ${selectedSlot.endStr}`}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {step === 3 && heldAppointment && (
          <div className="glass-card animate-in" style={{ maxWidth: 600 }}>
            <div className="countdown" style={{ marginBottom: 20 }}>
              ⏱️ Hold expires in: {formatCountdown()}
            </div>
            <h3 style={{ marginBottom: 16 }}>Describe Your Symptoms</h3>
            <div className="input-group">
              <label>What symptoms are you experiencing?</label>
              <textarea className="input" rows={5} placeholder="Describe your symptoms, concerns, or reasons for visit..."
                value={symptoms} onChange={(e) => setSymptoms(e.target.value)} />
            </div>
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => { setStep(2); clearInterval(timerRef.current); }}>← Back</button>
              <button className="btn btn-primary btn-lg" onClick={handleConfirm} disabled={submitting || !symptoms.trim()}>
                {submitting ? 'Confirming...' : '✓ Confirm Appointment'}
              </button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="glass-card animate-in" style={{ textAlign: 'center', maxWidth: 500 }}>
            <div style={{ fontSize: 64, marginBottom: 16 }}>✅</div>
            <h2 style={{ marginBottom: 8 }}>Appointment Confirmed!</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: 24 }}>
              Your appointment has been booked successfully. You'll receive a confirmation email shortly.
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
              <button className="btn btn-primary" onClick={() => navigate('/patient/appointments')}>View Appointments</button>
              <button className="btn btn-secondary" onClick={() => navigate('/patient')}>Back to Dashboard</button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
