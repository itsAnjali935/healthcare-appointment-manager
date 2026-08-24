import { useState, useEffect } from 'react';
import api from '../../api/client';
import toast from 'react-hot-toast';

export default function ManageSpecialisations() {
  const [specs, setSpecs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState({ name: '', description: '' });

  useEffect(() => { loadSpecs(); }, []);

  const loadSpecs = async () => {
    try {
      const { data } = await api.get('/admin/specialisations');
      setSpecs(Array.isArray(data) ? data : []);
    } catch { } finally { setLoading(false); }
  };

  const openCreate = () => { setEditId(null); setForm({ name: '', description: '' }); setShowModal(true); };
  const openEdit = (s) => { setEditId(s.id); setForm({ name: s.name, description: s.description || '' }); setShowModal(true); };

  const handleSubmit = async () => {
    if (!form.name.trim()) return toast.error('Name is required');
    try {
      if (editId) {
        await api.put(`/admin/specialisations/${editId}`, form);
        toast.success('Updated');
      } else {
        await api.post('/admin/specialisations', form);
        toast.success('Created');
      }
      setShowModal(false); loadSpecs();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this specialisation?')) return;
    try { await api.delete(`/admin/specialisations/${id}`); toast.success('Deleted'); loadSpecs(); }
    catch (err) { toast.error(err.response?.data?.error || 'Cannot delete (doctors assigned)'); }
  };

  if (loading) return <div className="loader"><div className="spinner" /></div>;

  return (
    <>
      <div className="page-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div><h1>Specialisations 🏷️</h1><p>Manage medical specialisation categories</p></div>
          <button className="btn btn-primary" onClick={openCreate}>+ Add Specialisation</button>
        </div>
      </div>
      <div className="page-content">
        <div className="table-container">
          <table>
            <thead><tr><th>Name</th><th>Description</th><th>Doctors</th><th>Actions</th></tr></thead>
            <tbody>
              {specs.map((s) => (
                <tr key={s.id}>
                  <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{s.name}</td>
                  <td>{s.description || '—'}</td>
                  <td><span className="badge badge-neutral">{s._count?.doctors || 0}</span></td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => openEdit(s)}>Edit</button>
                      <button className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={() => handleDelete(s.id)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{editId ? 'Edit' : 'Add'} Specialisation</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>×</button>
            </div>
            <div className="input-group" style={{ marginBottom: 16 }}>
              <label>Name *</label>
              <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="input-group">
              <label>Description</label>
              <textarea className="input" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSubmit}>{editId ? 'Update' : 'Create'}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
