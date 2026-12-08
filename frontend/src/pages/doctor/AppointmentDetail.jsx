import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../api/client';
import toast from 'react-hot-toast';
import Modal from '../../components/ui/Modal';
import {
  IconArrowLeft,
  IconSparkles,
  IconFileText,
  IconPill,
  IconCalendar,
  IconClock,
} from '../../components/ui/Icons';
import {
  formatDateUTC,
  formatTimeUTC,
  parseAiPreVisit,
  getApiErrorMessage,
} from '../../utils/formatters';

export default function AppointmentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [appt, setAppt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [preVisitSummary, setPreVisitSummary] = useState(null);
  const [showNotesForm, setShowNotesForm] = useState(false);
  const [showRxForm, setShowRxForm] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [medications, setMedications] = useState([
    { name: '', dosage: '', frequency: '', duration: '', instructions: '' },
  ]);
  const [rxNotes, setRxNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadAppointment();
  }, [id]);

  const loadAppointment = async () => {
    try {
      const { data } = await api.get(`/appointments/${id}`);
      setAppt(data);
      if (data.visitNote) {
        setClinicalNotes(data.visitNote.clinicalNotes || '');
        setDiagnosis(data.visitNote.diagnosis || '');
      }
      try {
        const { data: summary } = await api.get(`/appointments/${id}/ai-summary/PRE_VISIT`);
        setPreVisitSummary(summary);
      } catch {
        setPreVisitSummary(null);
      }
    } catch {
      toast.error('Appointment not found');
      navigate('/doctor');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteAndNotes = async () => {
    if (!clinicalNotes.trim()) return toast.error('Please enter clinical notes');
    setSubmitting(true);
    try {
      if (appt.status === 'CONFIRMED') {
        await api.put(`/appointments/${id}/complete`);
      }
      await api.post(`/appointments/${id}/visit-notes`, {
        clinicalNotes: clinicalNotes.trim(),
        diagnosis: diagnosis.trim(),
      });
      toast.success('Visit notes saved');
      setShowNotesForm(false);
      loadAppointment();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save notes'));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrescription = async () => {
    const validMeds = medications.filter(
      (m) => m.name.trim() && m.dosage.trim() && m.frequency.trim() && m.duration.trim()
    );
    if (validMeds.length === 0) {
      return toast.error('Add at least one medication with name, dosage, frequency, and duration');
    }
    setSubmitting(true);
    try {
      await api.post(`/appointments/${id}/prescriptions`, {
        medications: validMeds,
        notes: rxNotes.trim() || undefined,
      });
      toast.success('Prescription created');
      setShowRxForm(false);
      setMedications([{ name: '', dosage: '', frequency: '', duration: '', instructions: '' }]);
      setRxNotes('');
      loadAppointment();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to create prescription'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async () => {
    setSubmitting(true);
    try {
      await api.put(`/appointments/${id}/cancel`, { reason: cancelReason.trim() || undefined });
      toast.success('Appointment cancelled');
      setShowCancelModal(false);
      loadAppointment();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to cancel appointment'));
    } finally {
      setSubmitting(false);
    }
  };

  const addMedRow = () =>
    setMedications([...medications, { name: '', dosage: '', frequency: '', duration: '', instructions: '' }]);

  const updateMed = (i, field, val) => {
    const updated = [...medications];
    updated[i] = { ...updated[i], [field]: val };
    setMedications(updated);
  };

  const removeMedRow = (i) => setMedications(medications.filter((_, idx) => idx !== i));

  if (loading) return <div className="loader"><div className="spinner" /></div>;
  if (!appt) return null;

  const parsedPreVisit = parseAiPreVisit(preVisitSummary?.response);
  const postVisit = appt.aiSummaries?.find((s) => s.type === 'POST_VISIT');
  const canEditClinical = ['CONFIRMED', 'COMPLETED'].includes(appt.status);

  return (
    <>
      <div className="page-header">
        <div className="page-header-row">
          <div>
            <h1>Consultation Detail</h1>
            <p>
              {appt.patient?.user?.firstName} {appt.patient?.user?.lastName} · {formatDateUTC(appt.appointmentDate)}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {appt.status === 'CONFIRMED' && (
              <button type="button" className="btn btn-danger btn-sm" onClick={() => setShowCancelModal(true)}>
                Cancel Appointment
              </button>
            )}
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate('/doctor')}>
              <IconArrowLeft size={14} /> Back to Dashboard
            </button>
          </div>
        </div>
      </div>

      <div className="page-content">
        <div className="two-col-grid">
          {/* Left Column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="card">
              <div className="section-header" style={{ marginBottom: 14 }}>
                <h2 className="section-title">Patient & Visit Info</h2>
                <span className={`badge badge-status-${appt.status.toLowerCase()}`}>{appt.status}</span>
              </div>
              <div style={{ display: 'grid', gap: 10, fontSize: 14 }}>
                <div>
                  <span style={{ color: 'var(--text-secondary)' }}>Patient: </span>
                  <strong>{appt.patient?.user?.firstName} {appt.patient?.user?.lastName}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)' }}>Email: </span>
                  {appt.patient?.user?.email}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <IconCalendar size={14} />
                  <span>{formatDateUTC(appt.appointmentDate)}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <IconClock size={14} />
                  <span>{formatTimeUTC(appt.startTime)} – {formatTimeUTC(appt.endTime)}</span>
                </div>
              </div>
            </div>

            {appt.symptoms && (
              <div className="card">
                <h2 className="section-title" style={{ marginBottom: 10 }}>Reported Symptoms</h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.65 }}>
                  {appt.symptoms.description}
                </p>
              </div>
            )}

            {appt.visitNote ? (
              <div className="card">
                <div className="section-header" style={{ marginBottom: 10 }}>
                  <h2 className="section-title">Visit Notes</h2>
                  {canEditClinical && (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowNotesForm(true)}>
                      Edit Notes
                    </button>
                  )}
                </div>
                {appt.visitNote.diagnosis && (
                  <p style={{ fontSize: 14, marginBottom: 8 }}>
                    <strong>Diagnosis:</strong> {appt.visitNote.diagnosis}
                  </p>
                )}
                <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.65, whiteSpace: 'pre-wrap' }}>
                  {appt.visitNote.clinicalNotes}
                </p>
              </div>
            ) : canEditClinical ? (
              <button type="button" className="btn btn-primary" style={{ width: '100%' }} onClick={() => setShowNotesForm(true)}>
                <IconFileText size={16} /> Submit Visit Notes & Complete
              </button>
            ) : null}

            {appt.prescriptions?.length > 0 && (
              <div className="card">
                <div className="section-header" style={{ marginBottom: 10 }}>
                  <h2 className="section-title">Prescriptions</h2>
                  {canEditClinical && (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowRxForm(true)}>
                      + Add Another
                    </button>
                  )}
                </div>
                {appt.prescriptions.map((rx) => (
                  <div key={rx.id} style={{ marginBottom: 12 }}>
                    {(rx.medications || []).map((med, i) => (
                      <div key={i} style={{ padding: '10px 0', borderBottom: '1px solid var(--border-color)', fontSize: 14 }}>
                        <strong>{med.name}</strong> — {med.dosage} · {med.frequency} · {med.duration}
                        {med.instructions && (
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{med.instructions}</div>
                        )}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}

            {canEditClinical && (!appt.prescriptions || appt.prescriptions.length === 0) && (
              <button type="button" className="btn btn-secondary" style={{ width: '100%' }} onClick={() => setShowRxForm(true)}>
                <IconPill size={16} /> Issue Prescription
              </button>
            )}
          </div>

          {/* Right Column — AI Summaries */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="ai-panel">
              <div className="ai-panel-header">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <IconSparkles size={16} /> AI Pre-Visit Summary
                </span>
                {preVisitSummary && (
                  <span className={`badge ${preVisitSummary.status === 'COMPLETED' ? 'badge-solid' : 'badge-neutral'}`}>
                    {preVisitSummary.status}
                  </span>
                )}
              </div>

              {parsedPreVisit ? (
                <div style={{ display: 'grid', gap: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>Urgency Level:</span>
                    <span className={`badge ${parsedPreVisit.urgencyLevel === 'High' ? 'badge-solid' : 'badge-info'}`}>
                      {parsedPreVisit.urgencyLevel}
                    </span>
                  </div>

                  <div>
                    <div style={{ color: 'var(--text-secondary)', fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Chief Complaint
                    </div>
                    <p style={{ color: 'var(--text-primary)', fontSize: 14, marginTop: 4 }}>
                      {parsedPreVisit.chiefComplaint}
                    </p>
                  </div>

                  {Array.isArray(parsedPreVisit.suggestedQuestions) && (
                    <div>
                      <div style={{ color: 'var(--text-secondary)', fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 6 }}>
                        Suggested Questions
                      </div>
                      <ol style={{ paddingLeft: 18, color: 'var(--text-primary)', fontSize: 14 }}>
                        {parsedPreVisit.suggestedQuestions.map((q, i) => (
                          <li key={i} style={{ marginBottom: 6, lineHeight: 1.5 }}>{q}</li>
                        ))}
                      </ol>
                    </div>
                  )}
                </div>
              ) : preVisitSummary?.response ? (
                <div className="ai-panel-content">{preVisitSummary.response}</div>
              ) : (
                <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
                  {preVisitSummary?.status === 'PENDING'
                    ? 'Generating pre-visit brief...'
                    : preVisitSummary?.status === 'FAILED'
                      ? `Generation failed: ${preVisitSummary.errorMessage}`
                      : 'No pre-visit summary available for this appointment.'}
                </p>
              )}
            </div>

            {postVisit && (
              <div className="ai-panel">
                <div className="ai-panel-header">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <IconFileText size={16} /> AI Patient Summary
                  </span>
                  <span className={`badge ${postVisit.status === 'COMPLETED' ? 'badge-solid' : 'badge-neutral'}`}>
                    {postVisit.status}
                  </span>
                </div>
                <div className="ai-panel-content">
                  {postVisit.response || 'Generating patient-friendly summary...'}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Visit Notes Modal */}
      {showNotesForm && (
        <Modal
          title={appt.visitNote ? 'Edit Visit Notes' : 'Submit Visit Notes'}
          maxWidth={640}
          onClose={() => setShowNotesForm(false)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setShowNotesForm(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={handleCompleteAndNotes} disabled={submitting}>
                {submitting ? 'Saving...' : appt.status === 'CONFIRMED' ? 'Complete & Save Notes' : 'Save Notes'}
              </button>
            </>
          }
        >
          <div className="auth-form">
            <div className="input-group">
              <label htmlFor="clinicalNotes">Clinical Notes *</label>
              <textarea
                id="clinicalNotes"
                className="input"
                rows={6}
                value={clinicalNotes}
                onChange={(e) => setClinicalNotes(e.target.value)}
                placeholder="Enter clinical observations, examination findings, and treatment plan..."
              />
            </div>
            <div className="input-group">
              <label htmlFor="diagnosisInput">Diagnosis</label>
              <input
                id="diagnosisInput"
                className="input"
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                placeholder="e.g., Acute upper respiratory infection"
              />
            </div>
          </div>
        </Modal>
      )}

      {/* Prescription Modal */}
      {showRxForm && (
        <Modal
          title="Issue Prescription"
          maxWidth={760}
          onClose={() => setShowRxForm(false)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setShowRxForm(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={handlePrescription} disabled={submitting}>
                {submitting ? 'Creating...' : 'Create Prescription'}
              </button>
            </>
          }
        >
          {medications.map((med, i) => (
            <div
              key={i}
              style={{
                padding: 16,
                background: 'var(--bg-page)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
                marginBottom: 12,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <strong style={{ fontSize: 13 }}>Medication {i + 1}</strong>
                {medications.length > 1 && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => removeMedRow(i)}>
                    Remove
                  </button>
                )}
              </div>
              <div className="form-grid">
                <div className="input-group">
                  <label>Name *</label>
                  <input className="input" value={med.name} onChange={(e) => updateMed(i, 'name', e.target.value)} placeholder="Amoxicillin" />
                </div>
                <div className="input-group">
                  <label>Dosage *</label>
                  <input className="input" value={med.dosage} onChange={(e) => updateMed(i, 'dosage', e.target.value)} placeholder="500mg" />
                </div>
                <div className="input-group">
                  <label>Frequency *</label>
                  <input className="input" value={med.frequency} onChange={(e) => updateMed(i, 'frequency', e.target.value)} placeholder="Twice daily" />
                </div>
                <div className="input-group">
                  <label>Duration *</label>
                  <input className="input" value={med.duration} onChange={(e) => updateMed(i, 'duration', e.target.value)} placeholder="7 days" />
                </div>
                <div className="input-group full-width">
                  <label>Instructions</label>
                  <input className="input" value={med.instructions} onChange={(e) => updateMed(i, 'instructions', e.target.value)} placeholder="Take after meals" />
                </div>
              </div>
            </div>
          ))}
          <button type="button" className="btn btn-secondary btn-sm" onClick={addMedRow} style={{ marginBottom: 16 }}>
            + Add Medication
          </button>
          <div className="input-group">
            <label htmlFor="rxNotesInput">Additional Notes</label>
            <textarea
              id="rxNotesInput"
              className="input"
              rows={3}
              value={rxNotes}
              onChange={(e) => setRxNotes(e.target.value)}
              placeholder="Optional pharmacy or patient guidance..."
            />
          </div>
        </Modal>
      )}

      {/* Cancel Appointment Modal */}
      {showCancelModal && (
        <Modal
          title="Cancel Appointment"
          onClose={() => setShowCancelModal(false)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setShowCancelModal(false)}>
                Keep Appointment
              </button>
              <button type="button" className="btn btn-primary" onClick={handleCancel} disabled={submitting}>
                {submitting ? 'Cancelling...' : 'Confirm Cancellation'}
              </button>
            </>
          }
        >
          <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 14 }}>
            The patient will be notified automatically if you cancel this appointment.
          </p>
          <div className="input-group">
            <label htmlFor="docCancelReason">Reason (optional)</label>
            <textarea
              id="docCancelReason"
              className="input"
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Reason for cancellation..."
            />
          </div>
        </Modal>
      )}
    </>
  );
}
