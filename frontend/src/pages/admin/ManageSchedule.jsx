import { useState, useEffect } from 'react';
import api from '../../api/client';
import toast from 'react-hot-toast';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';
import { IconClock } from '../../components/ui/Icons';
import { DAY_NAMES, getApiErrorMessage } from '../../utils/formatters';

export default function ManageSchedule() {
  const [doctors, setDoctors] = useState([]);
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [hours, setHours] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ dayOfWeek: 1, startTime: '09:00', endTime: '17:00', slotDurationMinutes: 30 });
  const [editId, setEditId] = useState(null);

  useEffect(() => {
    loadDoctors();
  }, []);

  useEffect(() => {
    if (selectedDoc) loadHours(selectedDoc);
  }, [selectedDoc]);

  const loadDoctors = async () => {
    try {
      const { data } = await api.get('/admin/doctors');
      const list = Array.isArray(data) ? data : [];
      setDoctors(list);
      if (list.length > 0) setSelectedDoc(list[0].id);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load doctors'));
    } finally {
      setLoading(false);
    }
  };

  const loadHours = async (docId) => {
    try {
      const { data } = await api.get(`/admin/doctors/${docId}/working-hours`);
      setHours(Array.isArray(data) ? data : []);
    } catch {
      setHours([]);
    }
  };

  const openAdd = () => {
    setEditId(null);
    setForm({ dayOfWeek: 1, startTime: '09:00', endTime: '17:00', slotDurationMinutes: 30 });
    setShowModal(true);
  };

  const openEdit = (wh) => {
    setEditId(wh.id);
    setForm({
      dayOfWeek: wh.dayOfWeek,
      startTime: wh.startTime,
      endTime: wh.endTime,
      slotDurationMinutes: wh.slotDurationMinutes,
    });
    setShowModal(true);
  };

  const handleSubmit = async () => {
    if (!selectedDoc) return toast.error('Select a doctor first');
    if (form.startTime >= form.endTime) {
      return toast.error('End time must be after start time');
    }
    setSaving(true);
    try {
      if (editId) {
        await api.put(`/admin/doctors/${selectedDoc}/working-hours/${editId}`, form);
        toast.success('Working hours updated');
      } else {
        await api.post(`/admin/doctors/${selectedDoc}/working-hours`, form);
        toast.success('Working hours added');
      }
      setShowModal(false);
      loadHours(selectedDoc);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save working hours'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (whId) => {
    if (!confirm('Remove these working hours?')) return;
    try {
      await api.delete(`/admin/doctors/${selectedDoc}/working-hours/${whId}`);
      toast.success('Working hours removed');
      loadHours(selectedDoc);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to remove working hours'));
    }
  };

  if (loading) return <div className="loader"><div className="spinner" /></div>;

  return (
    <>
      <div className="page-header">
        <div className="page-header-row">
          <div>
            <h1>Working Hours</h1>
            <p>Configure weekly clinic shifts and appointment slot durations per doctor</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={openAdd} disabled={!selectedDoc}>
            + Add Shift
          </button>
        </div>
      </div>

      <div className="page-content">
        <div style={{ display: 'flex', gap: 16, marginBottom: 20, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="input-group" style={{ flex: 1, maxWidth: 340 }}>
            <label htmlFor="scheduleDocSelect">Doctor</label>
            <select
              id="scheduleDocSelect"
              className="input"
              value={selectedDoc || ''}
              onChange={(e) => setSelectedDoc(e.target.value)}
            >
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  Dr. {d.user?.firstName} {d.user?.lastName} ({d.specialisation?.name})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Visual 7-day Calendar Overview */}
        <div className="week-grid">
          {DAY_NAMES.map((day, idx) => {
            const wh = hours.find((h) => h.dayOfWeek === idx);
            return (
              <div key={day} className={`week-day-card ${wh ? 'active-day' : ''}`}>
                <div style={{ fontSize: 12, fontWeight: 600, color: wh ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
                  {day}
                </div>
                {wh ? (
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 600, marginTop: 8 }}>
                      {wh.startTime} – {wh.endTime}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                      {wh.slotDurationMinutes} min slots
                    </div>
                  </div>
                ) : (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8 }}>Off</div>
                )}
              </div>
            );
          })}
        </div>

        {hours.length === 0 ? (
          <EmptyState
            icon={<IconClock size={20} />}
            title="No working hours configured"
            description="Add shifts for each day this doctor is available for appointments."
          />
        ) : (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Day</th>
                  <th>Start</th>
                  <th>End</th>
                  <th>Slot Duration</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {hours.map((wh) => (
                  <tr key={wh.id}>
                    <td style={{ fontWeight: 600 }}>{DAY_NAMES[wh.dayOfWeek]}</td>
                    <td>{wh.startTime}</td>
                    <td>{wh.endTime}</td>
                    <td>{wh.slotDurationMinutes} min</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEdit(wh)}>
                          Edit
                        </button>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleDelete(wh.id)}>
                          Delete
                        </button>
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
        <Modal
          title={`${editId ? 'Edit' : 'Add'} Working Hours`}
          onClose={() => setShowModal(false)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={handleSubmit} disabled={saving}>
                {saving ? 'Saving...' : editId ? 'Update' : 'Add'}
              </button>
            </>
          }
        >
          <div className="form-grid">
            <div className="input-group">
              <label>Day of Week</label>
              <select
                className="input"
                value={form.dayOfWeek}
                onChange={(e) => setForm({ ...form, dayOfWeek: parseInt(e.target.value, 10) })}
              >
                {DAY_NAMES.map((d, i) => (
                  <option key={i} value={i}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="input-group">
              <label>Slot Duration</label>
              <select
                className="input"
                value={form.slotDurationMinutes}
                onChange={(e) => setForm({ ...form, slotDurationMinutes: parseInt(e.target.value, 10) })}
              >
                {[15, 20, 30, 45, 60].map((v) => (
                  <option key={v} value={v}>
                    {v} minutes
                  </option>
                ))}
              </select>
            </div>
            <div className="input-group">
              <label>Start Time</label>
              <input
                className="input"
                type="time"
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
              />
            </div>
            <div className="input-group">
              <label>End Time</label>
              <input
                className="input"
                type="time"
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
              />
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
