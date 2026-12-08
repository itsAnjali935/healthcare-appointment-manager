import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import { IconPlusCross, IconAlert } from '../../components/ui/Icons';
import { getApiErrorMessage } from '../../utils/formatters';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter both email and password.');
      return;
    }

    setLoading(true);
    try {
      const user = await login(email.trim(), password);
      toast.success(`Welcome back, ${user.firstName}`);
      const routes = { PATIENT: '/patient', DOCTOR: '/doctor', ADMIN: '/admin' };
      navigate(routes[user.role] || '/');
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Invalid email or password');
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (demoEmail, demoPass) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    setError('');
  };

  return (
    <div className="auth-layout">
      <div className="auth-card animate-in">
        <div className="auth-brand">
          <IconPlusCross size={22} />
        </div>
        <h1>Sign in to HealthCare</h1>
        <p className="subtitle">Access your appointments, clinical notes, and schedules</p>

        {error && (
          <div className="notice-box" role="alert" style={{ marginBottom: 16, borderColor: 'var(--color-black)', color: 'var(--text-primary)' }}>
            <IconAlert size={16} />
            <span>{error}</span>
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="input-group">
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              className="input"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <div className="input-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              className="input"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          <button type="submit" className="btn btn-primary btn-lg" disabled={loading} style={{ width: '100%', marginTop: 4 }}>
            {loading ? <div className="spinner" style={{ width: 18, height: 18, borderWidth: 2, borderColor: 'rgba(255,255,255,0.3)', borderTopColor: '#FFFFFF' }} /> : 'Sign In'}
          </button>
        </form>

        <div className="auth-footer">
          New patient? <Link to="/register">Create an account</Link>
        </div>

        <div className="demo-box">
          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Demo Accounts</div>
          <div className="demo-pills">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => fillDemo('patient@healthcare.com', 'Patient@123')}>
              Patient
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => fillDemo('dr.jones@healthcare.com', 'Doctor@123')}>
              Doctor
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => fillDemo('admin@healthcare.com', 'Admin@123')}>
              Admin
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
