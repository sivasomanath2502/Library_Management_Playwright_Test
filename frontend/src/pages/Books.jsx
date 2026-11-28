import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';

const SPINES = ['#0e6b63', '#b3372b', '#2f4b8c', '#c98a0b', '#6b3fa0', '#3a7d44'];

function level(book) {
  if (book.availableCopies === 0) return 'none';
  return book.availableCopies / book.totalCopies <= 0.34 ? 'low' : 'ok';
}

export default function Books() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'ADMIN';

  const [books, setBooks] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busyId, setBusyId] = useState(null);
  const borrowing = useRef(false);

  const handleError = useCallback((err) => {
    if (err.status === 401) {
      logout();
      navigate('/login', { state: { reason: 'session-expired' } });
      return;
    }
    setError(err.message);
  }, [logout, navigate]);

  const load = useCallback(async (q = '', keepError = false) => {
    setLoading(true);
    if (!keepError) setError('');
    try {
      const data = await api(`/api/books${q ? `?q=${encodeURIComponent(q)}` : ''}`);
      setBooks(data);
    } catch (err) {
      handleError(err);
    } finally {
      setLoading(false);
    }
  }, [handleError]);

  useEffect(() => { load(); }, [load]);

  const onSearch = (e) => {
    e.preventDefault();
    load(query.trim());
  };

  const borrow = async (book) => {
    if (borrowing.current) return; // ignore a second click while the first request is running
    borrowing.current = true;
    setBusyId(book.id);
    setError('');
    setMessage('');
    try {
      await api(`/api/books/${book.id}/borrow`, { method: 'POST' });
      setMessage(`You borrowed "${book.title}".`);
      load(query.trim());
    } catch (err) {
      handleError(err);
      load(query.trim(), true); // refresh availability but keep the error visible
    } finally {
      borrowing.current = false;
      setBusyId(null);
    }
  };

  const remove = async (book) => {
    if (!window.confirm(`Delete "${book.title}"?`)) return;
    setError('');
    setMessage('');
    try {
      await api(`/api/books/${book.id}`, { method: 'DELETE' });
      setMessage(`Deleted "${book.title}".`);
      load(query.trim());
    } catch (err) {
      handleError(err);
    }
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Books</h1>
          <p className="muted">
            {loading ? 'Loading the shelves...' : `${books.length} ${books.length === 1 ? 'title' : 'titles'} on the shelves`}
          </p>
        </div>
        <form onSubmit={onSearch} className="search-row">
          <input placeholder="Search by title or author" aria-label="Search books" value={query}
                 onChange={(e) => setQuery(e.target.value)} data-testid="search-input" />
          <button type="submit" data-testid="search-button">Search</button>
        </form>
      </div>

      {message && <div className="success-banner" data-testid="success-banner">{message}</div>}
      {error && <div className="error-banner" data-testid="error-banner">{error}</div>}

      {loading ? (
        <p className="empty" data-testid="books-loading">Loading...</p>
      ) : books.length === 0 ? (
        <p className="empty" data-testid="no-books">No books found. Try a different title or author.</p>
      ) : (
        <div className="table-wrap">
          <table data-testid="books-table">
            <thead>
              <tr>
                <th>Title</th><th>Author</th><th>ISBN</th><th>Available</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {books.map((b) => (
                <tr key={b.id} data-testid={`book-row-${b.id}`}>
                  <td className="spine" style={{ '--spine': SPINES[b.id % SPINES.length] }}
                      data-testid={`book-title-${b.id}`}>{b.title}</td>
                  <td>{b.author}</td>
                  <td className="isbn">{b.isbn}</td>
                  <td data-testid={`book-available-${b.id}`}>
                    <span className="pill" data-level={level(b)}>{b.availableCopies} / {b.totalCopies}</span>
                  </td>
                  <td className="actions">
                    <button onClick={() => borrow(b)} disabled={b.availableCopies === 0 || busyId === b.id}
                            data-testid={`borrow-${b.id}`}>
                      Borrow
                    </button>
                    {isAdmin && (
                      <>
                        <Link to={`/admin/books/${b.id}/edit`} data-testid={`edit-${b.id}`}>Edit</Link>
                        <button className="danger" onClick={() => remove(b)} data-testid={`delete-${b.id}`}>
                          Delete
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
