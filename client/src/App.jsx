import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './components/ui/Toast';
import { useAuth } from './context/auth-context';
import ProtectedRoute from './components/auth/ProtectedRoute';
import { homeForRole } from './utils/role';
import StudentLayout from './components/layout/StudentLayout';
import AdminLayout from './components/layout/AdminLayout';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import StudentDashboard from './pages/student/StudentDashboard';
import MyReports from './pages/student/MyReports';
import CreateReport from './pages/student/CreateReport';
import StudentReportDetail from './pages/student/StudentReportDetail';
import RoomBooking from './pages/student/RoomBooking';
import MyBookings from './pages/student/MyBookings';
import StudentAnnouncements from './pages/student/StudentAnnouncements';
import CreateStudentAnnouncement from './pages/student/CreateStudentAnnouncement';
import StudentAnnouncementDetail from './pages/student/StudentAnnouncementDetail';
import StudentProfile from './pages/student/StudentProfile';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminReports from './pages/admin/AdminReports';
import AdminReportDetail from './pages/admin/AdminReportDetail';
import AdminBookings from './pages/admin/AdminBookings';
import AdminAnnouncements from './pages/admin/AdminAnnouncements';
import CreateOfficialAnnouncement from './pages/admin/CreateOfficialAnnouncement';
import AdminProfile from './pages/admin/AdminProfile';

function RootRedirect() {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) {
    return (
      <div
        data-theme="student"
        className="flex min-h-screen items-center justify-center bg-bg"
      >
        <p className="text-base font-semibold text-content-muted">جارٍ التحميل...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LandingPage />;
  }

  return <Navigate to={homeForRole(user.role)} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/landing" element={<LandingPage />} />

            <Route
              path="/student"
              element={
                <ProtectedRoute role="student">
                  <StudentLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<StudentDashboard />} />
              <Route path="reports" element={<MyReports />} />
              <Route path="reports/new" element={<CreateReport />} />
              <Route path="reports/:id" element={<StudentReportDetail />} />
              <Route path="booking" element={<RoomBooking />} />
              <Route path="bookings" element={<MyBookings />} />
              <Route path="announcements" element={<StudentAnnouncements />} />
              <Route path="announcements/new" element={<CreateStudentAnnouncement />} />
              <Route path="announcements/:id" element={<StudentAnnouncementDetail />} />
              <Route path="profile" element={<StudentProfile />} />
            </Route>

            <Route
              path="/admin"
              element={
                <ProtectedRoute role="admin">
                  <AdminLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<AdminDashboard />} />
              <Route path="reports" element={<AdminReports />} />
              <Route path="reports/:id" element={<AdminReportDetail />} />
              <Route path="bookings" element={<AdminBookings />} />
              <Route path="announcements" element={<AdminAnnouncements />} />
              <Route path="announcements/new" element={<CreateOfficialAnnouncement />} />
              <Route path="profile" element={<AdminProfile />} />
            </Route>

            <Route path="*" element={<RootRedirect />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
