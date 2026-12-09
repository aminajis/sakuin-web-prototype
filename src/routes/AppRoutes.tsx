import { Navigate, Route, Routes } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { ProtectedRoute } from './ProtectedRoute';
import { LoginPage } from '@/features/auth/LoginPage';
import { SuperAdminPage } from '@/features/superadmin/SuperAdminPage';
import { AdminPesantrenPage } from '@/features/admin/AdminPesantrenPage';
import { KasirPage } from '@/features/kasir/KasirPage';
import { WaliPage } from '@/features/wali/WaliPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route path="/login" element={<LoginPage />} />

        <Route
          path="/superadmin"
          element={
            <ProtectedRoute allowedRoles={['super_admin']}>
              <SuperAdminPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['admin', 'admin_pesantren']}>
              <AdminPesantrenPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/kasir"
          element={
            <ProtectedRoute allowedRoles={['kasir', 'kasir_warung']}>
              <KasirPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/wali"
          element={
            <ProtectedRoute allowedRoles={['wali_santri']}>
              <WaliPage />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Route>
    </Routes>
  );
}
