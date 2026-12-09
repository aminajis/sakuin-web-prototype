import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import logoSakuin from '@assets/logo-sakuin.png';

export function LoginPage() {
  const { currentUser, isLoggingIn, login, showAlert, getHomeRouteForRole } =
    useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('admin.hidayah');
  const [password, setPassword] = useState('admin123');

  if (currentUser) {
    return <Navigate to={getHomeRouteForRole(currentUser.role)} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const user = await login({ username, password });
      navigate(getHomeRouteForRole(user.role), { replace: true });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Login gagal! Username / No. HP / NIS atau kata sandi tidak sesuai.';
      showAlert(message, 'error');
    }
  };

  return (
    <section id="screen-login" className="max-w-md mx-auto my-10">
      <div className="bg-white rounded-3xl shadow-lg shadow-slate-200/70 border border-slate-200/80 p-8">
        <div className="text-center mb-7">
          <div className="bg-slate-50 p-2.5 rounded-2xl inline-flex items-center justify-center mb-4 border border-slate-200/80">
            <img
              src={logoSakuin}
              alt="Logo SAKUIN"
              className="h-10 w-auto object-contain"
            />
          </div>
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Portal SAKUIN
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Sistem Pembayaran Cashless RFID Pesantren
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
              Username / No. HP / NIS
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username / No. HP / NIS"
              required
              className="w-full bg-white border border-slate-300 rounded-xl px-4 py-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 transition"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
              Kata Sandi
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan kata sandi"
              required
              className="w-full bg-white border border-slate-300 rounded-xl px-4 py-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 transition"
            />
          </div>

          <button
            type="submit"
            disabled={isLoggingIn}
            className="w-full bg-[#0F2647] hover:bg-[#16325B] disabled:opacity-60 text-white font-bold py-3 px-4 rounded-xl shadow-md shadow-slate-300/60 transition duration-200 flex items-center justify-center space-x-2"
          >
            {isLoggingIn ? (
              <>
                <i className="fa-solid fa-spinner fa-spin text-xs" />
                <span>Memeriksa...</span>
              </>
            ) : (
              <>
                <span>Masuk ke Sistem</span>
                <i className="fa-solid fa-arrow-right text-xs" />
              </>
            )}
          </button>
        </form>
      </div>
    </section>
  );
}
