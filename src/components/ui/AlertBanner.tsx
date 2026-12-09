import { useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';

export function AlertBanner() {
  const { alert, clearAlert } = useAuth();

  useEffect(() => {
    if (!alert) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') clearAlert();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [alert, clearAlert]);

  if (!alert) return null;

  const isSuccess = alert.type === 'success';

  return (
    <div
      id="alert-container"
      onClick={clearAlert}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4"
      role="alertdialog"
      aria-modal="true"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 text-center space-y-4 animate-in fade-in zoom-in-95 duration-150"
      >
        <div
          className={`w-12 h-12 rounded-2xl mx-auto flex items-center justify-center text-xl ${
            isSuccess
              ? 'bg-emerald-50 text-emerald-600'
              : 'bg-rose-50 text-rose-600'
          }`}
        >
          <i
            className={`fa-solid ${
              isSuccess ? 'fa-circle-check' : 'fa-circle-exclamation'
            }`}
          />
        </div>

        <div className="space-y-1">
          <h4
            className={`text-sm font-extrabold uppercase tracking-wider ${
              isSuccess ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {isSuccess ? 'Berhasil' : 'Perhatian'}
          </h4>
          <p
            className="text-sm text-slate-700 leading-relaxed"
            dangerouslySetInnerHTML={{ __html: alert.message }}
          />
        </div>

        <button
          type="button"
          onClick={clearAlert}
          className={`w-full py-2.5 rounded-xl text-xs font-bold text-white transition shadow-sm ${
            isSuccess
              ? 'bg-emerald-600 hover:bg-emerald-700'
              : 'bg-rose-600 hover:bg-rose-700'
          }`}
        >
          Tutup
        </button>
      </div>
    </div>
  );
}
