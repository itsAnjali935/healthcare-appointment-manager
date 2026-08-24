import { useState, useEffect } from 'react';
import api from '../../api/client';
import toast from 'react-hot-toast';

export default function Prescriptions() {
  const [tab, setTab] = useState('prescriptions');
  const [prescriptions, setPrescriptions] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewRx, setViewRx] = useState(null);

  useEffect(() => { 
    if (tab === 'prescriptions') loadPrescriptions();
    else loadReminders();
  }, [tab]);

  const loadPrescriptions = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/prescriptions');
      setPrescriptions(data.prescriptions || []);
    } catch {
      toast.error('Failed to load prescriptions');
    } finally {
      setLoading(false);
    }
  };

  const loadReminders = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/prescriptions/reminders');
      setReminders(data || []);
    } catch {
      toast.error('Failed to load reminders');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const formatTime = (d) => new Date(d).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

  return (
    <>
      <div className="page-header">
        <h1>My Prescriptions 💊</h1>
        <p>View your medications and schedules</p>
      </div>
      
      <div className="page-content">
        <div className="tabs">
          <button className={`tab ${tab === 'prescriptions' ? 'active' : ''}`} onClick={() => setTab('prescriptions')}>
            Prescriptions
          </button>
          <button className={`tab ${tab === 'reminders' ? 'active' : ''}`} onClick={() => setTab('reminders')}>
            Upcoming Reminders
          </button>
        </div>

        {loading ? (
          <div className="loader"><div className="spinner" /></div>
        ) : tab === 'prescriptions' ? (
          prescriptions.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">💊</div>
              <h3>No prescriptions yet</h3>
              <p>Prescriptions from your doctor visits will appear here.</p>
            </div>
          ) : (
            prescriptions.map((rx) => (
              <div className="glass-card animate-in" key={rx.id} style={{ marginBottom: 16, cursor: 'pointer' }}
                onClick={() => setViewRx(rx)}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <h4 style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>
                      Dr. {rx.doctor?.user?.firstName} {rx.doctor?.user?.lastName}
                    </h4>
                    <p style={{ fontSize: 13, color: 'var(--primary-400)' }}>{rx.doctor?.specialisation?.name}</p>
                    <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>📅 {formatDate(rx.createdAt)}</p>
                  </div>
                  <span className="badge badge-info">{(rx.medications || []).length} medication(s)</span>
                </div>
                <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {(rx.medications || []).map((med, i) => (
                    <span key={i} className="badge badge-neutral" style={{ fontSize: 12 }}>
                      {med.name} — {med.dosage}
                    </span>
                  ))}
                </div>
              </div>
            ))
          )
        ) : (
          reminders.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">⏰</div>
              <h3>No upcoming reminders</h3>
              <p>You have no scheduled medication reminders.</p>
            </div>
          ) : (
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Scheduled For</th>
                    <th>Medication</th>
                    <th>Prescribed By</th>
                  </tr>
                </thead>
                <tbody>
                  {reminders.map((rem) => (
                    <tr key={rem.id}>
                      <td style={{ fontWeight: 600, color: 'var(--primary-400)' }}>
                        {formatDate(rem.scheduledAt)} at {formatTime(rem.scheduledAt)}
                      </td>
                      <td style={{ fontWeight: 600 }}>{rem.medicationName}</td>
                      <td>Dr. {rem.prescription?.doctor?.user?.firstName} {rem.prescription?.doctor?.user?.lastName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>

      {viewRx && (
        <div className="modal-overlay" onClick={() => setViewRx(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 640 }}>
            <div className="modal-header">
              <h2>💊 Prescription Details</h2>
              <button className="modal-close" onClick={() => setViewRx(null)}>×</button>
            </div>
            <p style={{ color: 'var(--text-muted)', marginBottom: 16 }}>
              Prescribed by Dr. {viewRx.doctor?.user?.firstName} {viewRx.doctor?.user?.lastName} on {formatDate(viewRx.createdAt)}
            </p>
            <div className="table-container">
              <table>
                <thead>
                  <tr><th>Medication</th><th>Dosage</th><th>Frequency</th><th>Duration</th></tr>
                </thead>
                <tbody>
                  {(viewRx.medications || []).map((med, i) => (
                    <tr key={i}>
                      <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{med.name}</td>
                      <td>{med.dosage}</td>
                      <td>{med.frequency}</td>
                      <td>{med.duration}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {viewRx.notes && (
              <div style={{ marginTop: 16, padding: 12, background: 'var(--bg-glass)', borderRadius: 'var(--radius-md)' }}>
                <strong style={{ fontSize: 13 }}>Doctor's Notes:</strong>
                <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginTop: 4 }}>{viewRx.notes}</p>
              </div>
            )}
            <div className="modal-actions">
              <button className="btn btn-primary" onClick={() => setViewRx(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
