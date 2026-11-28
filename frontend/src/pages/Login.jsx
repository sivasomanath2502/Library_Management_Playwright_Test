import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import AuthShell from '../components/AuthShell.jsx';

const REASONS = {
  'login-required': 'Please log in to continue.',
  'session-expired': 'Your session has expired. Please log in again.',
};

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const reason = REASONS[location.state?.reason];

  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const validate = () => {
    const e = {};
    if (!form.email.trim()) e.email = 'Email is required';
    if (!form.password) e.password = 'Password is required';
    return e;
  };

  const onSubmit = async (ev) => {
    ev.preventDefault();
    setServerError('');
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;

    setSubmitting(true);
    try {
      const auth = await api('/api/auth/login', { method: 'POST', body: form });
      login(auth);
      navigate('/books');
    } catch (err) {
      setServerError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to borrow books and see your loans."
      footer={<>New here? <Link to="/register">Create an account</Link></>}
    >
      {reason && <div className="info-banner" data-testid="login-reason">{reason}</div>}
      {serverError && <div className="error-banner" data-testid="error-banner">{serverError}</div>}
      <form onSubmit={onSubmit} noValidate>
        <label>
          Email
          <input name="email" type="email" autoComplete="email" value={form.email}
                 onChange={onChange} data-testid="login-email" />
          {errors.email && <span className="field-error" data-testid="error-email">{errors.email}</span>}
        </label>
        <label>
          Password
          <input name="password" type="password" autoComplete="current-password" value={form.password}
                 onChange={onChange} data-testid="login-password" />
          {errors.password && <span className="field-error" data-testid="error-password">{errors.password}</span>}
        </label>
        <button type="submit" className="wide" disabled={submitting} data-testid="login-submit">
          {submitting ? 'Logging in...' : 'Login'}
        </button>
      </form>
    </AuthShell>
  );
}
