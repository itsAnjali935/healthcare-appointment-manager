import { useState, useEffect } from 'react';
import api from '../../api/client';
import toast from 'react-hot-toast';

export default function ManageLeave() {
  const [doctors, setDoctors] = useState([]);
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [leaveDate, setLeaveDate] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => { loadDoctors(); }, []);
  useEffect(() => { if (selectedDoc) loadLeaves(); }, [selectedDoc]);

  const loadDoctors = async () => {
    try {
      const { data } = await api.get('/admin/doctors');
      setDoctors(data || []);
      if (data?.length > 0) setSelectedDoc(data[0].id);
    } catch {} finally { setLoading(false); }
  };

  const loadLeaves = async () => {
    try {
      const { data } = await api.get(`/admin/doctors/${selectedDoc}/leave`);
      setLeaves(data || []);
    } catch { setLeaves([]); }
  };

  const handleAddLeave = async () => {
    if (!leaveDate) return toast.error('Select a date');
    setSubmitting(true);
    try {
      const { data } = await api.post(`/admin/doctors/${selectedDoc}/leave`, { leaveDate, reason });
      toast.success(`Leave added. ${data.affectedAppointments || 0} appointment(s) affected.`);
      setLeaveDate('');
      setReason('');
      loadLeaves();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (leaveId) => {
    if (!confirm('Remove this leave?')) return;
    try {
      await api.delete(`/admin/doctors/${selectedDoc}/leave/${leaveId}`);
      toast.success('Leave removed');
      loadLeaves();
    } catch { toast.error('Failed'); }
  };

  const formatDate = (d) => new Date(d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

  if (loading) return <div className="loader"><div className="spinner" /></div>;

  return (
    <>
      <div className="page-header">
        <h1>Doctor Leave 🗓️</h1>
        <p>Manage doctor leave days and handle affected appointments</p>
      </div>
      <div className="page-content">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, alignItems: 'start' }}>
          {/* Add Leave */}
          <div className="glass-card">
            <h3 style={{ marginBottom: 16 }}>Add Leave Day</h3>
            <div className="input-group" style={{ marginBottom: 12 }}>
              <label>Select Doctor</label>
              <select className="input" value={selectedDoc || ''} onChange={(e) => setSelectedDoc(e.target.value)}>
                {doctors.map((d) => <option key={d.id} value={d.id}>Dr. {d.user?.firstName} {d.user?.lastName}</option>)}
              </select>
            </div>
            <div className="input-group" style={{ marginBottom: 12 }}>
              <label>Leave Date</label>
              <input type="date" className="input" value={leaveDate} onChange={(e) => setLeaveDate(e.target.value)}
                min={new Date().toISOString().split('T')[0]} />
            </div>
            <div className="input-group" style={{ marginBottom: 16 }}>
              <label>Reason (optional)</label>
              <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Personal leave, conference, etc." />
            </div>
            <div style={{ padding: 12, background: 'rgba(245,158,11,0.1)', borderRadius: 'var(--radius-md)', marginBottom: 16 }}>
              <p style={{ fontSize: 13, color: 'var(--warning)' }}>⚠️ Adding leave will automatically cancel any existing appointments on that date and notify affected patients.</p>
            </div>
            <button className="btn btn-primary" style={{ width: '100%' }} onClick={handleAddLeave} disabled={submitting}>
              {submitting ? 'Adding...' : 'Add Leave'}
            </button>
          </div>

          {/* Existing Leaves */}
          <div>
            <h3 style={{ marginBottom: 16 }}>Scheduled Leaves</h3>
            {leaves.length === 0 ? (
              <div className="empty-state"><div className="empty-state-icon">📅</div><h3>No leaves scheduled</h3></div>
            ) : (
              leaves.map((l) => (
                <div className="glass-card" key={l.id} style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{formatDate(l.leaveDate)}</div>
                    {l.reason && <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>{l.reason}</div>}
                  </div>
                  <button className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={() => handleDelete(l.id)}>Remove</button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </>
  );
}
