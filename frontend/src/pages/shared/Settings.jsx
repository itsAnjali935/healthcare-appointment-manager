import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/client';
import toast from 'react-hot-toast';
import { IconCalendar, IconBell, IconCheck } from '../../components/ui/Icons';
import { getApiErrorMessage, formatDateUTC } from '../../utils/formatters';

export default function Settings() {
  const { user, refreshProfile } = useAuth();
  const [searchParams] = useSearchParams();

  const [profileForm, setProfileForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    dateOfBirth: '',
    gender: '',
    address: '',
    medicalHistory: '',
    bio: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [savingPassword, setSavingPassword] = useState(false);

  const [notifications, setNotifications] = useState([]);
  const [loadingNotifs, setLoadingNotifs] = useState(true);
  const [connectingCal, setConnectingCal] = useState(false);

  useEffect(() => {
    if (searchParams.get('calendar') === 'connected') {
      toast.success('Google Calendar connected');
      refreshProfile().catch(() => {});
    }
  }, [searchParams, refreshProfile]);

  useEffect(() => {
    if (user) {
      setProfileForm({
        firstName: user.firstName || '',
        lastName: user.lastName || '',
        phone: user.phone || '',
        dateOfBirth: user.patient?.dateOfBirth ? String(user.patient.dateOfBirth).split('T')[0] : '',
        gender: user.patient?.gender || '',
        address: user.patient?.address || '',
        medicalHistory: user.patient?.medicalHistory || '',
        bio: user.doctor?.bio || '',
      });
    }
  }, [user]);

  useEffect(() => {
    loadNotifications();
  }, []);

  const loadNotifications = async () => {
    setLoadingNotifs(true);
    try {
      const { data } = await api.get('/notifications');
      setNotifications(Array.isArray(data) ? data : []);
    } catch {
      setNotifications([]);
    } finally {
      setLoadingNotifs(false);
    }
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    if (!profileForm.firstName.trim() || !profileForm.lastName.trim()) {
      return toast.error('First and last name are required');
    }
    setSavingProfile(true);
    try {
      const payload = {
        firstName: profileForm.firstName.trim(),
        lastName: profileForm.lastName.trim(),
        phone: profileForm.phone || null,
      };
      if (user?.role === 'PATIENT') {
        payload.dateOfBirth = profileForm.dateOfBirth || null;
        payload.gender = profileForm.gender || null;
        payload.address = profileForm.address || null;
        payload.medicalHistory = profileForm.medicalHistory || null;
      }
      if (user?.role === 'DOCTOR') {
        payload.bio = profileForm.bio || null;
      }

      await api.put('/auth/me', payload);
      await refreshProfile();
      toast.success('Profile updated');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update profile'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (!passwordForm.currentPassword) {
      return toast.error('Enter your current password');
    }
    if (passwordForm.newPassword.length < 8) {
      return toast.error('New password must be at least 8 characters');
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      return toast.error('New passwords do not match');
    }
    setSavingPassword(true);
    try {
      await api.put('/auth/password', {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      toast.success('Password updated');
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update password'));
    } finally {
      setSavingPassword(false);
    }
  };

  const handleConnectCalendar = async () => {
    setConnectingCal(true);
    try {
      const { data } = await api.get('/calendar/auth');
      if (data.authUrl) {
        window.location.href = data.authUrl;
      } else {
        toast.error('Google Calendar OAuth URL unavailable');
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Google Calendar is not configured on the server'));
    } finally {
      setConnectingCal(false);
    }
  };

  const markRead = async (id) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, sentAt: new Date().toISOString() } : n))
      );
    } catch {
      // ignore
    }
  };

  const markAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      const now = new Date().toISOString();
      setNotifications((prev) => prev.map((n) => ({ ...n, sentAt: n.sentAt || now })));
      toast.success('All notifications marked as read');
    } catch {
      toast.error('Failed to update notifications');
    }
  };

  return (
    <>
      <div className="page-header">
        <h1>Profile & Settings</h1>
        <p>Manage your account details, security, and integrations</p>
      </div>

      <div className="page-content">
        <div className="two-col-grid" style={{ marginBottom: 24 }}>
          {/* Profile Details */}
          <div className="card">
            <h2 className="section-title" style={{ marginBottom: 16 }}>Account Profile</h2>
            <form className="auth-form" onSubmit={handleProfileSave}>
              <div className="form-grid">
                <div className="input-group">
                  <label htmlFor="profFirst">First Name *</label>
                  <input
                    id="profFirst"
                    className="input"
                    value={profileForm.firstName}
                    onChange={(e) => setProfileForm({ ...profileForm, firstName: e.target.value })}
                    required
                  />
                </div>
                <div className="input-group">
                  <label htmlFor="profLast">Last Name *</label>
                  <input
                    id="profLast"
                    className="input"
                    value={profileForm.lastName}
                    onChange={(e) => setProfileForm({ ...profileForm, lastName: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="form-grid">
                <div className="input-group">
                  <label htmlFor="profEmail">Email</label>
                  <input id="profEmail" className="input" value={user?.email || ''} disabled />
                </div>
                <div className="input-group">
                  <label htmlFor="profPhone">Phone</label>
                  <input
                    id="profPhone"
                    className="input"
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                    placeholder="+1 555 010 2030"
                  />
                </div>
              </div>

              {user?.role === 'PATIENT' && (
                <>
                  <div className="form-grid">
                    <div className="input-group">
                      <label htmlFor="profDob">Date of Birth</label>
                      <input
                        id="profDob"
                        type="date"
                        className="input"
                        value={profileForm.dateOfBirth}
                        onChange={(e) => setProfileForm({ ...profileForm, dateOfBirth: e.target.value })}
                      />
                    </div>
                    <div className="input-group">
                      <label htmlFor="profGender">Gender</label>
                      <select
                        id="profGender"
                        className="input"
                        value={profileForm.gender}
                        onChange={(e) => setProfileForm({ ...profileForm, gender: e.target.value })}
                      >
                        <option value="">Not specified</option>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                  </div>
                  <div className="input-group">
                    <label htmlFor="profAddr">Address</label>
                    <input
                      id="profAddr"
                      className="input"
                      value={profileForm.address}
                      onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                    />
                  </div>
                  <div className="input-group">
                    <label htmlFor="profHist">Medical History / Allergies</label>
                    <textarea
                      id="profHist"
                      className="input"
                      rows={3}
                      value={profileForm.medicalHistory}
                      onChange={(e) => setProfileForm({ ...profileForm, medicalHistory: e.target.value })}
                      placeholder="Chronic conditions, known allergies, past surgeries..."
                    />
                  </div>
                </>
              )}

              {user?.role === 'DOCTOR' && (
                <>
                  <div className="form-grid">
                    <div className="input-group">
                      <label>Specialisation</label>
                      <input className="input" value={user?.doctor?.specialisation?.name || '—'} disabled />
                    </div>
                    <div className="input-group">
                      <label>License Number</label>
                      <input className="input" value={user?.doctor?.licenseNumber || '—'} disabled />
                    </div>
                  </div>
                  <div className="input-group">
                    <label htmlFor="profBio">Professional Bio</label>
                    <textarea
                      id="profBio"
                      className="input"
                      rows={3}
                      value={profileForm.bio}
                      onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                    />
                  </div>
                </>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                  {savingProfile ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>

          {/* Right Column: Security & Calendar */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="card">
              <h2 className="section-title" style={{ marginBottom: 16 }}>Change Password</h2>
              <form className="auth-form" onSubmit={handlePasswordChange}>
                <div className="input-group">
                  <label htmlFor="curPass">Current Password</label>
                  <input
                    id="curPass"
                    type="password"
                    className="input"
                    value={passwordForm.currentPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                    required
                  />
                </div>
                <div className="input-group">
                  <label htmlFor="newPass">New Password</label>
                  <input
                    id="newPass"
                    type="password"
                    className="input"
                    placeholder="Minimum 8 characters"
                    value={passwordForm.newPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                    required
                  />
                </div>
                <div className="input-group">
                  <label htmlFor="confPass">Confirm New Password</label>
                  <input
                    id="confPass"
                    type="password"
                    className="input"
                    value={passwordForm.confirmPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                    required
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="submit" className="btn btn-secondary" disabled={savingPassword}>
                    {savingPassword ? 'Updating...' : 'Update Password'}
                  </button>
                </div>
              </form>
            </div>

            {user?.role !== 'ADMIN' && (
              <div className="card">
                <div className="section-header" style={{ marginBottom: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <IconCalendar size={18} />
                    <h2 className="section-title">Google Calendar Sync</h2>
                  </div>
                  <span className={`badge ${user?.calendarConnected ? 'badge-solid' : 'badge-neutral'}`}>
                    {user?.calendarConnected ? 'Connected' : 'Not Connected'}
                  </span>
                </div>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 16 }}>
                  Automatically sync confirmed, rescheduled, and cancelled appointments with your Google Calendar.
                </p>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleConnectCalendar}
                  disabled={connectingCal}
                >
                  {connectingCal ? 'Redirecting...' : user?.calendarConnected ? 'Reconnect Google Calendar' : 'Connect Google Calendar'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Notifications History */}
        <div className="card">
          <div className="section-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <IconBell size={18} />
              <h2 className="section-title">Notification Log</h2>
            </div>
            {notifications.some((n) => !n.sentAt) && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={markAllRead}>
                <IconCheck size={14} /> Mark all read
              </button>
            )}
          </div>

          {loadingNotifs ? (
            <div className="loader"><div className="spinner" /></div>
          ) : notifications.length === 0 ? (
            <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>No notifications recorded yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {notifications.map((n) => (
                <div
                  key={n.id}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-color)',
                    background: !n.sentAt ? 'var(--bg-page)' : 'var(--color-white)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <strong style={{ fontSize: 14 }}>{n.subject}</strong>
                      {!n.sentAt && <span className="badge badge-solid">Unread</span>}
                    </div>
                    <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>{n.body}</p>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {formatDateUTC(n.createdAt)}
                    </span>
                  </div>
                  {!n.sentAt && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => markRead(n.id)}>
                      Mark read
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
