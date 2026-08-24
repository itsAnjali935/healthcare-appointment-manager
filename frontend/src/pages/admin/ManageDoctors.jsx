import { useState, useEffect } from 'react';
import api from '../../api/client';
import toast from 'react-hot-toast';

export default function ManageDoctors() {
  const [doctors, setDoctors] = useState([]);
  const [specialisations, setSpecialisations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', password: '', phone: '', specialisationId: '', licenseNumber: '', bio: '' });

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      const [docRes, specRes] = await Promise.all([api.get('/admin/doctors'), api.get('/admin/specialisations')]);
      setDoctors(docRes.data || []);
      setSpecialisations(Array.isArray(specRes.data) ? specRes.data : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const openCreate = () => {
    setEditId(null);
    setForm({ firstName: '', lastName: '', email: '', password: '', phone: '', specialisationId: specialisations[0]?.id || '', licenseNumber: '', bio: '' });
    setShowModal(true);
  };

  const openEdit = (doc) => {
    setEditId(doc.id);
    setForm({
      firstName: doc.user?.firstName || '',
      lastName: doc.user?.lastName || '',
      email: doc.user?.email || '',
      password: '',
      phone: doc.user?.phone || '',
      specialisationId: doc.specialisationId || '',
      licenseNumber: doc.licenseNumber || '',
      bio: doc.bio || '',
    });
    setShowModal(true);
  };

  const handleSubmit = async () => {
    try {
      if (editId) {
        await api.put(`/admin/doctors/${editId}`, {
          firstName: form.firstName, lastName: form.lastName, phone: form.phone,
          specialisationId: form.specialisationId, licenseNumber: form.licenseNumber, bio: form.bio,
        });
        toast.success('Doctor updated');
      } else {
        await api.post('/admin/doctors', form);
        toast.success('Doctor created');
      }
      setShowModal(false);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Operation failed');
    }
  };

  const handleDeactivate = async (docId) => {
    if (!confirm('Deactivate this doctor?')) return;
    try {
      await api.delete(`/admin/doctors/${docId}`);
      toast.success('Doctor deactivated');
      loadData();
    } catch (err) {
      toast.error('Failed to deactivate');
    }
  };

  if (loading) return <div className="loader"><div className="spinner" /></div>;

  return (
    <>
      <div className="page-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1>Manage Doctors 👨‍⚕️</h1>
            <p>Create, edit, and manage doctor profiles</p>
          </div>
          <button className="btn btn-primary" onClick={openCreate}>+ Add Doctor</button>
        </div>
      </div>
      <div className="page-content">
        {doctors.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">👨‍⚕️</div>
            <h3>No doctors yet</h3>
            <p>Create your first doctor profile to get started.</p>
          </div>
        ) : (
          <div className="table-container">
            <table>
              <thead>
                <tr><th>Name</th><th>Email</th><th>Specialisation</th><th>License</th><th>Status</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {doctors.map((doc) => (
                  <tr key={doc.id}>
                    <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Dr. {doc.user?.firstName} {doc.user?.lastName}</td>
                    <td>{doc.user?.email}</td>
                    <td><span className="badge badge-info">{doc.specialisation?.name}</span></td>
                    <td>{doc.licenseNumber}</td>
                    <td><span className={`badge ${doc.isActive ? 'badge-success' : 'badge-danger'}`}>{doc.isActive ? 'Active' : 'Inactive'}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => openEdit(doc)}>Edit</button>
                        {doc.isActive && <button className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={() => handleDeactivate(doc.id)}>Deactivate</button>}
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
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 560 }}>
            <div className="modal-header">
              <h2>{editId ? 'Edit Doctor' : 'Add Doctor'}</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>×</button>
            </div>
            <div className="auth-form">
              <div className="form-grid">
                <div className="input-group">
                  <label>First Name *</label>
                  <input className="input" name="firstName" value={form.firstName} onChange={handleChange} />
                </div>
                <div className="input-group">
                  <label>Last Name *</label>
                  <input className="input" name="lastName" value={form.lastName} onChange={handleChange} />
                </div>
              </div>
              {!editId && (
                <div className="form-grid">
                  <div className="input-group">
                    <label>Email *</label>
                    <input className="input" name="email" type="email" value={form.email} onChange={handleChange} />
                  </div>
                  <div className="input-group">
                    <label>Password *</label>
                    <input className="input" name="password" type="password" value={form.password} onChange={handleChange} />
                  </div>
                </div>
              )}
              <div className="form-grid">
                <div className="input-group">
                  <label>Phone</label>
                  <input className="input" name="phone" value={form.phone} onChange={handleChange} />
                </div>
                <div className="input-group">
                  <label>License Number *</label>
                  <input className="input" name="licenseNumber" value={form.licenseNumber} onChange={handleChange} />
                </div>
              </div>
              <div className="input-group">
                <label>Specialisation *</label>
                <select className="input" name="specialisationId" value={form.specialisationId} onChange={handleChange}>
                  <option value="">Select...</option>
                  {specialisations.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="input-group">
                <label>Bio</label>
                <textarea className="input" name="bio" rows={3} value={form.bio} onChange={handleChange} />
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSubmit}>{editId ? 'Update' : 'Create'} Doctor</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
