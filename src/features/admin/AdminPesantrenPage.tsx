import { useCallback, useEffect, useMemo, useState } from 'react';
import { StatCardSkeleton, TableRowsSkeleton } from '@/components/ui/Skeleton';
import { DEFAULT_PAGE_SIZE, MIN_TOPUP_AMOUNT } from '@/constants';
import { useAuth } from '@/context/AuthContext';
import { kasirService, normalizeWaliItems, santriService } from '@/services';
import {
  AddSantriPayload,
  KasirUser,
  Santri,
  Transaction,
  UpdateSantriPayload,
} from '@/types';
import { formatRupiah, formatTanggal } from '@/utils/format';
import { AddKasirModal } from './components/AddKasirModal';
import { AddSantriModal } from './components/AddSantriModal';
import { EditKasirModal } from './components/EditKasirModal';
import { EditSantriModal } from './components/EditSantriModal';
import { FinancialTrendChart } from './components/FinancialTrendChart';
import { TopUpModal } from './components/TopUpModal';

const PAGE_SIZE = DEFAULT_PAGE_SIZE;

type AdminMenuKey = 'beranda' | 'santri' | 'topup' | 'kasir';
type SantriStatusFilter = 'all' | 'active' | 'blocked';
type TopUpQuickRange = 'all' | 'today' | 'week' | 'month';

const SIDEBAR_ITEMS: { key: AdminMenuKey; label: string; icon: string }[] = [
  { key: 'beranda', label: 'Beranda', icon: 'fa-house' },
  { key: 'santri', label: 'Data Santri & RFID', icon: 'fa-id-card' },
  { key: 'topup', label: 'Riwayat Top-Up', icon: 'fa-clock-rotate-left' },
  { key: 'kasir', label: 'Kelola Kasir', icon: 'fa-store' },
];

