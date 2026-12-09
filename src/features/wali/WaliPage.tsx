import { useCallback, useEffect, useMemo, useState } from 'react';
import { WaliDashboardSkeleton } from '@/components/ui/Skeleton';
import { DEFAULT_PAGE_SIZE, WALI_AUTO_REFRESH_MS } from '@/constants';
import { useAuth } from '@/context/AuthContext';
import { normalizeWaliItems, schoolService, waliService } from '@/services';
import { Santri, School, Transaction } from '@/types';
import { formatRupiah, formatTanggal } from '@/utils/format';
import { TransactionDetailModal } from './components/TransactionDetailModal';

const PAGE_SIZE = DEFAULT_PAGE_SIZE;

export function WaliPage() {
  const { currentUser, waliChildren: initialChildren } = useAuth();
  const [children, setChildren] = useState<Santri[]>(initialChildren);
  const [schools, setSchools] = useState<School[]>([]);
  const [activeChildIndex, setActiveChildIndex] = useState(0);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [filterRange, setFilterRange] = useState<'all' | 'week' | 'month'>(
    'all'
  );
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadWaliData = useCallback(
    async (forceRefresh = false) => {
      try {
        const currentPhone = String(
          currentUser?.phone || currentUser?.username || ''
        ).trim();

        let resolvedChildren =
          initialChildren.length > 0 ? initialChildren : children;
        if (!resolvedChildren.length && currentPhone) {
          resolvedChildren = await waliService.getChildrenByParentPhone(
            currentPhone,
            forceRefresh
          );
        }

        const normalized = resolvedChildren.filter(
          (child) =>
            String(child.parent_phone || '').trim() === currentPhone ||
            String(child.parent_phone || '').trim() ===
              String(currentUser?.username || '').trim()
        );

        setChildren(normalized);

        if (normalized.length > 0) {
          const active = normalized[activeChildIndex] || normalized[0];
          const [txs, fetchedSchools] = await Promise.all([
            waliService.getChildTransactions(
              String(active.id),
              String(active.nis || ''),
              forceRefresh
            ),
            schoolService.getSchools(forceRefresh),
          ]);
          setTransactions(txs);
          setSchools(fetchedSchools);
        }
      } finally {
        setIsLoading(false);
      }
    },
    [
      currentUser?.phone,
      currentUser?.username,
      initialChildren,
      activeChildIndex,
    ]
  );

  useEffect(() => {
    loadWaliData();
    const timer = setInterval(() => loadWaliData(true), WALI_AUTO_REFRESH_MS);
    return () => clearInterval(timer);
  }, [loadWaliData]);

  const schoolLookup = useMemo(() => {
    return schools.reduce<Record<string, string>>((acc, school) => {
      acc[String(school.id)] = school.name || 'Pesantren';
      return acc;
    }, {});
  }, [schools]);

  const filteredTransactions = useMemo(() => {
    const now = new Date();
    if (filterRange === 'week') {
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(now.getDate() - 7);
      return transactions.filter(
        (tx) => new Date(tx.created_at) >= sevenDaysAgo
      );
    }
    if (filterRange === 'month') {
      return transactions.filter((tx) => {
        const txDate = new Date(tx.created_at);
        return (
          txDate.getMonth() === now.getMonth() &&
          txDate.getFullYear() === now.getFullYear()
        );
      });
    }
    return transactions;
  }, [transactions, filterRange]);

  const totalItems = filteredTransactions.length;
  const totalPages = Math.ceil(totalItems / PAGE_SIZE) || 1;
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedList = filteredTransactions.slice(
    startIndex,
    startIndex + PAGE_SIZE
  );

  if (isLoading) {
    return (
      <section id="screen-wali">
        <WaliDashboardSkeleton />
      </section>
    );
  }

  if (children.length === 0) {
    return (
      <section id="screen-wali">
        <div className="max-w-xl mx-auto bg-white border border-slate-200 rounded-3xl p-8 text-center shadow-sm">
          <div className="text-3xl text-slate-300 mb-3">
            <i className="fa-solid fa-user-group" />
          </div>
          <h3 className="font-bold text-slate-800 text-lg mb-2">
            Data santri belum tersedia
          </h3>
          <p className="text-sm text-slate-500">
            Belum ada santri yang terhubung dengan akun wali ini.
          </p>
        </div>
      </section>
    );
  }

  const activeChild = children[activeChildIndex] || children[0];

  return (
    <section id="screen-wali">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-extrabold text-blue-600 uppercase tracking-wider">
              Portal Orang Tua
            </span>
            <h2 className="text-xl font-black text-slate-900 mt-1">
              Selamat Datang, {currentUser?.name}
            </h2>
            <p className="text-xs text-slate-400">
              Pantau transaksi pengeluaran & saldo santri secara real-time
            </p>
          </div>

          {children.length > 1 && (
            <div className="bg-slate-50 p-1.5 rounded-2xl border border-slate-200 flex flex-wrap gap-1">
              {children.map((child, idx) => {
                const schoolName =
                  schoolLookup[String(child.school_id)] || 'Pesantren';
                const isActive = idx === activeChildIndex;
                return (
                  <button
                    key={child.id}
                    type="button"
                    onClick={() => {
                      setActiveChildIndex(idx);
                      setCurrentPage(1);
                    }}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                      isActive
                        ? 'bg-blue-600 text-white shadow-md'
                        : 'text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    [ {child.full_name || child.name} — {schoolName} ]
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-gradient-to-br from-[#0F2647] to-[#1D4ED8] p-6 rounded-3xl text-white shadow-lg shadow-blue-900/15 flex flex-col justify-between">
            <div>
              <div className="text-[11px] text-blue-200 uppercase tracking-wider font-bold">
                Sisa Saldo SAKUIN
              </div>
              <div className="text-3xl font-black mt-2 tracking-tight">
                {formatRupiah(activeChild.balance || 0)}
              </div>
            </div>
            <div className="pt-4 border-t border-white/15 text-xs flex justify-between text-blue-100 mt-4">
              <span>
                Status:{' '}
                <b className="capitalize text-white">
                  {activeChild.status || 'Active'}
                </b>
              </span>
              <span>
                RFID:{' '}
                <b className="font-mono text-white">
                  {activeChild.rfid_code || '-'}
                </b>
              </span>
            </div>
          </div>

          <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm md:col-span-2 flex flex-col justify-between">
            <h4 className="font-bold text-[11px] uppercase tracking-wider text-slate-400 mb-3">
              Informasi Santri Terpilih
            </h4>
            <div className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <div>
                <span className="text-slate-400 block text-[11px] font-semibold uppercase tracking-wide">
                  Nama Lengkap
                </span>
                <span className="font-bold text-slate-900 mt-0.5 block">
                  {activeChild.full_name || activeChild.name}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px] font-semibold uppercase tracking-wide">
                  NIS
                </span>
                <span className="font-bold text-slate-900 font-mono mt-0.5 block">
                  {activeChild.nis || '-'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px] font-semibold uppercase tracking-wide">
                  Kelas
                </span>
                <span className="font-bold text-slate-900 mt-0.5 block">
                  {activeChild.kelas || '-'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px] font-semibold uppercase tracking-wide">
                  Wali Santri
                </span>
                <span className="font-bold text-slate-900 mt-0.5 block">
                  {activeChild.parent_name || '-'}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 pb-3 gap-3">
            <div>
              <h3 className="font-bold text-slate-900 text-base flex items-center">
                <i className="fa-solid fa-receipt text-blue-600 mr-2" /> Rincian
                Transaksi & Struk Belanja
              </h3>
              <p className="text-xs text-slate-400">
                Laporan pembelian barang, jam transaksi, dan kasir bertugas
              </p>
            </div>

            <div className="bg-slate-100 p-1 rounded-2xl flex space-x-1 shrink-0 self-start sm:self-auto">
              {(
                [
                  { key: 'all', label: 'Semua' },
                  { key: 'week', label: '7 Hari Ini' },
                  { key: 'month', label: 'Bulan Ini' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setFilterRange(tab.key);
                    setCurrentPage(1);
                  }}
                  className={`px-3 py-1 rounded-xl text-xs font-bold transition ${
                    filterRange === tab.key
                      ? 'bg-white text-blue-600 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {paginatedList.length === 0 ? (
              <div className="text-center py-10 text-slate-400 text-xs">
                Tidak ada riwayat transaksi pada rentang waktu ini.
              </div>
            ) : (
              paginatedList.map((tx, idx) => {
                const isTopUp = tx.type === 'Top-Up';
                const items = normalizeWaliItems(tx.items);

                return (
                  <div
                    key={tx.id ?? idx}
                    onClick={() => setSelectedTx(tx)}
                    className="py-4 first:pt-1 last:pb-1 transition hover:bg-slate-50/70 -mx-2 px-2 rounded-2xl cursor-pointer"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-2 gap-1">
                      <div className="flex items-center space-x-2.5">
                        <span
                          className={`text-xs font-extrabold ${
                            isTopUp ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {isTopUp ? '+ TOP-UP SALDO' : '- BELANJA KANTIN'}
                        </span>
                        <span className="text-xs text-slate-500">
                          Kasir:{' '}
                          <b className="text-slate-700">
                            {tx.kasir_name || 'Kantin'}
                          </b>
                        </span>
                      </div>
                      <div className="text-[11px] font-medium text-slate-400">
                        <i className="fa-regular fa-clock mr-1" />
                        {formatTanggal(tx.created_at, true)}
                      </div>
                    </div>

                    <div className="flex justify-between items-end gap-4">
                      <div className="space-y-1 flex-1 min-w-0">
                        {items.length > 0 ? (
                          items.map((item, itemIdx) => {
                            const itemName =
                              item.name ||
                              item.product_name ||
                              item.item_name ||
                              'Item';
                            const qty = Number(item.qty ?? item.quantity ?? 1);
                            const validQty =
                              Number.isFinite(qty) && qty > 0 ? qty : 1;
                            const price = Number(
                              item.price ?? item.subtotal ?? item.total ?? 0
                            );
                            const subtotal = price * validQty;

                            return (
                              <div
                                key={itemIdx}
                                className="flex items-center justify-between text-xs text-slate-600"
                              >
                                <span className="truncate pr-3">
                                  <span className="font-bold text-blue-600 mr-1.5">
                                    {validQty}x
                                  </span>
                                  <span className="font-medium text-slate-800">
                                    {itemName}
                                  </span>
                                </span>
                                <span className="font-semibold text-slate-700 shrink-0">
                                  {formatRupiah(subtotal)}
                                </span>
                              </div>
                            );
                          })
                        ) : (
                          <div className="text-xs text-slate-400">
                            Rincian item tidak tersedia
                          </div>
                        )}
                      </div>
                      <div className="text-right pl-4 shrink-0">
                        <div className="text-[10px] text-slate-400 uppercase font-bold tracking-wide">
                          Total
                        </div>
                        <div
                          className={`text-base font-black ${
                            isTopUp ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {isTopUp ? '+' : '-'}{' '}
                          {formatRupiah(tx.total_amount || 0)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {totalItems > 0 && (
            <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
              <div>
                Menampilkan{' '}
                <b>
                  {startIndex + 1} -{' '}
                  {Math.min(startIndex + PAGE_SIZE, totalItems)}
                </b>{' '}
                dari <b>{totalItems}</b> transaksi
              </div>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  disabled={safePage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className={
                    safePage === 1
                      ? 'px-3 py-1.5 rounded-xl border border-slate-200 opacity-40 cursor-not-allowed'
                      : 'px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 font-semibold text-slate-700'
                  }
                >
                  <i className="fa-solid fa-chevron-left mr-1" /> Prev
                </button>
                <span className="font-bold text-slate-800 px-2">
                  Halaman {safePage} dari {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  className={
                    safePage >= totalPages
                      ? 'px-3 py-1.5 rounded-xl border border-slate-200 opacity-40 cursor-not-allowed'
                      : 'px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 font-semibold text-slate-700'
                  }
                >
                  Next <i className="fa-solid fa-chevron-right ml-1" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <TransactionDetailModal
        transaction={selectedTx}
        onClose={() => setSelectedTx(null)}
      />
    </section>
  );
}
