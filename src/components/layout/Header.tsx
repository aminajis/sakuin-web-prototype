import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import logoSakuin from '@assets/logo-sakuin.png';

export function Header() {
  const { currentUser, logout, getHomeRouteForRole } = useAuth();
  const navigate = useNavigate();

  const handleLogoClick = () => {
    if (currentUser) {
      navigate(getHomeRouteForRole(currentUser.role));
    } else {
      navigate('/login');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="bg-[#0F2647] text-white border-b border-white/10 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div
            className="flex items-center space-x-3 cursor-pointer"
            onClick={handleLogoClick}
          >
            <div className="bg-white p-1.5 rounded-xl shadow-sm flex items-center justify-center border border-slate-100">
              <img
                src={logoSakuin}
                alt="Logo SAKUIN"
                className="h-7 w-auto object-contain"
              />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-extrabold text-xl tracking-tight text-white">
                  SAKUIN
                </span>
                <span className="text-emerald-400 text-[11px] font-extrabold tracking-wide">
                  v1.2 SDD
                </span>
              </div>
              <p className="text-[11px] text-blue-200/90 font-medium">
                Smart Student Payment System
              </p>
            </div>
          </div>

          <div id="header-user-info" className="flex items-center space-x-3">
            {currentUser && (
              <>
                <span className="text-xs text-slate-100 font-semibold hidden sm:inline">
                  {currentUser.name}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="bg-white/10 hover:bg-white/20 text-white text-xs font-semibold px-3.5 py-1.5 rounded-xl border border-white/15 transition flex items-center space-x-1.5"
                >
                  <i className="fa-solid fa-right-from-bracket text-[11px]" />
                  <span>Keluar</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
