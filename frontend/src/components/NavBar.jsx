import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';

const cls = ({ isActive }) => (isActive ? 'active' : undefined);

export default function NavBar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="topbar" data-testid="navbar">
      <Link to={user ? '/books' : '/login'} className="brand">
        <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
        Library Manager
      </Link>
      <div className="nav-links">
        {user ? (
          <>
            <NavLink to="/books" className={cls} data-testid="nav-books">Books</NavLink>
            <NavLink to="/loans" className={cls} data-testid="nav-loans">My Loans</NavLink>
            {user.role === 'ADMIN' && (
              <NavLink to="/admin/books/new" className={cls} data-testid="nav-add-book">Add Book</NavLink>
            )}
            <div className="user-chip">
              <span className="avatar" aria-hidden="true">{user.name?.[0]?.toUpperCase() || '?'}</span>
              <span className="who" data-testid="nav-user">{user.name} ({user.role})</span>
              <button className="secondary" onClick={handleLogout} data-testid="logout-button">Logout</button>
            </div>
          </>
        ) : (
          <>
            <NavLink to="/login" className={cls} data-testid="nav-login">Login</NavLink>
            <NavLink to="/register" className={cls} data-testid="nav-register">Register</NavLink>
          </>
        )}
      </div>
    </nav>
  );
}
