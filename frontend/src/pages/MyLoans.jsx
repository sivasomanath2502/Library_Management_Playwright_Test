import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';

const SPINES = ['#0e6b63', '#b3372b', '#2f4b8c', '#c98a0b', '#6b3fa0', '#3a7d44'];
const fmt = (d) => (d ? new Date(d).toLocaleString() : '-');

export default function MyLoans() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const [loans, setLoans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const handleError = useCallback((err) => {
    if (err.status === 401) {
      logout();
      navigate('/login', { state: { reason: 'session-expired' } });
      return;
    }
    setError(err.message);
  }, [logout, navigate]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setLoans(await api('/api/loans/me'));
    } catch (err) {
      handleError(err);
    } finally {
      setLoading(false);
    }
  }, [handleError]);

  useEffect(() => { load(); }, [load]);

  const giveBack = async (loan) => {
    setError('');
    setMessage('');
    try {
      await api(`/api/loans/${loan.id}/return`, { method: 'POST' });
      setMessage(`You returned "${loan.bookTitle}".`);
      load();
    } catch (err) {
      handleError(err);
    }
  };

  const active = loans.filter((l) => !l.returnedAt).length;

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>My Loans</h1>
          <p className="muted">
            {loading ? 'Loading your loans...' : `${active} on loan, ${loans.length - active} returned`}
          </p>
        </div>
      </div>
      {message && <div className="success-banner" data-testid="success-banner">{message}</div>}
      {error && <div className="error-banner" data-testid="error-banner">{error}</div>}

      {loading ? (
        <p className="empty" data-testid="loans-loading">Loading...</p>
      ) : loans.length === 0 ? (
        <div className="empty" data-testid="no-loans">
          You have no loans yet. <Link to="/books">Browse the books</Link> to borrow one.
        </div>
      ) : (
        <div className="table-wrap">
          <table data-testid="loans-table">
            <thead>
              <tr><th>Book</th><th>Author</th><th>Borrowed</th><th>Returned</th><th>Status</th><th>Action</th></tr>
            </thead>
            <tbody>
              {loans.map((l) => (
                <tr key={l.id} data-testid={`loan-row-${l.id}`}>
                  <td className="spine" style={{ '--spine': SPINES[l.bookId % SPINES.length] }}>{l.bookTitle}</td>
                  <td>{l.bookAuthor}</td>
                  <td>{fmt(l.borrowedAt)}</td>
                  <td data-testid={`loan-returned-${l.id}`}>{fmt(l.returnedAt)}</td>
                  <td>
                    <span className="pill" data-level={l.returnedAt ? 'done' : 'out'}>
                      {l.returnedAt ? 'Returned' : 'On loan'}
                    </span>
                  </td>
                  <td>
                    {!l.returnedAt && (
                      <button onClick={() => giveBack(l)} data-testid={`return-${l.id}`}>Return</button>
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
