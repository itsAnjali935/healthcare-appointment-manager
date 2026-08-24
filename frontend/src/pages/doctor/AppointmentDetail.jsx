import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../api/client';
import toast from 'react-hot-toast';

export default function AppointmentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [appt, setAppt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [preVisitSummary, setPreVisitSummary] = useState(null);
  const [showNotesForm, setShowNotesForm] = useState(false);
  const [showRxForm, setShowRxForm] = useState(false);
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [medications, setMedications] = useState([{ name: '', dosage: '', frequency: '', duration: '', instructions: '' }]);
  const [rxNotes, setRxNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => { loadAppointment(); }, [id]);

  const loadAppointment = async () => {
    try {
      const { data } = await api.get(`/appointments/${id}`);
      setAppt(data);
      // Load AI pre-visit summary
      try {
        const { data: summary } = await api.get(`/appointments/${id}/ai-summary/PRE_VISIT`);
        setPreVisitSummary(summary);
      } catch {} // No summary
    } catch (err) {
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
      // Complete appointment if still confirmed
      if (appt.status === 'CONFIRMED') {
        await api.put(`/appointments/${id}/complete`);
      }
      // Submit visit notes
      await api.post(`/appointments/${id}/visit-notes`, { clinicalNotes, diagnosis });
      toast.success('Visit notes saved & AI summary generating...');
      setShowNotesForm(false);
      loadAppointment();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save notes');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrescription = async () => {
    const validMeds = medications.filter(m => m.name && m.dosage && m.frequency && m.duration);
    if (validMeds.length === 0) return toast.error('Add at least one complete medication');
    setSubmitting(true);
    try {
      await api.post(`/appointments/${id}/prescriptions`, { medications: validMeds, notes: rxNotes });
      toast.success('Prescription created!');
      setShowRxForm(false);
      loadAppointment();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create prescription');
    } finally {
      setSubmitting(false);
    }
  };

  const addMedRow = () => setMedications([...medications, { name: '', dosage: '', frequency: '', duration: '', instructions: '' }]);
  const updateMed = (i, field, val) => {
    const updated = [...medications];
    updated[i][field] = val;
    setMedications(updated);
  };
  const removeMedRow = (i) => setMedications(medications.filter((_, idx) => idx !== i));

  const formatDate = (d) => new Date(d).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const formatTime = (d) => new Date(d).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

  let parsedPreVisit = null;
  if (preVisitSummary?.response) {
    try { parsedPreVisit = JSON.parse(preVisitSummary.response); } catch { parsedPreVisit = null; }
  }

  if (loading) return <div className="loader"><div className="spinner" /></div>;
  if (!appt) return null;

  return (
    <>
      <div className="page-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1>Appointment Detail</h1>
            <p>{appt.patient?.user?.firstName} {appt.patient?.user?.lastName} — {formatDate(appt.appointmentDate)}</p>
          </div>
          <button className="btn btn-ghost" onClick={() => navigate('/doctor')}>← Back</button>
        </div>
      </div>
      <div className="page-content" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, alignItems: 'start' }}>
        {/* Left Column */}
        <div>
          {/* Patient & Appointment Info */}
          <div className="glass-card" style={{ marginBottom: 16 }}>
            <h3 style={{ marginBottom: 12 }}>Patient Information</h3>
            <div style={{ display: 'grid', gap: 8 }}>
              <div><span style={{ color: 'var(--text-muted)' }}>Name:</span> <strong>{appt.patient?.user?.firstName} {appt.patient?.user?.lastName}</strong></div>
              <div><span style={{ color: 'var(--text-muted)' }}>Date:</span> {formatDate(appt.appointmentDate)}</div>
              <div><span style={{ color: 'var(--text-muted)' }}>Time:</span> {formatTime(appt.startTime)} - {formatTime(appt.endTime)}</div>
              <div><span style={{ color: 'var(--text-muted)' }}>Status:</span> <span className={`badge badge-status-${appt.status.toLowerCase()}`}>{appt.status}</span></div>
            </div>
          </div>

          {/* Symptoms */}
          {appt.symptoms && (
            <div className="glass-card" style={{ marginBottom: 16 }}>
              <h3 style={{ marginBottom: 12 }}>💬 Patient Symptoms</h3>
              <p style={{ color: 'var(--text-secondary)', lineHeight: 1.7 }}>{appt.symptoms.description}</p>
            </div>
          )}

          {/* Visit Notes */}
          {appt.visitNote ? (
            <div className="glass-card" style={{ marginBottom: 16 }}>
              <h3 style={{ marginBottom: 12 }}>📝 Visit Notes</h3>
              <p style={{ color: 'var(--text-secondary)', lineHeight: 1.7 }}>{appt.visitNote.clinicalNotes}</p>
              {appt.visitNote.diagnosis && <p style={{ marginTop: 8 }}><strong>Diagnosis:</strong> {appt.visitNote.diagnosis}</p>}
            </div>
          ) : (
            <button className="btn btn-primary" style={{ width: '100%', marginBottom: 16 }}
              onClick={() => setShowNotesForm(true)}>
              📝 Submit Visit Notes & Complete
            </button>
          )}

          {/* Prescriptions */}
          {appt.prescriptions?.length > 0 ? (
            <div className="glass-card" style={{ marginBottom: 16 }}>
              <h3 style={{ marginBottom: 12 }}>💊 Prescriptions</h3>
              {appt.prescriptions.map((rx) => (
                <div key={rx.id}>
                  {(rx.medications || []).map((med, i) => (
                    <div key={i} style={{ padding: '8px 0', borderBottom: '1px solid var(--border-color)' }}>
                      <strong>{med.name}</strong> — {med.dosage} | {med.frequency} | {med.duration}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ) : appt.visitNote && (
            <button className="btn btn-success" style={{ width: '100%' }}
              onClick={() => setShowRxForm(true)}>
              💊 Add Prescription
            </button>
          )}
        </div>

        {/* Right Column — AI Panel */}
        <div>
          {/* AI Pre-Visit Summary */}
          <div className="ai-panel" style={{ marginBottom: 16 }}>
            <div className="ai-panel-header">
              <span>🤖</span> AI Pre-Visit Summary
              {preVisitSummary && (
                <span className={`badge ${preVisitSummary.status === 'COMPLETED' ? 'badge-success' : preVisitSummary.status === 'FAILED' ? 'badge-danger' : 'badge-warning'}`} style={{ marginLeft: 8 }}>
                  {preVisitSummary.status}
                </span>
              )}
            </div>
            {parsedPreVisit ? (
              <div>
                <div style={{ marginBottom: 12 }}>
                  <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>Urgency Level:</span>
                  <span className={`badge ${parsedPreVisit.urgencyLevel === 'High' ? 'badge-danger' : parsedPreVisit.urgencyLevel === 'Medium' ? 'badge-warning' : 'badge-success'}`} style={{ marginLeft: 8 }}>
                    {parsedPreVisit.urgencyLevel}
                  </span>
                </div>
                <div style={{ marginBottom: 12 }}>
                  <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>Chief Complaint:</span>
                  <p style={{ color: 'var(--text-primary)', marginTop: 4 }}>{parsedPreVisit.chiefComplaint}</p>
                </div>
                {parsedPreVisit.suggestedQuestions && (
                  <div>
                    <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>Suggested Questions:</span>
                    <ol style={{ marginTop: 8, paddingLeft: 20, color: 'var(--text-secondary)' }}>
                      {parsedPreVisit.suggestedQuestions.map((q, i) => <li key={i} style={{ marginBottom: 6, lineHeight: 1.5 }}>{q}</li>)}
                    </ol>
                  </div>
                )}
              </div>
            ) : preVisitSummary?.response ? (
              <div className="ai-panel-content">{preVisitSummary.response}</div>
            ) : (
              <p style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>
                {preVisitSummary?.status === 'PENDING' ? 'Generating...' : preVisitSummary?.status === 'FAILED' ? `Failed: ${preVisitSummary.errorMessage}` : 'Not available'}
              </p>
            )}
          </div>

          {/* AI Post-Visit Summary */}
          {appt.aiSummaries?.find(s => s.type === 'POST_VISIT') && (
            <div className="ai-panel">
              <div className="ai-panel-header"><span>📋</span> AI Post-Visit Summary</div>
              <div className="ai-panel-content">
                {appt.aiSummaries.find(s => s.type === 'POST_VISIT')?.response || 'Generating...'}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Visit Notes Modal */}
      {showNotesForm && (
        <div className="modal-overlay" onClick={() => setShowNotesForm(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 640 }}>
            <div className="modal-header">
              <h2>📝 Submit Visit Notes</h2>
              <button className="modal-close" onClick={() => setShowNotesForm(false)}>×</button>
            </div>
            <div className="input-group" style={{ marginBottom: 16 }}>
              <label>Clinical Notes *</label>
              <textarea className="input" rows={6} value={clinicalNotes} onChange={(e) => setClinicalNotes(e.target.value)}
                placeholder="Enter clinical observations, examination findings, treatment plan..." />
            </div>
            <div className="input-group">
              <label>Diagnosis</label>
              <input className="input" value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)}
                placeholder="e.g., Upper respiratory tract infection" />
            </div>
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => setShowNotesForm(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleCompleteAndNotes} disabled={submitting}>
                {submitting ? 'Saving...' : 'Complete & Save Notes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Prescription Modal */}
      {showRxForm && (
        <div className="modal-overlay" onClick={() => setShowRxForm(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 780 }}>
            <div className="modal-header">
              <h2>💊 Add Prescription</h2>
              <button className="modal-close" onClick={() => setShowRxForm(false)}>×</button>
            </div>
            {medications.map((med, i) => (
              <div key={i} style={{ padding: 16, background: 'var(--bg-glass)', borderRadius: 'var(--radius-md)', marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <strong style={{ fontSize: 13 }}>Medication {i + 1}</strong>
                  {medications.length > 1 && (
                    <button className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={() => removeMedRow(i)}>Remove</button>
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
            <button className="btn btn-secondary btn-sm" onClick={addMedRow} style={{ marginBottom: 16 }}>+ Add Medication</button>
            <div className="input-group">
              <label>Additional Notes</label>
              <textarea className="input" rows={3} value={rxNotes} onChange={(e) => setRxNotes(e.target.value)}
                placeholder="Any additional notes..." />
            </div>
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => setShowRxForm(false)}>Cancel</button>
              <button className="btn btn-success" onClick={handlePrescription} disabled={submitting}>
                {submitting ? 'Creating...' : 'Create Prescription'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
