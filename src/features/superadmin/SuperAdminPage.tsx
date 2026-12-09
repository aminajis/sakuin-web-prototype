import { useCallback, useEffect, useState } from 'react';
import { StatCardSkeleton, TableRowsSkeleton } from '@/components/ui/Skeleton';
import { DEFAULT_SYSTEM_LOGS } from '@/constants';
import { useAuth } from '@/context/AuthContext';
import { schoolService } from '@/services';
import {
  AddPesantrenPayload,
  School,
  SystemLog,
  UpdatePesantrenPayload,
} from '@/types';
import { formatRupiah, formatTimeWIB } from '@/utils/format';
import { AddPesantrenModal } from './components/AddPesantrenModal';
import { ManagePesantrenModal } from './components/ManagePesantrenModal';

export function SuperAdminPage() {
  const { currentUser, showAlert } = useAuth();
  const [schools, setSchools] = useState<School[]>([]);
  const [logs, setLogs] = useState<SystemLog[]>(DEFAULT_SYSTEM_LOGS);
  const [globalSantriCount, setGlobalSantriCount] = useState(0);
  const [globalBalanceTotal, setGlobalBalanceTotal] = useState(0);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [managingSchool, setManagingSchool] = useState<School | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadData = useCallback(
    async (forceRefresh = false) => {
      try {
        const [fetchedSchools, metrics, fetchedLogs] = await Promise.all([
          schoolService.getSchools(forceRefresh),
          schoolService.getSuperAdminMetrics(
            currentUser?.school_id,
            forceRefresh
          ),
          schoolService.getActivityLogs(forceRefresh),
        ]);

        const activeSchoolId = Number(currentUser?.school_id || 0);
        const scopedSchools =
          activeSchoolId > 0
            ? fetchedSchools.filter((s) => Number(s.id) === activeSchoolId)
            : fetchedSchools;

        setSchools(scopedSchools);
        setGlobalSantriCount(metrics.globalSantriCount);
        setGlobalBalanceTotal(metrics.globalBalanceTotal);
        setLogs(fetchedLogs);
      } catch {
        setGlobalSantriCount(0);
        setGlobalBalanceTotal(0);
      } finally {
        setIsLoading(false);
      }
    },
    [currentUser?.school_id]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const appendLog = (activity: string, branch: string) => {
    setLogs((prev) =>
      [{ activity, branch, time: formatTimeWIB(new Date()) }, ...prev].slice(
        0,
        10
      )
    );
  };

  const handleAddPesantren = async (payload: AddPesantrenPayload) => {
    if (
      !payload.name ||
      !payload.kodePesantren ||
      !payload.adminName ||
      !payload.username
    ) {
      showAlert(
        'Nama pesantren, kode pesantren, nama admin, dan username wajib diisi!',
        'error'
      );
      return;
    }

    try {
      const created = await schoolService.addPesantren(payload);
      setSchools((prev) => [...prev, created]);
      appendLog('Pendaftaran Cabang', payload.name);
      setIsAddOpen(false);
      showAlert(
        `Pesantren <b>${payload.name}</b> berhasil ditambahkan!`,
        'success'
      );
      await loadData(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan';
      showAlert(`Gagal menambahkan pesantren: ${msg}`, 'error');
    }
  };

  const handleSavePesantren = async (payload: UpdatePesantrenPayload) => {
    if (
      !payload.name ||
      !payload.kodePesantren ||
      !payload.adminName ||
      !payload.username
    ) {
      showAlert('Semua field kelola pesantren wajib diisi!', 'error');
      return;
    }

    try {
      await schoolService.updatePesantren(payload);
      setSchools((prev) =>
        prev.map((s) =>
          s.id === payload.id
            ? {
                ...s,
                name: payload.name,
                kode_pesantren: payload.kodePesantren,
                admin_name: payload.adminName,
                username: payload.username,
                password: payload.password,
                status: payload.status,
              }
            : s
        )
      );
      appendLog('Perbarui Data Cabang', payload.name);
      setManagingSchool(null);
      showAlert('Data Pesantren Berhasil Diperbarui!', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan';
      showAlert(`Gagal memperbarui data pesantren: ${msg}`, 'error');
    }
  };

  const handleResetPassword = (school: School) => {
    setSchools((prev) =>
      prev.map((s) =>
        s.id === school.id ? { ...s, password: 'admin123' } : s
      )
    );
    appendLog('Reset Password Admin Utama', school.name);
    setManagingSchool(null);
    showAlert(
      `Password admin utama <b>${school.name}</b> berhasil direset ke <b>admin123</b>.`,
      'success'
    );
  };

  const handleDeletePesantren = async (school: School) => {
    if (!window.confirm(`Hapus cabang ${school.name}?`)) return;
    try {
      await schoolService.deletePesantren(school.id);
      setSchools((prev) => prev.filter((s) => s.id !== school.id));
      appendLog('Hapus Cabang Pesantren', school.name);
      setManagingSchool(null);
      showAlert(`Pesantren <b>${school.name}</b> berhasil dihapus.`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan';
      showAlert(`Gagal menghapus pesantren: ${msg}`, 'error');
    }
  };

  return (
    <section id="screen-superadmin" className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Dashboard Super Admin
          </h1>
          <p className="text-sm text-slate-500">
            Pemantauan & Manajemen Pengguna Lintas Pesantren
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsAddOpen(true)}
          className="bg-[#0F2647] hover:bg-[#16325B] text-white font-medium text-sm px-4 py-2.5 rounded-xl shadow flex items-center space-x-2"
        >
          <i className="fa-solid fa-plus" />
          <span>Tambah Pesantren Baru</span>
        </button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center space-x-4">
            <div className="w-12 h-12 bg-[#0F2647]/10 text-[#0F2647] rounded-xl flex items-center justify-center text-lg shrink-0">
              <i className="fa-solid fa-school" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Total Pesantren Terdaftar
              </p>
              <h3 className="text-2xl font-extrabold text-slate-900 mt-0.5">
                {schools.length} Pesantren
              </h3>
            </div>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center space-x-4">
            <div className="w-12 h-12 bg-emerald-500/10 text-emerald-700 rounded-xl flex items-center justify-center text-lg shrink-0">
              <i className="fa-solid fa-id-card" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Total Keseluruhan Santri
              </p>
              <h3 className="text-2xl font-extrabold text-slate-900 mt-0.5">
                {globalSantriCount} Santri
              </h3>
            </div>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center space-x-4">
            <div className="w-12 h-12 bg-blue-600/10 text-blue-700 rounded-xl flex items-center justify-center text-lg shrink-0">
              <i className="fa-solid fa-wallet" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Total Perputaran Saldo Global
              </p>
              <h3 className="text-2xl font-extrabold text-slate-900 mt-0.5">
                {formatRupiah(globalBalanceTotal)}
              </h3>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-slate-800">
            Manajemen Pesantren / School
          </h3>
          <span className="text-xs text-blue-600 font-bold">
            Cabang Terdaftar
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left text-slate-600">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-100">
              <tr>
                <th className="px-6 py-3.5">Nama Pesantren</th>
                <th className="px-6 py-3.5">Admin Utama</th>
                <th className="px-6 py-3.5">Jumlah Santri</th>
                <th className="px-6 py-3.5">Status Akun</th>
                <th className="px-6 py-3.5">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <TableRowsSkeleton rows={3} cols={5} />
              ) : schools.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-6 py-4 text-center text-slate-400"
                  >
                    Belum ada cabang pesantren.
                  </td>
                </tr>
              ) : (
                schools.map((school) => {
                  const status = school.status || 'Aktif';
                  const statusClass =
                    status === 'Aktif'
                      ? 'text-emerald-600'
                      : status === 'Suspend'
                        ? 'text-rose-600'
                        : 'text-amber-600';
                  const isAlHuda = String(school.name || '')
                    .toLowerCase()
                    .includes('al huda');
                  const realSchoolCount = isAlHuda
                    ? globalSantriCount
                    : Number(school.santri_count) || 0;

                  return (
                    <tr key={school.id} className="hover:bg-slate-50/80">
                      <td className="px-6 py-4 font-bold text-slate-900">
                        {school.name}
                      </td>
                      <td className="px-6 py-4">
                        {school.admin_name || school.name}
                      </td>
                      <td className="px-6 py-4">{realSchoolCount} Santri</td>
                      <td className="px-6 py-4">
                        <span className={`text-xs font-extrabold ${statusClass}`}>
                          {status}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <button
                          type="button"
                          onClick={() => setManagingSchool(school)}
                          className="text-blue-600 hover:underline font-semibold text-xs"
                        >
                          Kelola
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <h3 className="font-bold text-slate-800">
            Log Akses & Aktivitas Sistem
          </h3>
        </div>
        <div className="max-h-[280px] overflow-y-auto">
          <table className="w-full text-sm text-left text-slate-600">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-100 sticky top-0 z-10">
              <tr>
                <th className="px-6 py-3.5">Aktivitas</th>
                <th className="px-6 py-3.5">Cabang Pesantren</th>
                <th className="px-6 py-3.5">Waktu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <TableRowsSkeleton rows={3} cols={3} />
              ) : (
                logs.slice(0, 10).map((log, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/80">
                    <td className="px-6 py-3 font-medium text-slate-700">
                      {log.activity}
                    </td>
                    <td className="px-6 py-3 text-slate-600">{log.branch}</td>
                    <td className="px-6 py-3 text-xs text-slate-400">
                      {log.time}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AddPesantrenModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onSubmit={handleAddPesantren}
      />

      <ManagePesantrenModal
        school={managingSchool}
        onClose={() => setManagingSchool(null)}
        onSave={handleSavePesantren}
        onResetPassword={handleResetPassword}
        onDelete={handleDeletePesantren}
      />
    </section>
  );
}
