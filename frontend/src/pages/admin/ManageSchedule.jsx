import { useState, useEffect } from 'react';
import api from '../../api/client';
import toast from 'react-hot-toast';

const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function ManageSchedule() {
  const [doctors, setDoctors] = useState([]);
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [hours, setHours] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ dayOfWeek: 0, startTime: '09:00', endTime: '17:00', slotDurationMinutes: 30 });
  const [editId, setEditId] = useState(null);

  useEffect(() => { loadDoctors(); }, []);
  useEffect(() => { if (selectedDoc) loadHours(selectedDoc); }, [selectedDoc]);

  const loadDoctors = async () => {
    try {
      const { data } = await api.get('/admin/doctors');
      setDoctors(data || []);
      if (data?.length > 0) setSelectedDoc(data[0].id);
    } catch {} finally { setLoading(false); }
  };

  const loadHours = async (docId) => {
    try {
      const { data } = await api.get(`/admin/doctors/${docId}/working-hours`);
      setHours(data || []);
    } catch { setHours([]); }
  };

  const openAdd = () => {
    setEditId(null);
    setForm({ dayOfWeek: 0, startTime: '09:00', endTime: '17:00', slotDurationMinutes: 30 });
    setShowModal(true);
  };

  const openEdit = (wh) => {
    setEditId(wh.id);
    setForm({ dayOfWeek: wh.dayOfWeek, startTime: wh.startTime, endTime: wh.endTime, slotDurationMinutes: wh.slotDurationMinutes });
    setShowModal(true);
  };

  const handleSubmit = async () => {
    try {
      if (editId) {
        await api.put(`/admin/doctors/${selectedDoc}/working-hours/${editId}`, form);
        toast.success('Updated');
      } else {
        await api.post(`/admin/doctors/${selectedDoc}/working-hours`, form);
        toast.success('Added');
      }
      setShowModal(false);
      loadHours(selectedDoc);
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  const handleDelete = async (whId) => {
    if (!confirm('Remove these working hours?')) return;
    try {
      await api.delete(`/admin/doctors/${selectedDoc}/working-hours/${whId}`);
      toast.success('Removed');
      loadHours(selectedDoc);
    } catch { toast.error('Failed'); }
  };

  if (loading) return <div className="loader"><div className="spinner" /></div>;

  return (
    <>
      <div className="page-header">
        <h1>Working Hours ⏰</h1>
        <p>Manage doctor schedules and slot durations</p>
      </div>
      <div className="page-content">
        <div style={{ display: 'flex', gap: 16, marginBottom: 20, alignItems: 'flex-end' }}>
          <div className="input-group" style={{ flex: 1, maxWidth: 300 }}>
            <label>Select Doctor</label>
            <select className="input" value={selectedDoc || ''} onChange={(e) => setSelectedDoc(e.target.value)}>
              {doctors.map((d) => <option key={d.id} value={d.id}>Dr. {d.user?.firstName} {d.user?.lastName}</option>)}
            </select>
          </div>
          <button className="btn btn-primary" onClick={openAdd}>+ Add Working Hours</button>
        </div>

        {hours.length === 0 ? (
          <div className="empty-state"><div className="empty-state-icon">⏰</div><h3>No working hours set</h3></div>
        ) : (
          <div className="table-container">
            <table>
              <thead><tr><th>Day</th><th>Start</th><th>End</th><th>Slot Duration</th><th>Actions</th></tr></thead>
              <tbody>
                {hours.map((wh) => (
                  <tr key={wh.id}>
                    <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{dayNames[wh.dayOfWeek]}</td>
                    <td>{wh.startTime}</td>
                    <td>{wh.endTime}</td>
                    <td>{wh.slotDurationMinutes} min</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => openEdit(wh)}>Edit</button>
                        <button className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={() => handleDelete(wh.id)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{editId ? 'Edit' : 'Add'} Working Hours</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>×</button>
            </div>
            <div className="form-grid" style={{ marginBottom: 16 }}>
              <div className="input-group">
                <label>Day of Week</label>
                <select className="input" value={form.dayOfWeek} onChange={(e) => setForm({ ...form, dayOfWeek: parseInt(e.target.value) })}>
                  {dayNames.map((d, i) => <option key={i} value={i}>{d}</option>)}
                </select>
              </div>
              <div className="input-group">
                <label>Slot Duration (min)</label>
                <select className="input" value={form.slotDurationMinutes} onChange={(e) => setForm({ ...form, slotDurationMinutes: parseInt(e.target.value) })}>
                  {[15, 20, 30, 45, 60].map((v) => <option key={v} value={v}>{v} minutes</option>)}
                </select>
              </div>
              <div className="input-group">
                <label>Start Time</label>
                <input className="input" type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
              </div>
              <div className="input-group">
                <label>End Time</label>
                <input className="input" type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} />
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSubmit}>{editId ? 'Update' : 'Add'}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
