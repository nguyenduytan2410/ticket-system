import { Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider, useSocket } from './context/SocketContext';
import HomePage from './pages/HomePage';
import BookingPage from './pages/BookingPage';
import AdminLoginPage from './pages/admin/AdminLoginPage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import ProtectedRoute from './components/common/ProtectedRoute';

function ConnectionBadge() {
  const { connected } = useSocket();
  return (
    <span className={`connection-badge ${connected ? 'connected' : 'disconnected'}`}>
      {connected ? 'Đã kết nối realtime' : 'Mất kết nối, đang thử lại...'}
    </span>
  );
}

function Layout({ children }) {
  return (
    <div>
      <div className="top-bar">
        <h1>Mini Ticketbox</h1>
        <ConnectionBadge />
      </div>
      {children}
    </div>
  );
}

function AppRoutes() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/booking/:ticketTypeId" element={<BookingPage />} />
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute>
              <AdminDashboardPage />
            </ProtectedRoute>
          }
        />
      </Routes>
    </Layout>
  );
}

function SocketWithAuth({ children }) {
  const { token } = useAuth();
  return <SocketProvider authToken={token}>{children}</SocketProvider>;
}

export default function App() {
  return (
    <AuthProvider>
      <SocketWithAuth>
        <AppRoutes />
      </SocketWithAuth>
    </AuthProvider>
  );
}
