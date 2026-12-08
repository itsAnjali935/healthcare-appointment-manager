import { useState, useEffect } from 'react';
import api from '../../api/client';
import toast from 'react-hot-toast';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';
import { IconTag } from '../../components/ui/Icons';
import { getApiErrorMessage } from '../../utils/formatters';

export default function ManageSpecialisations() {
  const [specs, setSpecs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState({ name: '', description: '' });

  useEffect(() => {
    loadSpecs();
  }, []);

  const loadSpecs = async () => {
    try {
      const { data } = await api.get('/admin/specialisations');
      setSpecs(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load specialisations'));
    } finally {
      setLoading(false);
    }
  };

  const openCreate = () => {
    setEditId(null);
    setForm({ name: '', description: '' });
    setShowModal(true);
  };

  const openEdit = (s) => {
    setEditId(s.id);
    setForm({ name: s.name, description: s.description || '' });
    setShowModal(true);
  };

  const handleSubmit = async () => {
    if (!form.name.trim()) return toast.error('Specialisation name is required');
    setSaving(true);
    try {
      if (editId) {
        await api.put(`/admin/specialisations/${editId}`, {
          name: form.name.trim(),
          description: form.description.trim() || undefined,
        });
        toast.success('Specialisation updated');
      } else {
        await api.post('/admin/specialisations', {
          name: form.name.trim(),
          description: form.description.trim() || undefined,
        });
        toast.success('Specialisation created');
      }
      setShowModal(false);
      loadSpecs();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (s) => {
    if (!confirm(`Delete "${s.name}"?`)) return;
    try {
      await api.delete(`/admin/specialisations/${s.id}`);
      toast.success('Specialisation deleted');
      loadSpecs();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Cannot delete specialisation with assigned doctors'));
    }
  };

  if (loading) return <div className="loader"><div className="spinner" /></div>;

  return (
    <>
      <div className="page-header">
        <div className="page-header-row">
          <div>
            <h1>Specialisations</h1>
            <p>Manage medical departments and specialty categories</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            + Add Specialisation
          </button>
        </div>
      </div>

      <div className="page-content">
        {specs.length === 0 ? (
          <EmptyState
            icon={<IconTag size={20} />}
            title="No specialisations"
            description="Create medical specialisations before adding doctors."
          />
        ) : (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Description</th>
                  <th>Doctors</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {specs.map((s) => (
                  <tr key={s.id}>
                    <td style={{ fontWeight: 600 }}>{s.name}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{s.description || '—'}</td>
                    <td>
                      <span className="badge badge-neutral">{s._count?.doctors || 0}</span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEdit(s)}>
                          Edit
                        </button>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleDelete(s)}>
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
          title={`${editId ? 'Edit' : 'Add'} Specialisation`}
          onClose={() => setShowModal(false)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={handleSubmit} disabled={saving}>
                {saving ? 'Saving...' : editId ? 'Update' : 'Create'}
              </button>
            </>
          }
        >
          <div className="auth-form">
            <div className="input-group">
              <label htmlFor="specName">Name *</label>
              <input
                id="specName"
                className="input"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Cardiology"
              />
            </div>
            <div className="input-group">
              <label htmlFor="specDesc">Description</label>
              <textarea
                id="specDesc"
                className="input"
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Brief clinical scope..."
              />
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