export function AdminPesantrenPage() {
  const { currentUser, showAlert } = useAuth();
  const [activeMenu, setActiveMenu] = useState<AdminMenuKey>('beranda');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const [santriList, setSantriList] = useState<Santri[]>([]);
  const [kasirList, setKasirList] = useState<KasirUser[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // State Halaman 2: Data Santri & RFID
  const [searchQuery, setSearchQuery] = useState('');
  const [santriStatusFilter, setSantriStatusFilter] =
    useState<SantriStatusFilter>('all');
  const [santriPage, setSantriPage] = useState(1);

  // State Halaman 3: Riwayat Top-Up
  const [topUpQuickRange, setTopUpQuickRange] =
    useState<TopUpQuickRange>('all');
  const [topUpFromMonth, setTopUpFromMonth] = useState('');
  const [topUpToMonth, setTopUpToMonth] = useState('');
  const [topUpPage, setTopUpPage] = useState(1);

  // Modals
  const [isAddSantriOpen, setIsAddSantriOpen] = useState(false);
  const [isAddKasirOpen, setIsAddKasirOpen] = useState(false);
  const [isTopUpOpen, setIsTopUpOpen] = useState(false);
  const [topUpSantri, setTopUpSantri] = useState<Santri | null>(null);
  const [editingSantri, setEditingSantri] = useState<Santri | null>(null);
  const [editingKasir, setEditingKasir] = useState<KasirUser | null>(null);

  const loadAll = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) setIsRefreshing(true);
    try {
      const [santris, kasirs, txList] = await Promise.all([
        santriService.getSantriList(forceRefresh),
        kasirService.getKasirList(forceRefresh),
        kasirService.getTransactionHistory(forceRefresh),
      ]);
      setSantriList(santris);
      setKasirList(kasirs);
      setTransactions(txList);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Lookup Santri by ID / NIS untuk Live Feed & Riwayat Top-Up
  const santriMap = useMemo(() => {
    const map = new Map<string, Santri>();
    for (const s of santriList) {
      map.set(String(s.id), s);
      if (s.nis) map.set(String(s.nis), s);
    }
    return map;
  }, [santriList]);

  const getSantriNameForTx = (tx: Transaction) => {
    if (!tx.santri_id) return 'Umum (Tunai)';
    const found = santriMap.get(String(tx.santri_id));
    return found
      ? found.full_name || found.name || found.nama || 'Santri'
      : `Santri #${tx.santri_id}`;
  };

  // Statistik Beranda Hari Ini
  const todayStats = useMemo(() => {
    const todayKey = new Date().toLocaleDateString('en-CA');
    let topUpTotal = 0;
    let topUpCount = 0;
    let belanjaTotal = 0;
    let belanjaRfid = 0;
    let belanjaCash = 0;

    for (const tx of transactions) {
      if (!tx.created_at) continue;
      const txKey = new Date(tx.created_at).toLocaleDateString('en-CA');
      if (txKey !== todayKey) continue;

      const amount = Number(tx.total_amount ?? tx.amount ?? 0);
      if (tx.type === 'Top-Up') {
        topUpTotal += amount;
        topUpCount += 1;
      } else {
        belanjaTotal += amount;
        if (String(tx.type || '').toLowerCase() === 'cash' || tx.payment_type === 'cash') {
          belanjaCash += amount;
        } else {
          belanjaRfid += amount;
        }
      }
    }

    return {
      topUpTotal,
      topUpCount,
      belanjaTotal,
      belanjaRfid,
      belanjaCash,
    };
  }, [transactions]);

  const activeCardsCount = useMemo(
    () =>
      santriList.filter(
        (s) => (s.status || 'Active').toLowerCase() === 'active'
      ).length,
    [santriList]
  );

  const lowBalanceSantris = useMemo(
    () =>
      santriList.filter(
        (s) => Number(s.balance ?? s.saldo ?? 0) < 10000
      ),
    [santriList]
  );

  const blockedSantris = useMemo(
    () =>
      santriList.filter(
        (s) => (s.status || 'Active').toLowerCase() !== 'active'
      ),
    [santriList]
  );

  // Filter Halaman 2: Data Santri & RFID
  const filteredSantri = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return santriList.filter((s) => {
      const isAktif = (s.status || 'Active').toLowerCase() === 'active';
      if (santriStatusFilter === 'active' && !isAktif) return false;
      if (santriStatusFilter === 'blocked' && isAktif) return false;

      if (!q) return true;
      const nama = (s.nama || s.name || s.full_name || '').toLowerCase();
      const nis = (s.nis || '').toLowerCase();
      const rfid = (s.rfid_code || s.rfid_tag || '').toLowerCase();
      return nama.includes(q) || nis.includes(q) || rfid.includes(q);
    });
  }, [santriList, searchQuery, santriStatusFilter]);

  const totalSantriPages = Math.max(
    1,
    Math.ceil(filteredSantri.length / PAGE_SIZE)
  );
  const safeSantriPage = Math.min(santriPage, totalSantriPages);
  const santriStartIdx = (safeSantriPage - 1) * PAGE_SIZE;
  const paginatedSantri = filteredSantri.slice(
    santriStartIdx,
    santriStartIdx + PAGE_SIZE
  );

  // Filter Halaman 3: Riwayat Top-Up
  const filteredTopUpList = useMemo(() => {
    const now = new Date();
    const todayKey = now.toLocaleDateString('en-CA');
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(now.getDate() - 7);

    return transactions.filter((tx) => {
      if (tx.type !== 'Top-Up') return false;
      if (!tx.created_at) return false;
      const txDate = new Date(tx.created_at);

      if (topUpQuickRange === 'today') {
        if (txDate.toLocaleDateString('en-CA') !== todayKey) return false;
      } else if (topUpQuickRange === 'week') {
        if (txDate < sevenDaysAgo) return false;
      } else if (topUpQuickRange === 'month') {
        if (
          txDate.getMonth() !== now.getMonth() ||
          txDate.getFullYear() !== now.getFullYear()
        ) {
          return false;
        }
      }

      const txMonth = `${txDate.getFullYear()}-${String(txDate.getMonth() + 1).padStart(2, '0')}`;
      if (topUpFromMonth && txMonth < topUpFromMonth) return false;
      if (topUpToMonth && txMonth > topUpToMonth) return false;

      return true;
    });
  }, [transactions, topUpQuickRange, topUpFromMonth, topUpToMonth]);

  const totalTopUpPages = Math.max(
    1,
    Math.ceil(filteredTopUpList.length / PAGE_SIZE)
  );
  const safeTopUpPage = Math.min(topUpPage, totalTopUpPages);
  const topUpStartIdx = (safeTopUpPage - 1) * PAGE_SIZE;
  const paginatedTopUp = filteredTopUpList.slice(
    topUpStartIdx,
    topUpStartIdx + PAGE_SIZE
  );

  // Handlers CRUD
  const handleAddSantri = async (payload: AddSantriPayload) => {
    try {
      await santriService.addSantri(payload);
      setIsAddSantriOpen(false);
      await loadAll(true);
      showAlert('Santri berhasil ditambahkan!', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan';
      showAlert(`Gagal menambahkan santri baru: ${msg}`, 'error');
    }
  };

  const handleEditSantri = async (payload: UpdateSantriPayload) => {
    try {
      await santriService.updateSantri(payload);
      setEditingSantri(null);
      await loadAll(true);
      showAlert(
        `Data santri <b>${payload.nama}</b> berhasil diperbarui!`,
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan';
      showAlert(`Gagal memperbarui santri: ${msg}`, 'error');
    }
  };

  const handleToggleStatus = async (santri: Santri) => {
    try {
      const newStatus = await santriService.toggleCardStatus(santri);
      await loadAll(true);
      showAlert(
        `Status kartu <b>${santri.full_name || santri.name}</b> berhasil diubah jadi ${newStatus}!`,
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan';
      showAlert(`Gagal mengubah status: ${msg}`, 'error');
    }
  };

  const handleDeleteSantri = async (santri: Santri) => {
    const nama = santri.nama || santri.name || santri.full_name || 'Santri';
    if (
      !window.confirm(`Apakah kamu yakin ingin menghapus data santri ${nama}?`)
    )
      return;
    try {
      await santriService.deleteSantri(santri.id);
      await loadAll(true);
      showAlert(
        `Santri <b>${nama}</b> berhasil dihapus dari database!`,
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan';
      showAlert(`Gagal menghapus santri: ${msg}`, 'error');
    }
  };

  const handleTopUp = async (
    santri: Santri,
    amount: number,
    method: string
  ) => {
    if (!santri || amount < MIN_TOPUP_AMOUNT) {
      showAlert(
        `Minimal top-up saldo adalah ${formatRupiah(MIN_TOPUP_AMOUNT)}!`,
        'error'
      );
      return;
    }
    try {
      await santriService.topUpSaldo(
        santri,
        amount,
        method,
        currentUser?.school_id
      );
      setIsTopUpOpen(false);
      await loadAll(true);
      showAlert(
        `Top-Up Rp ${amount.toLocaleString('id-ID')} untuk <b>${santri.full_name || santri.name}</b> Berhasil!`,
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan';
      showAlert(`Gagal Top-Up: ${msg}`, 'error');
    }
  };

  const handleAddKasir = async (payload: {
    name: string;
    canteen: string;
    username: string;
    password: string;
  }) => {
    const schoolId = Number(currentUser?.school_id);
    if (!Number.isFinite(schoolId) || schoolId <= 0) {
      showAlert(
        'Gagal mendaftarkan kasir: school_id admin tidak valid.',
        'error'
      );
      return;
    }
    try {
      await kasirService.addKasir({
        name: payload.name,
        username: payload.username,
        password: payload.password,
        school_id: schoolId,
      });
      setIsAddKasirOpen(false);
      await loadAll(true);
      showAlert(
        `Kasir baru <b>${payload.name}</b> berhasil ditambahkan!`,
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan';
      showAlert(`Gagal mendaftarkan kasir: ${msg}`, 'error');
    }
  };

  const handleEditKasir = async (
    id: number | string,
    payload: { name: string; username: string; password?: string }
  ) => {
    try {
      await kasirService.updateKasir(id, payload);
      setEditingKasir(null);
      await loadAll(true);
      showAlert(
        `Data kasir <b>${payload.name}</b> berhasil diperbarui!`,
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan';
      showAlert(`Gagal memperbarui kasir: ${msg}`, 'error');
    }
  };

  const handleDeleteKasir = async (kasir: KasirUser) => {
    const nama = kasir.name || kasir.full_name || 'Kasir';
    if (!window.confirm(`Hapus kasir ${nama}?`)) return;
    try {
      await kasirService.deleteKasir(kasir.id);
      await loadAll(true);
      showAlert(`Kasir <b>${nama}</b> berhasil dihapus!`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan';
      showAlert(`Gagal menghapus kasir: ${msg}`, 'error');
    }
  };

  const selectMenu = (menu: AdminMenuKey) => {
    setActiveMenu(menu);
    setIsMobileSidebarOpen(false);
  };

  const schoolTitle = (currentUser?.school_name || 'Pesantren').toUpperCase();
  const activeMenuTitle =
    SIDEBAR_ITEMS.find((i) => i.key === activeMenu)?.label || 'Beranda';

  const getTxDescription = (tx: Transaction) => {
    if (tx.type === 'Top-Up') {
      const items = normalizeWaliItems(tx.items);
      return items[0]?.name || tx.kasir_name || 'Admin Pesantren';
    }
    const items = normalizeWaliItems(tx.items);
    if (items.length > 0) {
      return items
        .map((i) => `${i.name || 'Item'} (x${i.qty ?? 1})`)
        .join(', ');
    }
    return tx.kasir_name || 'Kantin Pesantren';
  };

  return (
    <section
      id="screen-admin"
      className="flex flex-col lg:flex-row flex-grow w-full min-h-[calc(100vh-4rem)]"
    >
      {/* MOBILE SIDEBAR TOGGLE */}
      <div className="w-full lg:hidden flex items-center justify-between bg-[#16325B] text-white px-4 py-3 border-b border-white/10">
        <div>
          <span className="text-[10px] font-bold text-blue-200 uppercase tracking-wider block">
            SAKUIN ADMIN &bull; {schoolTitle}
          </span>
          <span className="font-bold text-white text-sm">
            {activeMenuTitle}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setIsMobileSidebarOpen((prev) => !prev)}
          className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center space-x-1.5"
        >
          <i
            className={`fa-solid ${isMobileSidebarOpen ? 'fa-xmark' : 'fa-bars'}`}
          />
          <span>Menu</span>
        </button>
      </div>

      {/* SIDEBAR KIRI: DARK NAVY FULL-HEIGHT SESUAI REFERENSI */}
      <aside
        className={`${
          isMobileSidebarOpen ? 'block' : 'hidden'
        } lg:block w-full lg:w-64 shrink-0 bg-[#16325B] text-white p-4 space-y-5 lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)]`}
      >
        <div className="px-2 pt-1 pb-4 border-b border-white/10">
          <div className="text-[10px] font-bold text-blue-200/80 tracking-wider uppercase">
            SAKUIN ADMIN
          </div>
          <p className="text-sm text-white font-extrabold mt-0.5">
            Pesantren
          </p>
        </div>

        <nav className="space-y-1.5">
          {SIDEBAR_ITEMS.map((item) => {
            const isActive = activeMenu === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => selectMenu(item.key)}
                className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition ${
                  isActive
                    ? 'bg-[#F3A81D] text-[#0D1E36] shadow-sm'
                    : 'text-blue-100/90 hover:bg-white/10 hover:text-white'
                }`}
              >
                <i className={`fa-solid ${item.icon} w-4 text-center`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* AREA KONTEN KANAN */}
      <div className="flex-1 w-full min-w-0 p-4 sm:p-6 lg:p-8 space-y-6">
        {/* ================= HALAMAN 1: BERANDA ================= */}
        {activeMenu === 'beranda' && (
          <>
            <div>
              <span className="text-xs font-bold text-blue-600 uppercase tracking-wider">
                {schoolTitle}
              </span>
              <h1 className="text-2xl font-extrabold text-slate-900">
                Beranda
              </h1>
            </div>

            {/* 4 KARTU STATISTIK UTAMA */}
            {isLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <StatCardSkeleton />
                <StatCardSkeleton />
                <StatCardSkeleton />
                <StatCardSkeleton />
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-start justify-between">
                  <div>
                    <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      TOTAL SANTRI
                    </p>
                    <h3 className="text-2xl font-extrabold text-slate-900 mt-1.5">
                      {santriList.length} Santri
                    </h3>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                    <i className="fa-solid fa-users" />
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-start justify-between">
                  <div>
                    <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      KARTU RFID AKTIF
                    </p>
                    <h3 className="text-2xl font-extrabold text-emerald-600 mt-1.5">
                      {activeCardsCount} Kartu
                    </h3>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                    <i className="fa-solid fa-id-card" />
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-start justify-between">
                  <div>
                    <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      TOP-UP HARI INI
                    </p>
                    <h3 className="text-2xl font-extrabold text-slate-900 mt-1.5">
                      {formatRupiah(todayStats.topUpTotal)}
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {todayStats.topUpCount} transaksi
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                    <i className="fa-solid fa-wallet" />
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-start justify-between">
                  <div className="min-w-0 flex-1 pr-2">
                    <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      BELANJA KANTIN HARI INI
                    </p>
                    <h3 className="text-2xl font-extrabold text-slate-900 mt-1.5">
                      {formatRupiah(todayStats.belanjaTotal)}
                    </h3>
                    <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1.5 gap-2">
                      <span>RFID: {formatRupiah(todayStats.belanjaRfid)}</span>
                      <span>Cash: {formatRupiah(todayStats.belanjaCash)}</span>
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                    <i className="fa-solid fa-store" />
                  </div>
                </div>
              </div>
            )}

            {/* BAGIAN TENGAH: 2 KOLOM (GRAFIK KIRI + 2 KARTU STATUS KANAN) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2">
                <FinancialTrendChart transactions={transactions} />
              </div>

              <div className="space-y-4">
                {/* Saldo Menipis (< Rp 10.000) */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-slate-900 text-sm">
                      Saldo Menipis (&lt; Rp 10.000)
                    </h4>
                    <span className="text-xs font-extrabold text-amber-600">
                      {lowBalanceSantris.length}
                    </span>
                  </div>

                  {lowBalanceSantris.length === 0 ? (
                    <div className="bg-emerald-50 border border-emerald-200/70 text-emerald-700 text-xs font-semibold px-3.5 py-2.5 rounded-xl">
                      Semua saldo santri aman
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 text-xs max-h-28 overflow-y-auto">
                      {lowBalanceSantris.slice(0, 3).map((s) => (
                        <div
                          key={s.id}
                          className="py-1.5 flex items-center justify-between"
                        >
                          <span className="font-semibold text-slate-800 truncate pr-2">
                            {s.full_name || s.name || s.nama}
                          </span>
                          <span className="font-bold text-rose-600 shrink-0">
                            {formatRupiah(s.balance ?? s.saldo ?? 0)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setSantriStatusFilter('all');
                      selectMenu('santri');
                    }}
                    className="text-xs font-bold text-slate-700 hover:text-blue-600 transition"
                  >
                    Lihat Selengkapnya &rarr;
                  </button>
                </div>

                {/* Status Kartu Bermasalah */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-slate-900 text-sm">
                      Status Kartu Bermasalah
                    </h4>
                    <span className="text-xs font-extrabold text-rose-600">
                      {blockedSantris.length}
                    </span>
                  </div>

                  {blockedSantris.length === 0 ? (
                    <div className="bg-emerald-50 border border-emerald-200/70 text-emerald-700 text-xs font-semibold px-3.5 py-2.5 rounded-xl">
                      Semua kartu RFID aktif &amp; terdaftar
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 text-xs max-h-28 overflow-y-auto">
                      {blockedSantris.slice(0, 3).map((s) => (
                        <div
                          key={s.id}
                          className="py-1.5 flex items-center justify-between"
                        >
                          <span className="font-semibold text-slate-800 truncate pr-2">
                            {s.full_name || s.name || s.nama}
                          </span>
                          <span className="font-bold text-rose-600 shrink-0">
                            Terblokir
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setSantriStatusFilter('blocked');
                      setSantriPage(1);
                      selectMenu('santri');
                    }}
                    className="text-xs font-bold text-slate-700 hover:text-blue-600 transition"
                  >
                    Lihat Selengkapnya &rarr;
                  </button>
                </div>
              </div>
            </div>

            {/* BAGIAN BAWAH: LIVE FEED AKTIVITAS TERBARU */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-900 text-base">
                    Live Feed Aktivitas Terbaru
                  </h3>
                  <p className="text-xs text-slate-500">
                    Transaksi Top-Up dan Belanja Kantin terbaru
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => loadAll(true)}
                  disabled={isRefreshing}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center space-x-1.5 transition"
                >
                  <i
                    className={`fa-solid fa-rotate ${isRefreshing ? 'fa-spin' : ''}`}
                  />
                  <span>Refresh</span>
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left text-slate-600">
                  <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-100">
                    <tr>
                      <th className="px-6 py-3.5">TANGGAL &amp; JAM</th>
                      <th className="px-6 py-3.5">NAMA SANTRI</th>
                      <th className="px-6 py-3.5">KANTIN / KETERANGAN</th>
                      <th className="px-6 py-3.5">METODE BAYAR</th>
                      <th className="px-6 py-3.5">NOMINAL</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {isLoading ? (
                      <TableRowsSkeleton rows={5} cols={5} />
                    ) : transactions.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-6 py-6 text-center text-slate-400 text-xs"
                        >
                          Belum ada aktivitas transaksi.
                        </td>
                      </tr>
                    ) : (
                      transactions.slice(0, 10).map((tx, idx) => {
                        const isTopUp = tx.type === 'Top-Up';
                        const isCash =
                          !isTopUp &&
                          (String(tx.type || '').toLowerCase() === 'cash' ||
                            tx.payment_type === 'cash');
                        const methodLabel = isTopUp
                          ? 'Top-Up'
                          : isCash
                            ? 'Cash'
                            : 'RFID';
                        const methodBadge = isTopUp
                          ? 'bg-emerald-100 text-emerald-700'
                          : isCash
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-blue-100 text-blue-700';

                        return (
                          <tr
                            key={tx.id ?? idx}
                            className="hover:bg-slate-50/80"
                          >
                            <td className="px-6 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                              {formatTanggal(tx.created_at, true)}
                            </td>
                            <td className="px-6 py-3.5 font-bold text-slate-900">
                              {getSantriNameForTx(tx)}
                            </td>
                            <td className="px-6 py-3.5 text-xs text-slate-600 max-w-xs truncate">
                              {getTxDescription(tx)}
                            </td>
                            <td className="px-6 py-3.5">
                              <span
                                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${methodBadge}`}
                              >
                                {methodLabel}
                              </span>
                            </td>
                            <td
                              className={`px-6 py-3.5 font-bold whitespace-nowrap ${
                                isTopUp ? 'text-emerald-600' : 'text-slate-900'
                              }`}
                            >
                              {isTopUp ? '+' : '-'}{' '}
                              {formatRupiah(tx.total_amount ?? tx.amount ?? 0)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {/* ================= HALAMAN 2: DATA SANTRI & RFID ================= */}
        {activeMenu === 'santri' && (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs font-bold text-blue-600 uppercase tracking-wider">
                  {schoolTitle}
                </span>
                <h1 className="text-2xl font-extrabold text-slate-900">
                  Data Santri &amp; RFID
                </h1>
              </div>
              <button
                type="button"
                onClick={() => setIsAddSantriOpen(true)}
                className="bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-sm flex items-center space-x-2 self-start sm:self-auto transition"
              >
                <i className="fa-solid fa-plus" />
                <span>Tambah Santri Baru</span>
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-3 text-slate-400 text-xs" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setSantriPage(1);
                    }}
                    placeholder="Cari nama, NIS, atau RFID..."
                    className="w-full bg-slate-50 border border-slate-200 text-xs rounded-xl pl-9 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div className="flex items-center space-x-1.5">
                  {(
                    [
                      { key: 'all', label: 'Semua' },
                      { key: 'active', label: 'RFID Aktif' },
                      { key: 'blocked', label: 'Terblokir' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => {
                        setSantriStatusFilter(tab.key);
                        setSantriPage(1);
                      }}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                        santriStatusFilter === tab.key
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left text-slate-600">
                  <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-100">
                    <tr>
                      <th className="px-6 py-3.5">SANTRI &amp; NIS</th>
                      <th className="px-6 py-3.5">ID RFID</th>
                      <th className="px-6 py-3.5">WALI</th>
                      <th className="px-6 py-3.5">SALDO</th>
                      <th className="px-6 py-3.5">STATUS</th>
                      <th className="px-6 py-3.5">AKSI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {isLoading ? (
                      <TableRowsSkeleton rows={5} cols={6} />
                    ) : paginatedSantri.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-6 py-6 text-center text-slate-400"
                        >
                          Tidak ada data santri yang cocok.
                        </td>
                      </tr>
                    ) : (
                      paginatedSantri.map((santri) => {
                        const nama =
                          santri.nama ||
                          santri.name ||
                          santri.full_name ||
                          'Santri';
                        const rfid =
                          santri.rfid_tag ||
                          santri.rfid_code ||
                          santri.rfid ||
                          '-';
                        const isAktif =
                          (santri.status || 'Active').toLowerCase() ===
                          'active';

                        return (
                          <tr key={santri.id} className="hover:bg-slate-50/80">
                            <td className="px-6 py-4">
                              <div className="font-bold text-slate-900">
                                {nama}
                              </div>
                              <div className="text-xs text-slate-400">
                                NIS: {santri.nis || '-'} | Kelas{' '}
                                {santri.kelas || '-'}
                              </div>
                            </td>
                            <td className="px-6 py-4 font-mono text-xs text-blue-600 font-bold">
                              {rfid}
                            </td>
                            <td className="px-6 py-4">
                              {santri.parent_name || '-'}
                            </td>
                            <td className="px-6 py-4 font-bold text-slate-900 whitespace-nowrap">
                              {formatRupiah(
                                santri.balance ?? santri.saldo ?? 0
                              )}
                            </td>
                            <td className="px-6 py-4">
                              <span
                                className={`text-xs font-extrabold ${
                                  isAktif ? 'text-emerald-600' : 'text-rose-600'
                                }`}
                              >
                                {isAktif ? 'Active' : 'Terblokir'}
                              </span>
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex items-center space-x-2">
                                <button
                                  type="button"
                                  onClick={() => handleToggleStatus(santri)}
                                  className={`text-xs font-semibold px-2.5 py-1 rounded-xl border ${
                                    isAktif
                                      ? 'border-amber-300 text-amber-700 hover:bg-amber-50'
                                      : 'border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                                  }`}
                                >
                                  {isAktif ? 'Blokir' : 'Aktifkan'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setTopUpSantri(santri);
                                    setIsTopUpOpen(true);
                                  }}
                                  className="text-xs font-semibold px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 whitespace-nowrap"
                                >
                                  + TopUp
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingSantri(santri)}
                                  className="text-blue-600 hover:text-blue-800 p-1"
                                  title="Edit Santri"
                                >
                                  <i className="fa-solid fa-pen-to-square" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSantri(santri)}
                                  className="text-rose-600 hover:text-rose-800 p-1"
                                  title="Hapus Santri"
                                >
                                  <i className="fa-solid fa-trash" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {filteredSantri.length > 0 && (
                <div className="px-6 py-3 border-t border-slate-100 flex items-center justify-between bg-slate-50/50 text-xs text-slate-500">
                  <span>
                    Menampilkan <b>{santriStartIdx + 1}</b> -{' '}
                    <b>
                      {Math.min(
                        santriStartIdx + PAGE_SIZE,
                        filteredSantri.length
                      )}
                    </b>{' '}
                    dari <b>{filteredSantri.length}</b> Santri
                  </span>
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      disabled={safeSantriPage === 1}
                      onClick={() =>
                        setSantriPage((p) => Math.max(1, p - 1))
                      }
                      className={
                        safeSantriPage === 1
                          ? 'opacity-40 cursor-not-allowed px-3 py-1 bg-white border rounded-lg'
                          : 'px-3 py-1 bg-white border rounded-lg hover:bg-slate-100 font-bold'
                      }
                    >
                      &laquo; Prev
                    </button>
                    <span className="font-bold text-slate-700">
                      Hal {safeSantriPage} / {totalSantriPages}
                    </span>
                    <button
                      type="button"
                      disabled={safeSantriPage >= totalSantriPages}
                      onClick={() =>
                        setSantriPage((p) => Math.min(totalSantriPages, p + 1))
                      }
                      className={
                        safeSantriPage >= totalSantriPages
                          ? 'opacity-40 cursor-not-allowed px-3 py-1 bg-white border rounded-lg'
                          : 'px-3 py-1 bg-white border rounded-lg hover:bg-slate-100 font-bold'
                      }
                    >
                      Next &raquo;
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* ================= HALAMAN 3: RIWAYAT TOP-UP ================= */}
        {activeMenu === 'topup' && (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs font-bold text-blue-600 uppercase tracking-wider">
                  {schoolTitle}
                </span>
                <h1 className="text-2xl font-extrabold text-slate-900">
                  Riwayat Top-Up
                </h1>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTopUpSantri(null);
                  setIsTopUpOpen(true);
                }}
                className="bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-sm flex items-center space-x-2 self-start sm:self-auto transition"
              >
                <i className="fa-solid fa-plus" />
                <span>Top-Up Saldo Santri</span>
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { key: 'all', label: 'Semua' },
                      { key: 'today', label: 'Hari Ini' },
                      { key: 'week', label: 'Minggu Ini' },
                      { key: 'month', label: 'Bulan Ini' },
                    ] as const
                  ).map((btn) => (
                    <button
                      key={btn.key}
                      type="button"
                      onClick={() => {
                        setTopUpQuickRange(btn.key);
                        setTopUpPage(1);
                      }}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                        topUpQuickRange === btn.key
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <div className="flex items-center space-x-1.5">
                    <span className="text-slate-500 font-semibold">
                      Dari Bulan
                    </span>
                    <input
                      type="month"
                      value={topUpFromMonth}
                      onChange={(e) => {
                        setTopUpFromMonth(e.target.value);
                        setTopUpPage(1);
                      }}
                      className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-700"
                    />
                  </div>
                  <div className="flex items-center space-x-1.5">
                    <span className="text-slate-500 font-semibold">
                      Sampai Bulan
                    </span>
                    <input
                      type="month"
                      value={topUpToMonth}
                      onChange={(e) => {
                        setTopUpToMonth(e.target.value);
                        setTopUpPage(1);
                      }}
                      className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-700"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTopUpQuickRange('all');
                      setTopUpFromMonth('');
                      setTopUpToMonth('');
                      setTopUpPage(1);
                    }}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 font-bold text-slate-600"
                  >
                    Reset
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left text-slate-600">
                  <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-100">
                    <tr>
                      <th className="px-6 py-3.5">TANGGAL &amp; WAKTU</th>
                      <th className="px-6 py-3.5">NAMA SANTRI</th>
                      <th className="px-6 py-3.5">NOMINAL</th>
                      <th className="px-6 py-3.5">ADMIN / KETERANGAN</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {isLoading ? (
                      <TableRowsSkeleton rows={5} cols={4} />
                    ) : paginatedTopUp.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-6 py-6 text-center text-slate-400"
                        >
                          Belum ada riwayat top-up pada periode ini.
                        </td>
                      </tr>
                    ) : (
                      paginatedTopUp.map((tx, idx) => (
                        <tr key={tx.id ?? idx} className="hover:bg-slate-50/80">
                          <td className="px-6 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                            {formatTanggal(tx.created_at, true)}
                          </td>
                          <td className="px-6 py-3.5 font-bold text-slate-900">
                            {getSantriNameForTx(tx)}
                          </td>
                          <td className="px-6 py-3.5 font-extrabold text-emerald-600 whitespace-nowrap">
                            {formatRupiah(tx.total_amount ?? tx.amount ?? 0)}
                          </td>
                          <td className="px-6 py-3.5 text-xs text-slate-600">
                            {getTxDescription(tx)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {filteredTopUpList.length > 0 && (
                <div className="px-6 py-3 border-t border-slate-100 flex items-center justify-between bg-slate-50/50 text-xs text-slate-500">
                  <span>
                    Menampilkan <b>{topUpStartIdx + 1}</b> -{' '}
                    <b>
                      {Math.min(
                        topUpStartIdx + PAGE_SIZE,
                        filteredTopUpList.length
                      )}
                    </b>{' '}
                    dari <b>{filteredTopUpList.length}</b> Top-Up
                  </span>
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      disabled={safeTopUpPage === 1}
                      onClick={() => setTopUpPage((p) => Math.max(1, p - 1))}
                      className={
                        safeTopUpPage === 1
                          ? 'opacity-40 cursor-not-allowed px-3 py-1 bg-white border rounded-lg'
                          : 'px-3 py-1 bg-white border rounded-lg hover:bg-slate-100 font-bold'
                      }
                    >
                      &larr; Prev
                    </button>
                    <span className="font-bold text-slate-700">
                      Hal {safeTopUpPage} / {totalTopUpPages}
                    </span>
                    <button
                      type="button"
                      disabled={safeTopUpPage >= totalTopUpPages}
                      onClick={() =>
                        setTopUpPage((p) => Math.min(totalTopUpPages, p + 1))
                      }
                      className={
                        safeTopUpPage >= totalTopUpPages
                          ? 'opacity-40 cursor-not-allowed px-3 py-1 bg-white border rounded-lg'
                          : 'px-3 py-1 bg-white border rounded-lg hover:bg-slate-100 font-bold'
                      }
                    >
                      Next &rarr;
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* ================= HALAMAN 4: KELOLA KASIR ================= */}
        {activeMenu === 'kasir' && (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs font-bold text-blue-600 uppercase tracking-wider">
                  {schoolTitle}
                </span>
                <h1 className="text-2xl font-extrabold text-slate-900">
                  Kelola Kasir
                </h1>
              </div>
              <button
                type="button"
                onClick={() => setIsAddKasirOpen(true)}
                className="bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-sm flex items-center space-x-2 self-start sm:self-auto transition"
              >
                <i className="fa-solid fa-plus" />
                <span>Tambah Kasir / Kantin</span>
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left text-slate-600">
                  <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-100">
                    <tr>
                      <th className="px-6 py-3.5">NAMA KASIR</th>
                      <th className="px-6 py-3.5">USERNAME LOGIN</th>
                      <th className="px-6 py-3.5">STATUS AKUN</th>
                      <th className="px-6 py-3.5">AKSI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {isLoading ? (
                      <TableRowsSkeleton rows={3} cols={4} />
                    ) : kasirList.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-6 py-6 text-center text-slate-400"
                        >
                          Belum ada kasir terdaftar.
                        </td>
                      </tr>
                    ) : (
                      kasirList.map((kasir) => {
                        const nama = kasir.name || kasir.full_name || 'Kasir';
                        const username =
                          kasir.username || kasir.user_name || '-';
                        return (
                          <tr key={kasir.id} className="hover:bg-slate-50/80">
                            <td className="px-6 py-4 font-bold text-slate-900">
                              {nama}
                            </td>
                            <td className="px-6 py-4 font-mono text-xs text-blue-600 font-semibold">
                              {username}
                            </td>
                            <td className="px-6 py-4">
                              <span className="text-emerald-600 text-xs font-extrabold">
                                Aktif
                              </span>
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex items-center space-x-3">
                                <button
                                  type="button"
                                  onClick={() => setEditingKasir(kasir)}
                                  className="text-blue-600 hover:text-blue-800 p-1"
                                  title="Edit Kasir"
                                >
                                  <i className="fa-solid fa-pen-to-square" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteKasir(kasir)}
                                  className="text-rose-600 hover:text-rose-800 p-1"
                                  title="Hapus Kasir"
                                >
                                  <i className="fa-solid fa-trash" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>

      {/* MODALS */}
      <AddSantriModal
        isOpen={isAddSantriOpen}
        onClose={() => setIsAddSantriOpen(false)}
        onSubmit={handleAddSantri}
      />
      <EditSantriModal
        santri={editingSantri}
        onClose={() => setEditingSantri(null)}
        onSubmit={handleEditSantri}
      />
      <TopUpModal
        isOpen={isTopUpOpen}
        santriList={santriList}
        initialSantri={topUpSantri}
        onClose={() => setIsTopUpOpen(false)}
        onSubmit={handleTopUp}
      />
      <AddKasirModal
        isOpen={isAddKasirOpen}
        onClose={() => setIsAddKasirOpen(false)}
        onSubmit={handleAddKasir}
      />
      <EditKasirModal
        kasir={editingKasir}
        onClose={() => setEditingKasir(null)}
        onSubmit={handleEditKasir}
      />
    </section>
  );
}
