import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';

const EMPTY = { title: '', author: '', isbn: '', totalCopies: '1' };

export default function BookForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { logout } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);

  const handleAuthError = (err) => {
    if (err.status === 401) {
      logout();
      navigate('/login', { state: { reason: 'session-expired' } });
      return true;
    }
    return false;
  };

  useEffect(() => {
    if (!isEdit) return;
    (async () => {
      try {
        const b = await api(`/api/books/${id}`);
        setForm({ title: b.title, author: b.author, isbn: b.isbn, totalCopies: String(b.totalCopies) });
      } catch (err) {
        if (!handleAuthError(err)) setServerError(err.message);
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const validate = () => {
    const e = {};
    if (!form.title.trim()) e.title = 'Title is required';
    if (!form.author.trim()) e.author = 'Author is required';
    if (!form.isbn.trim()) e.isbn = 'ISBN is required';
    else if (!/^(\d{10}|\d{13})$/.test(form.isbn.trim())) e.isbn = 'ISBN must be 10 or 13 digits';
    const n = Number(form.totalCopies);
    if (form.totalCopies === '') e.totalCopies = 'Total copies is required';
    else if (!Number.isInteger(n) || n < 1) e.totalCopies = 'Total copies must be at least 1';
    else if (n > 1000) e.totalCopies = 'Total copies must be at most 1000';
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
      const body = { ...form, totalCopies: Number(form.totalCopies) };
      if (isEdit) await api(`/api/books/${id}`, { method: 'PUT', body });
      else await api('/api/books', { method: 'POST', body });
      navigate('/books');
    } catch (err) {
      if (handleAuthError(err)) return;
      if (err.fieldErrors && Object.keys(err.fieldErrors).length) setErrors(err.fieldErrors);
      else setServerError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <p className="empty" data-testid="form-loading">Loading...</p>;

  return (
    <div className="card form-card">
      <h1>{isEdit ? 'Edit book' : 'Add a book'}</h1>
      <p className="muted" style={{ margin: '6px 0 20px' }}>
        {isEdit ? 'Update the details below and save.' : 'New books start with every copy available.'}
      </p>
      {serverError && <div className="error-banner" data-testid="error-banner">{serverError}</div>}
      <form onSubmit={onSubmit} noValidate>
        <label>
          Title
          <input name="title" value={form.title} onChange={onChange} data-testid="book-title" />
          {errors.title && <span className="field-error" data-testid="error-title">{errors.title}</span>}
        </label>
        <label>
          Author
          <input name="author" value={form.author} onChange={onChange} data-testid="book-author" />
          {errors.author && <span className="field-error" data-testid="error-author">{errors.author}</span>}
        </label>
        <label>
          ISBN (10 or 13 digits)
          <input name="isbn" value={form.isbn} onChange={onChange} data-testid="book-isbn" />
          {errors.isbn && <span className="field-error" data-testid="error-isbn">{errors.isbn}</span>}
        </label>
        <label>
          Total copies
          <input name="totalCopies" type="number" value={form.totalCopies} onChange={onChange}
                 data-testid="book-copies" />
          {errors.totalCopies && (
            <span className="field-error" data-testid="error-totalCopies">{errors.totalCopies}</span>
          )}
        </label>
        <div className="form-actions">
          <button type="submit" disabled={submitting} data-testid="book-submit">
            {submitting ? 'Saving...' : isEdit ? 'Save changes' : 'Add book'}
          </button>
          <button type="button" className="secondary" onClick={() => navigate('/books')}
                  data-testid="book-cancel">
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
