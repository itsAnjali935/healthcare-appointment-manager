import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';

export default function Register() {
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', password: '', phone: '', dateOfBirth: '', gender: '' });
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password.length < 8) return toast.error('Password must be at least 8 characters');
    setLoading(true);
    try {
      await register(form);
      toast.success('Registration successful!');
      navigate('/patient');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-layout">
      <div className="auth-card animate-in" style={{ maxWidth: 520 }}>
        <div style={{ textAlign: 'center', fontSize: 40, marginBottom: 16 }}>🏥</div>
        <h1>Create Account</h1>
        <p className="subtitle">Register as a new patient</p>

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="input-group">
              <label htmlFor="firstName">First Name</label>
              <input id="firstName" name="firstName" className="input" placeholder="John"
                value={form.firstName} onChange={handleChange} required />
            </div>
            <div className="input-group">
              <label htmlFor="lastName">Last Name</label>
              <input id="lastName" name="lastName" className="input" placeholder="Doe"
                value={form.lastName} onChange={handleChange} required />
            </div>
          </div>

          <div className="input-group">
            <label htmlFor="regEmail">Email Address</label>
            <input id="regEmail" name="email" type="email" className="input" placeholder="you@example.com"
              value={form.email} onChange={handleChange} required />
          </div>

          <div className="input-group">
            <label htmlFor="regPassword">Password</label>
            <input id="regPassword" name="password" type="password" className="input" placeholder="Min 8 characters"
              value={form.password} onChange={handleChange} required minLength={8} />
          </div>

          <div className="form-grid">
            <div className="input-group">
              <label htmlFor="phone">Phone</label>
              <input id="phone" name="phone" className="input" placeholder="+1234567890"
                value={form.phone} onChange={handleChange} />
            </div>
            <div className="input-group">
              <label htmlFor="dateOfBirth">Date of Birth</label>
              <input id="dateOfBirth" name="dateOfBirth" type="date" className="input"
                value={form.dateOfBirth} onChange={handleChange} />
            </div>
          </div>

          <div className="input-group">
            <label htmlFor="gender">Gender</label>
            <select id="gender" name="gender" className="input" value={form.gender} onChange={handleChange}>
              <option value="">Select...</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <button type="submit" className="btn btn-primary btn-lg" disabled={loading} style={{ width: '100%', marginTop: 8 }}>
            {loading ? <div className="spinner" style={{ width: 20, height: 20, borderWidth: 2 }} /> : 'Create Account'}
          </button>
        </form>

        <div className="auth-footer">
          Already have an account? <Link to="/login">Sign in</Link>
        </div>
      </div>
    </div>
  );
}
