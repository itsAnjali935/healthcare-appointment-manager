import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import PatientDashboard from './pages/patient/PatientDashboard';
import SearchDoctors from './pages/patient/SearchDoctors';
import BookAppointment from './pages/patient/BookAppointment';
import MyAppointments from './pages/patient/MyAppointments';
import Prescriptions from './pages/patient/Prescriptions';
import DoctorDashboard from './pages/doctor/DoctorDashboard';
import AppointmentDetail from './pages/doctor/AppointmentDetail';
import DoctorSchedule from './pages/doctor/DoctorSchedule';
import AdminDashboard from './pages/admin/AdminDashboard';
import ManageDoctors from './pages/admin/ManageDoctors';
import ManageSpecialisations from './pages/admin/ManageSpecialisations';
import ManageSchedule from './pages/admin/ManageSchedule';
import ManageLeave from './pages/admin/ManageLeave';
import ManageUsers from './pages/admin/ManageUsers';
import AdminAppointments from './pages/admin/AdminAppointments';
import Settings from './pages/shared/Settings';
import DashboardLayout from './components/layout/DashboardLayout';

function getRoleHome(role) {
  switch (role) {
    case 'PATIENT':
      return '/patient';
    case 'DOCTOR':
      return '/doctor';
    case 'ADMIN':
      return '/admin';
    default:
      return '/login';
  }
}

function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loader"><div className="spinner" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={getRoleHome(user.role)} replace />;
  return children;
}

function PublicOnlyRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loader"><div className="spinner" /></div>;
  if (user) return <Navigate to={getRoleHome(user.role)} replace />;
  return children;
}

function SettingsRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <div className="loader"><div className="spinner" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  const search = window.location.search || '';
  return <Navigate to={`${getRoleHome(user.role)}/settings${search}`} replace />;
}

function AppRoutes() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={<PublicOnlyRoute><Login /></PublicOnlyRoute>} />
      <Route path="/register" element={<PublicOnlyRoute><Register /></PublicOnlyRoute>} />
      <Route path="/settings" element={<SettingsRedirect />} />

      {/* Patient Routes */}
      <Route path="/patient" element={<ProtectedRoute roles={['PATIENT']}><DashboardLayout /></ProtectedRoute>}>
        <Route index element={<PatientDashboard />} />
        <Route path="doctors" element={<SearchDoctors />} />
        <Route path="book/:doctorId" element={<BookAppointment />} />
        <Route path="appointments" element={<MyAppointments />} />
        <Route path="prescriptions" element={<Prescriptions />} />
        <Route path="settings" element={<Settings />} />
      </Route>

      {/* Doctor Routes */}
      <Route path="/doctor" element={<ProtectedRoute roles={['DOCTOR']}><DashboardLayout /></ProtectedRoute>}>
        <Route index element={<DoctorDashboard />} />
        <Route path="appointment/:id" element={<AppointmentDetail />} />
        <Route path="schedule" element={<DoctorSchedule />} />
        <Route path="settings" element={<Settings />} />
      </Route>

      {/* Admin Routes */}
      <Route path="/admin" element={<ProtectedRoute roles={['ADMIN']}><DashboardLayout /></ProtectedRoute>}>
        <Route index element={<AdminDashboard />} />
        <Route path="appointments" element={<AdminAppointments />} />
        <Route path="doctors" element={<ManageDoctors />} />
        <Route path="specialisations" element={<ManageSpecialisations />} />
        <Route path="schedule" element={<ManageSchedule />} />
        <Route path="leave" element={<ManageLeave />} />
        <Route path="users" element={<ManageUsers />} />
        <Route path="settings" element={<Settings />} />
      </Route>

      <Route path="/" element={<Navigate to={getRoleHome(user?.role)} replace />} />
      <Route path="*" element={<Navigate to={getRoleHome(user?.role)} replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
        <Toaster
          position="top-right"
          containerStyle={{ top: 72, right: 20 }}
          toastOptions={{
            duration: 4000,
            style: {
              background: '#111111',
              color: '#FFFFFF',
              border: '1px solid #262626',
              borderRadius: '10px',
              fontSize: '13px',
              fontWeight: 500,
            },
            success: { iconTheme: { primary: '#FFFFFF', secondary: '#111111' } },
            error: { iconTheme: { primary: '#FFFFFF', secondary: '#111111' } },
          }}
        />
      </AuthProvider>
    </BrowserRouter>
  );
}
