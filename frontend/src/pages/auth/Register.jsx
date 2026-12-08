import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import { IconPlusCross, IconAlert } from '../../components/ui/Icons';
import { getApiErrorMessage } from '../../utils/formatters';

export default function Register() {
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    phone: '',
    dateOfBirth: '',
    gender: '',
    address: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.firstName.trim() || !form.lastName.trim()) {
      setError('First and last name are required.');
      return;
    }
    if (!form.email.trim()) {
      setError('A valid email address is required.');
      return;
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setLoading(true);
    try {
      await register(form);
      toast.success('Account created successfully');
      navigate('/patient');
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Registration failed');
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-layout">
      <div className="auth-card animate-in" style={{ maxWidth: 520 }}>
        <div className="auth-brand">
          <IconPlusCross size={22} />
        </div>
        <h1>Create patient account</h1>
        <p className="subtitle">Book appointments and track prescriptions in one place</p>

        {error && (
          <div className="notice-box" role="alert" style={{ marginBottom: 16, borderColor: 'var(--color-black)', color: 'var(--text-primary)' }}>
            <IconAlert size={16} />
            <span>{error}</span>
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="form-grid">
            <div className="input-group">
              <label htmlFor="firstName">First Name *</label>
              <input
                id="firstName"
                name="firstName"
                className="input"
                placeholder="Jane"
                value={form.firstName}
                onChange={handleChange}
                required
              />
            </div>
            <div className="input-group">
              <label htmlFor="lastName">Last Name *</label>
              <input
                id="lastName"
                name="lastName"
                className="input"
                placeholder="Doe"
                value={form.lastName}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <div className="input-group">
            <label htmlFor="regEmail">Email address *</label>
            <input
              id="regEmail"
              name="email"
              type="email"
              className="input"
              placeholder="name@example.com"
              value={form.email}
              onChange={handleChange}
              required
            />
          </div>

          <div className="input-group">
            <label htmlFor="regPassword">Password *</label>
            <input
              id="regPassword"
              name="password"
              type="password"
              className="input"
              placeholder="Minimum 8 characters"
              value={form.password}
              onChange={handleChange}
              required
              minLength={8}
            />
          </div>

          <div className="form-grid">
            <div className="input-group">
              <label htmlFor="phone">Phone</label>
              <input
                id="phone"
                name="phone"
                className="input"
                placeholder="+1 555 010 2030"
                value={form.phone}
                onChange={handleChange}
              />
            </div>
            <div className="input-group">
              <label htmlFor="dateOfBirth">Date of Birth</label>
              <input
                id="dateOfBirth"
                name="dateOfBirth"
                type="date"
                className="input"
                value={form.dateOfBirth}
                onChange={handleChange}
              />
            </div>
          </div>

          <div className="form-grid">
            <div className="input-group">
              <label htmlFor="gender">Gender</label>
              <select id="gender" name="gender" className="input" value={form.gender} onChange={handleChange}>
                <option value="">Select gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div className="input-group">
              <label htmlFor="address">Address</label>
              <input
                id="address"
                name="address"
                className="input"
                placeholder="City, Street"
                value={form.address}
                onChange={handleChange}
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-lg" disabled={loading} style={{ width: '100%', marginTop: 4 }}>
            {loading ? <div className="spinner" style={{ width: 18, height: 18, borderWidth: 2, borderColor: 'rgba(255,255,255,0.3)', borderTopColor: '#FFFFFF' }} /> : 'Create Account'}
          </button>
        </form>

        <div className="auth-footer">
          Already have an account? <Link to="/login">Sign in</Link>
        </div>
      </div>
    </div>
  );
}
