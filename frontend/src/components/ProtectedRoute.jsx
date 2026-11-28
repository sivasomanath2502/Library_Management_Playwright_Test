import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';

export default function ProtectedRoute({ children, adminOnly = false }) {
  const { user } = useAuth();

  if (!user) return <Navigate to="/login" replace state={{ reason: 'login-required' }} />;

  if (adminOnly && user.role !== 'ADMIN') {
    return (
      <div className="error-banner" data-testid="forbidden">
        403 - You do not have permission to view this page.
      </div>
    );
  }
  return children;
}
