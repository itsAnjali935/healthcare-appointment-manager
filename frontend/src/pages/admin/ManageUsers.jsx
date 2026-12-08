import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/client';
import toast from 'react-hot-toast';
import EmptyState from '../../components/ui/EmptyState';
import { IconUsers } from '../../components/ui/Icons';
import { formatDateUTC, getApiErrorMessage } from '../../utils/formatters';

export default function ManageUsers() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadUsers();
    }, 200);
    return () => clearTimeout(timer);
  }, [search, roleFilter]);

  const loadUsers = async () => {
    try {
      const params = new URLSearchParams();
      if (roleFilter) params.set('role', roleFilter);
      if (search.trim()) params.set('search', search.trim());
      const { data } = await api.get(`/admin/users?${params}`);
      setUsers(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load users'));
    } finally {
      setLoading(false);
    }
  };

  const toggleStatus = async (u) => {
    const nextState = !u.isActive;
    if (!nextState && !confirm(`Deactivate account for ${u.firstName} ${u.lastName}?`)) return;
    try {
      await api.put(`/admin/users/${u.id}/status`, { isActive: nextState });
      toast.success(`User ${nextState ? 'activated' : 'deactivated'}`);
      loadUsers();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update user status'));
    }
  };

  return (
    <>
      <div className="page-header">
        <h1>User Management</h1>
        <p>View and manage patient, clinician, and administrator accounts</p>
      </div>

      <div className="page-content">
        <div className="search-bar">
          <input
            className="input"
            placeholder="Search by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="input"
            style={{ maxWidth: 190 }}
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="">All Roles</option>
            <option value="PATIENT">Patients</option>
            <option value="DOCTOR">Doctors</option>
            <option value="ADMIN">Admins</option>
          </select>
        </div>

        {loading ? (
          <div className="loader"><div className="spinner" /></div>
        ) : users.length === 0 ? (
          <EmptyState
            icon={<IconUsers size={20} />}
            title="No users found"
            description="Adjust your search query or role filter."
          />
        ) : (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Joined</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td style={{ fontWeight: 600 }}>
                      {u.firstName} {u.lastName}
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>{u.email}</td>
                    <td>
                      <span className="badge badge-info">{u.role}</span>
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>{formatDateUTC(u.createdAt)}</td>
                    <td>
                      <span className={`badge ${u.isActive ? 'badge-success' : 'badge-danger'}`}>
                        {u.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      {u.id === currentUser?.id ? (
                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Current user</span>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => toggleStatus(u)}
                        >
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
