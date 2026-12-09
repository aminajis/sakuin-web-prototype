import { Outlet, useLocation } from 'react-router-dom';
import { Header } from './Header';
import { AlertBanner } from '@/components/ui/AlertBanner';

export function MainLayout() {
  const { pathname } = useLocation();
  const isAdminRoute = pathname.startsWith('/admin');

  if (isAdminRoute) {
    return (
      <div className="bg-[#F8FAFC] text-slate-800 min-h-screen flex flex-col">
        <Header />
        <AlertBanner />
        <main className="flex-grow w-full flex flex-col">
          <Outlet />
        </main>
      </div>
    );
  }

  return (
    <div className="bg-[#F8FAFC] text-slate-800 min-h-screen flex flex-col">
      <Header />
      <AlertBanner />
      <main className="flex-grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <Outlet />
      </main>
    </div>
  );
}
