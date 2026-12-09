import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import logoSakuin from '@assets/logo-sakuin.png';
import vidioProfile from '@assets/vidioprofile.mp4';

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
      <div className="relative overflow-hidden rounded-3xl shadow-xl shadow-slate-300/60 border border-white/40 p-8">
        {/* Video Profile Full Sekotak Login */}
        <video
          src={vidioProfile}
          autoPlay
          loop
          muted
          playsInline
          className="absolute inset-0 w-full h-full object-cover"
        />

        {/* Lapisan Putih Transparan 17% */}
        <div className="absolute inset-0 bg-white/[0.17] backdrop-blur-[2px]" />

        {/* Konten Form Login */}
        <div className="relative z-10">
          <div className="text-center mb-7">
            <div className="bg-white/90 backdrop-blur-sm p-2.5 rounded-2xl inline-flex items-center justify-center mb-4 shadow-sm border border-white/50">
              <img
                src={logoSakuin}
                alt="Logo SAKUIN"
                className="h-10 w-auto object-contain"
              />
            </div>
            <h2 className="text-2xl font-extrabold text-white tracking-tight drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">
              Portal SAKUIN
            </h2>
            <p className="text-sm text-white/95 font-medium mt-1 drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)]">
              Sistem Pembayaran Cashless RFID Pesantren
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-white uppercase tracking-wide mb-1.5 drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)]">
                Username / No. HP / NIS
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username / No. HP / NIS"
                required
                className="w-full bg-white/85 backdrop-blur-sm border border-white/60 rounded-xl px-4 py-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-white uppercase tracking-wide mb-1.5 drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)]">
                Kata Sandi
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                required
                className="w-full bg-white/85 backdrop-blur-sm border border-white/60 rounded-xl px-4 py-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition"
              />
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full bg-[#0F2647]/95 hover:bg-[#16325B] disabled:opacity-60 text-white font-bold py-3 px-4 rounded-xl shadow-lg transition duration-200 flex items-center justify-center space-x-2"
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
      </div>
    </section>
  );
}
