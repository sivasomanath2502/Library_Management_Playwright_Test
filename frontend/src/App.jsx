import React from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import NavBar from './components/NavBar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Books from './pages/Books.jsx';
import MyLoans from './pages/MyLoans.jsx';
import BookForm from './pages/BookForm.jsx';
import { useAuth } from './auth.jsx';

export default function App() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const isAuthPage = pathname === '/login' || pathname === '/register';

  const routes = (
    <Routes>
      <Route path="/" element={<Navigate to={user ? '/books' : '/login'} replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/books" element={<ProtectedRoute><Books /></ProtectedRoute>} />
      <Route path="/loans" element={<ProtectedRoute><MyLoans /></ProtectedRoute>} />
      <Route
        path="/admin/books/new"
        element={<ProtectedRoute adminOnly><BookForm /></ProtectedRoute>}
      />
      <Route
        path="/admin/books/:id/edit"
        element={<ProtectedRoute adminOnly><BookForm /></ProtectedRoute>}
      />
      <Route path="*" element={<p className="empty" data-testid="not-found">Page not found.</p>} />
    </Routes>
  );

  // Login and register use a full-width split layout without the top bar.
  if (isAuthPage) return routes;

  return (
    <>
      <NavBar />
      <main className="container">{routes}</main>
    </>
  );
}
