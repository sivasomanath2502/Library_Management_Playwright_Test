import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import AuthShell from '../components/AuthShell.jsx';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Register() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Name is required';
    if (!form.email.trim()) e.email = 'Email is required';
    else if (!EMAIL_RE.test(form.email.trim())) e.email = 'Email must be valid';
    if (!form.password) e.password = 'Password is required';
    else if (form.password.length < 8) e.password = 'Password must be at least 8 characters';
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
      const auth = await api('/api/auth/register', { method: 'POST', body: form });
      login(auth);
      navigate('/books');
    } catch (err) {
      if (err.fieldErrors && Object.keys(err.fieldErrors).length) setErrors(err.fieldErrors);
      else setServerError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="It takes a minute. Use at least 8 characters for your password."
      footer={<>Already registered? <Link to="/login">Log in</Link></>}
    >
      {serverError && <div className="error-banner" data-testid="error-banner">{serverError}</div>}
      <form onSubmit={onSubmit} noValidate>
        <label>
          Name
          <input name="name" autoComplete="name" value={form.name} onChange={onChange}
                 data-testid="register-name" />
          {errors.name && <span className="field-error" data-testid="error-name">{errors.name}</span>}
        </label>
        <label>
          Email
          <input name="email" type="email" autoComplete="email" value={form.email}
                 onChange={onChange} data-testid="register-email" />
          {errors.email && <span className="field-error" data-testid="error-email">{errors.email}</span>}
        </label>
        <label>
          Password
          <input name="password" type="password" autoComplete="new-password" value={form.password}
                 onChange={onChange} data-testid="register-password" />
          {errors.password && <span className="field-error" data-testid="error-password">{errors.password}</span>}
        </label>
        <button type="submit" className="wide" disabled={submitting} data-testid="register-submit">
          {submitting ? 'Creating account...' : 'Register'}
        </button>
      </form>
    </AuthShell>
  );
}
