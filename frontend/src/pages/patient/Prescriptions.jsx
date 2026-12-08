import { useState, useEffect } from 'react';
import api from '../../api/client';
import toast from 'react-hot-toast';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';
import { IconPill, IconClock, IconCalendar } from '../../components/ui/Icons';
import { formatDateUTC, getApiErrorMessage } from '../../utils/formatters';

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
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load prescriptions'));
    } finally {
      setLoading(false);
    }
  };

  const loadReminders = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/prescriptions/reminders');
      setReminders(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load reminders'));
    } finally {
      setLoading(false);
    }
  };

  const formatLocalDate = (d) =>
    new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const formatLocalTime = (d) =>
    new Date(d).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

  return (
    <>
      <div className="page-header">
        <h1>Prescriptions & Reminders</h1>
        <p>Review prescribed medications, dosage instructions, and reminder schedules</p>
      </div>

      <div className="page-content">
        <div className="tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'prescriptions'}
            className={`tab ${tab === 'prescriptions' ? 'active' : ''}`}
            onClick={() => setTab('prescriptions')}
          >
            Prescriptions
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'reminders'}
            className={`tab ${tab === 'reminders' ? 'active' : ''}`}
            onClick={() => setTab('reminders')}
          >
            Upcoming Reminders
          </button>
        </div>

        {loading ? (
          <div className="loader"><div className="spinner" /></div>
        ) : tab === 'prescriptions' ? (
          prescriptions.length === 0 ? (
            <EmptyState
              icon={<IconPill size={20} />}
              title="No prescriptions yet"
              description="Prescriptions issued after your doctor consultations will appear here."
            />
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              {prescriptions.map((rx) => (
                <div
                  className="card card-interactive animate-in"
                  key={rx.id}
                  onClick={() => setViewRx(rx)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                    <div>
                      <h3 style={{ fontSize: 15, fontWeight: 600 }}>
                        Dr. {rx.doctor?.user?.firstName} {rx.doctor?.user?.lastName}
                      </h3>
                      <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                        {rx.doctor?.specialisation?.name}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 6, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <IconCalendar size={13} /> Issued {formatDateUTC(rx.createdAt)}
                      </div>
                    </div>
                    <span className="badge badge-info">
                      {(rx.medications || []).length} medication{(rx.medications || []).length === 1 ? '' : 's'}
                    </span>
                  </div>

                  <div style={{ marginTop: 14, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {(rx.medications || []).map((med, i) => (
                      <span key={i} className="badge badge-neutral">
                        {med.name} · {med.dosage}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : reminders.length === 0 ? (
          <EmptyState
            icon={<IconClock size={20} />}
            title="No upcoming reminders"
            description="Medication schedule reminders will appear here when prescriptions are active."
          />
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
                    <td style={{ fontWeight: 500 }}>
                      {formatLocalDate(rem.scheduledAt)} at {formatLocalTime(rem.scheduledAt)}
                    </td>
                    <td style={{ fontWeight: 600 }}>{rem.medicationName}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>
                      Dr. {rem.prescription?.doctor?.user?.firstName} {rem.prescription?.doctor?.user?.lastName}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {viewRx && (
        <Modal
          title="Prescription Details"
          maxWidth={680}
          onClose={() => setViewRx(null)}
          footer={
            <button type="button" className="btn btn-primary" onClick={() => setViewRx(null)}>
              Close
            </button>
          }
        >
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: 16 }}>
            Prescribed by Dr. {viewRx.doctor?.user?.firstName} {viewRx.doctor?.user?.lastName} on {formatDateUTC(viewRx.createdAt)}
          </p>

          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Medication</th>
                  <th>Dosage</th>
                  <th>Frequency</th>
                  <th>Duration</th>
                  <th>Instructions</th>
                </tr>
              </thead>
              <tbody>
                {(viewRx.medications || []).map((med, i) => (
                  <tr key={i}>
                    <td style={{ fontWeight: 600 }}>{med.name}</td>
                    <td>{med.dosage}</td>
                    <td>{med.frequency}</td>
                    <td>{med.duration}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{med.instructions || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {viewRx.notes && (
            <div style={{ marginTop: 16, padding: 14, background: 'var(--bg-page)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
              <strong style={{ fontSize: 13 }}>Doctor's Notes</strong>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginTop: 4 }}>{viewRx.notes}</p>
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
