import { useState, useEffect } from 'react';
import api from '../../api/client';
import toast from 'react-hot-toast';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';
import { IconStethoscope } from '../../components/ui/Icons';
import { getApiErrorMessage } from '../../utils/formatters';

export default function ManageDoctors() {
  const [doctors, setDoctors] = useState([]);
  const [specialisations, setSpecialisations] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    phone: '',
    specialisationId: '',
    licenseNumber: '',
    bio: '',
    isActive: true,
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [docRes, specRes] = await Promise.all([
        api.get('/admin/doctors'),
        api.get('/admin/specialisations'),
      ]);
      setDoctors(Array.isArray(docRes.data) ? docRes.data : []);
      setSpecialisations(Array.isArray(specRes.data) ? specRes.data : []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load doctors'));
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const openCreate = () => {
    setEditId(null);
    setForm({
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      phone: '',
      specialisationId: specialisations[0]?.id || '',
      licenseNumber: '',
      bio: '',
      isActive: true,
    });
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
      isActive: Boolean(doc.isActive),
    });
    setShowModal(true);
  };

  const handleSubmit = async () => {
    if (!form.firstName.trim() || !form.lastName.trim() || !form.licenseNumber.trim() || !form.specialisationId) {
      return toast.error('Please fill all required fields');
    }
    if (!editId && (!form.email.trim() || form.password.length < 8)) {
      return toast.error('Valid email and password (min 8 chars) are required');
    }

    setSaving(true);
    try {
      if (editId) {
        await api.put(`/admin/doctors/${editId}`, {
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          phone: form.phone,
          specialisationId: form.specialisationId,
          licenseNumber: form.licenseNumber.trim(),
          bio: form.bio,
          isActive: form.isActive,
        });
        toast.success('Doctor updated');
      } else {
        await api.post('/admin/doctors', {
          email: form.email.trim(),
          password: form.password,
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          phone: form.phone,
          specialisationId: form.specialisationId,
          licenseNumber: form.licenseNumber.trim(),
          bio: form.bio,
        });
        toast.success('Doctor created');
      }
      setShowModal(false);
      loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Operation failed'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (doc) => {
    const nextState = !doc.isActive;
    if (!nextState && !confirm(`Deactivate Dr. ${doc.user?.firstName} ${doc.user?.lastName}?`)) return;
    try {
      await api.put(`/admin/doctors/${doc.id}`, { isActive: nextState });
      toast.success(nextState ? 'Doctor activated' : 'Doctor deactivated');
      loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update doctor status'));
    }
  };

  const filtered = doctors.filter((doc) => {
    if (statusFilter === 'active' && !doc.isActive) return false;
    if (statusFilter === 'inactive' && doc.isActive) return false;
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    const fullName = `${doc.user?.firstName || ''} ${doc.user?.lastName || ''}`.toLowerCase();
    return (
      fullName.includes(q) ||
      (doc.user?.email || '').toLowerCase().includes(q) ||
      (doc.licenseNumber || '').toLowerCase().includes(q) ||
      (doc.specialisation?.name || '').toLowerCase().includes(q)
    );
  });

  if (loading) return <div className="loader"><div className="spinner" /></div>;

  return (
    <>
      <div className="page-header">
        <div className="page-header-row">
          <div>
            <h1>Manage Doctors</h1>
            <p>Create, edit, and manage active clinician accounts</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            + Add Doctor
          </button>
        </div>
      </div>

      <div className="page-content">
        <div className="search-bar">
          <input
            className="input"
            placeholder="Search by name, email, license, or specialisation..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="input"
            style={{ maxWidth: 180 }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={<IconStethoscope size={20} />}
            title="No doctors found"
            description="Create a doctor profile or adjust your search filters."
          />
        ) : (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Specialisation</th>
                  <th>License</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((doc) => (
                  <tr key={doc.id}>
                    <td style={{ fontWeight: 600 }}>
                      Dr. {doc.user?.firstName} {doc.user?.lastName}
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>{doc.user?.email}</td>
                    <td>
                      <span className="badge badge-info">{doc.specialisation?.name}</span>
                    </td>
                    <td style={{ fontFamily: 'monospace', fontSize: 13 }}>{doc.licenseNumber}</td>
                    <td>
                      <span className={`badge ${doc.isActive ? 'badge-success' : 'badge-danger'}`}>
                        {doc.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEdit(doc)}>
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => handleToggleActive(doc)}
                        >
                          {doc.isActive ? 'Deactivate' : 'Activate'}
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
          title={editId ? 'Edit Doctor' : 'Add Doctor'}
          maxWidth={580}
          onClose={() => setShowModal(false)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={handleSubmit} disabled={saving}>
                {saving ? 'Saving...' : editId ? 'Update Doctor' : 'Create Doctor'}
              </button>
            </>
          }
        >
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
                  <input className="input" name="password" type="password" placeholder="Min 8 chars" value={form.password} onChange={handleChange} />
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

            <div className="form-grid">
              <div className="input-group">
                <label>Specialisation *</label>
                <select className="input" name="specialisationId" value={form.specialisationId} onChange={handleChange}>
                  <option value="">Select specialisation...</option>
                  {specialisations.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              {editId && (
                <div className="input-group">
                  <label>Account Status</label>
                  <select
                    className="input"
                    value={form.isActive ? 'active' : 'inactive'}
                    onChange={(e) => setForm({ ...form, isActive: e.target.value === 'active' })}
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              )}
            </div>

            <div className="input-group">
              <label>Bio</label>
              <textarea className="input" name="bio" rows={3} value={form.bio} onChange={handleChange} />
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
