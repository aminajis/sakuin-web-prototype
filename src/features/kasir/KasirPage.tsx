import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import {
  ProductGridSkeleton,
  TableRowsSkeleton,
} from '@/components/ui/Skeleton';
import { supabaseClient } from '@/config/supabase';
import {
  DEFAULT_PAGE_SIZE,
  KASIR_PRODUCTS_PER_PAGE,
  MIN_KASIR_CHECKOUT_AMOUNT,
  PRODUCT_CATEGORIES,
} from '@/constants';
import { useAuth } from '@/context/AuthContext';
import { kasirService, santriService } from '@/services';
import {
  CartItem,
  PaymentMethod,
  Product,
  ProductCategory,
  ProductPayload,
  Santri,
  Transaction,
} from '@/types';
import { formatRupiah } from '@/utils/format';
import { AddProductModal } from './components/AddProductModal';
import { EditProductModal } from './components/EditProductModal';
import { ReceiptData, ReceiptModal } from './components/ReceiptModal';

const PRODUCTS_PER_PAGE = KASIR_PRODUCTS_PER_PAGE;
const HISTORY_PER_PAGE = DEFAULT_PAGE_SIZE;
const CATEGORIES = PRODUCT_CATEGORIES;
const CART_DEBOUNCE_MS = 220;

export function KasirPage() {
  const { currentUser, alert, showAlert } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [santriList, setSantriList] = useState<Santri[]>([]);
  const [history, setHistory] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  const [rfidInput, setRfidInput] = useState('');
  const [activeSantri, setActiveSantri] = useState<Santri | null>(null);

  const [productSearch, setProductSearch] = useState('');
  const [activeCategory, setActiveCategory] =
    useState<ProductCategory>('Semua');
  const [currentPage, setCurrentPage] = useState(1);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('rfid');
  const [cashReceivedInput, setCashReceivedInput] = useState('');

  const [historyQuickRange, setHistoryQuickRange] = useState<
    'all' | 'today' | 'week'
  >('all');
  const [historyFromDate, setHistoryFromDate] = useState('');
  const [historyToDate, setHistoryToDate] = useState('');
  const [historyPage, setHistoryPage] = useState(1);

  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null);
  const [pendingReceipt, setPendingReceipt] = useState<ReceiptData | null>(
    null
  );
  const [confirmRemoveItem, setConfirmRemoveItem] = useState<CartItem | null>(
    null
  );

  // Anti double-click lock untuk tombol keranjang (~220ms)
  const lastCartActionRef = useRef<number>(0);
  const isProcessingScanRef = useRef<boolean>(false);
  const scanRequestSeqRef = useRef<number>(0);
  const prevAlertRef = useRef(alert);

  const loadData = useCallback(async (forceRefresh = false) => {
    try {
      const [prods, santris, txHistory] = await Promise.all([
        kasirService.getProducts(forceRefresh),
        santriService.getSantriList(forceRefresh),
        kasirService.getTransactionHistory(forceRefresh),
      ]);
      setProducts(prods);
      setSantriList(santris);
      setHistory(txHistory);
    } catch (err) {
      console.error('Gagal memuat data kasir:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Tampilkan Nota Digital hanya SETELAH notifikasi sukses ditutup agar tidak bertumpuk
  useEffect(() => {
    if (prevAlertRef.current && !alert && pendingReceipt) {
      setReceiptData(pendingReceipt);
      setPendingReceipt(null);
    }
    prevAlertRef.current = alert;
  }, [alert, pendingReceipt]);

  // Tahap 1 RFID: Identifikasi & Validasi Santri (TANPA auto-bayar)
  const identifySantriByRfid = useCallback(
    async (rawCode: string, fromHardware = false) => {
      const requestSeq = ++scanRequestSeqRef.current;
      const code = rawCode.trim();
      if (!code) {
        setActiveSantri(null);
        return;
      }

      if (fromHardware) {
        setPaymentMethod('rfid');
        setRfidInput(code);
      }

      // 1. Cek exact match RFID / NIS langsung dari Supabase
      let santri = await kasirService.findSantriFreshByScan(code);
      if (requestSeq !== scanRequestSeqRef.current) return;

      // 2. Fallback pencarian lokal saat mengetik manual (prioritas: exact -> startsWith -> includes)
      if (!santri && !fromHardware) {
        const q = code.toLowerCase();
        const getName = (s: Santri) =>
          (s.full_name || s.name || s.nama || '').toLowerCase();

        const exactMatch = santriList.find(
          (s) =>
            (s.rfid_code || '').toLowerCase() === q ||
            (s.rfid_tag || '').toLowerCase() === q ||
            (s.nis || '').toLowerCase() === q ||
            getName(s) === q
        );

        const startsWithMatch =
          !exactMatch && q.length >= 2
            ? santriList.find(
                (s) =>
                  getName(s).startsWith(q) ||
                  (s.nis || '').toLowerCase().startsWith(q)
              )
            : undefined;

        const includesMatch =
          !exactMatch && !startsWithMatch && q.length >= 2
            ? santriList.find((s) => getName(s).includes(q))
            : undefined;

        const localMatch = exactMatch || startsWithMatch || includesMatch;
        if (localMatch) {
          const fresh = await santriService.getSantriById(localMatch.id);
          if (requestSeq !== scanRequestSeqRef.current) return;
          santri = fresh
            ? {
                ...localMatch,
                ...fresh,
                saldo: Number(fresh.saldo ?? fresh.balance ?? 0),
                balance: Number(fresh.saldo ?? fresh.balance ?? 0),
              }
            : localMatch;
        }
      }

      if (requestSeq !== scanRequestSeqRef.current) return;

      if (!santri) {
        setActiveSantri(null);
        if (fromHardware) {
          showAlert(
            `Kartu RFID <b>${code}</b> tidak terdaftar di sistem!`,
            'error'
          );
        }
        return;
      }

      const status = (santri.status || 'Active').toLowerCase();
      if (status !== 'active') {
        if (fromHardware) {
          setActiveSantri(null);
          showAlert(
            `Kartu santri <b>${santri.full_name || santri.name}</b> sedang diblokir!`,
            'error'
          );
          return;
        }
        // Saat mengetik manual, tampilkan status terblokir di kartu tanpa popup mengganggu tiap ketikan
        setActiveSantri(santri);
        return;
      }

      setActiveSantri(santri);
      if (fromHardware) {
        setPaymentMethod('rfid');
        showAlert(
          `Kartu Terbaca: <b>${santri.full_name || santri.name}</b> berhasil dipilih!`,
          'success'
        );
      }
    },
    [santriList, showAlert]
  );

  // Listener ESP32: Supabase Realtime + Fallback Polling setiap 1,5 detik
  useEffect(() => {
    const processIncomingCode = async (code: string | null | undefined) => {
      const trimmed = String(code || '').trim();
      if (!trimmed || isProcessingScanRef.current) return;

      isProcessingScanRef.current = true;
      try {
        await kasirService.clearRfidScan();
        await identifySantriByRfid(trimmed, true);
      } finally {
        isProcessingScanRef.current = false;
      }
    };

    const channel = supabaseClient
      .channel('rfid-scans-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'rfid_scans',
          filter: 'id=eq.1',
        },
        (payload) => {
          const nextCode = (payload.new as { rfid_code?: string })?.rfid_code;
          if (nextCode) {
            processIncomingCode(nextCode);
          }
        }
      )
      .subscribe();

    const pollInterval = setInterval(async () => {
      if (isProcessingScanRef.current) return;
      const code = await kasirService.pollRfidScan();
      if (code) {
        await identifySantriByRfid(code, true);
      }
    }, 1500);

    return () => {
      supabaseClient.removeChannel(channel);
      clearInterval(pollInterval);
    };
  }, [identifySantriByRfid]);

  const handleRfidInputChange = (value: string) => {
    setRfidInput(value);
    identifySantriByRfid(value, false);
  };

  const visibleProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    const byCat =
      activeCategory === 'Semua'
        ? products
        : products.filter((p) => p.category === activeCategory);

    if (!q) return byCat;
    return byCat.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }, [products, activeCategory, productSearch]);

  const totalPages = Math.max(
    1,
    Math.ceil(visibleProducts.length / PRODUCTS_PER_PAGE)
  );
  const safePage = Math.min(currentPage, totalPages);
  const paginatedProducts = visibleProducts.slice(
    (safePage - 1) * PRODUCTS_PER_PAGE,
    safePage * PRODUCTS_PER_PAGE
  );

  // Guard anti double-click (~220ms)
  const canRunCartAction = () => {
    const now = Date.now();
    if (now - lastCartActionRef.current < CART_DEBOUNCE_MS) {
      return false;
    }
    lastCartActionRef.current = now;
    return true;
  };

  const addToCart = (prod: Product) => {
    if (!canRunCartAction()) return;
    const stock = parseInt(String(prod.stock || 0), 10) || 0;
    const existing = cart.find((item) => String(item.id) === String(prod.id));
    const currentQty = existing ? existing.qty : 0;

    if (currentQty + 1 > stock) {
      showAlert(
        `Stok "${prod.name}" tidak mencukupi! Sisa stok: ${stock}`,
        'error'
      );
      return;
    }

    if (existing) {
      setCart((prev) =>
        prev.map((item) =>
          String(item.id) === String(prod.id)
            ? { ...item, qty: item.qty + 1 }
            : item
        )
      );
    } else {
      setCart((prev) => [...prev, { ...prod, qty: 1 }]);
    }
  };

  const increaseCartItem = (productId: number | string) => {
    if (!canRunCartAction()) return;
    const prod = products.find((p) => String(p.id) === String(productId));
    const existing = cart.find((item) => String(item.id) === String(productId));
    if (!existing) return;

    const maxStock = parseInt(String(prod?.stock ?? existing.stock ?? 0), 10);
    if (existing.qty + 1 > maxStock) {
      showAlert(
        `Stok "${existing.name}" maksimal ${maxStock} item!`,
        'error'
      );
      return;
    }

    setCart((prev) =>
      prev.map((item) =>
        String(item.id) === String(productId)
          ? { ...item, qty: item.qty + 1 }
          : item
      )
    );
  };

  const decreaseCartItem = (productId: number | string) => {
    if (!canRunCartAction()) return;
    const target = cart.find((item) => String(item.id) === String(productId));
    if (!target) return;

    if (target.qty <= 1) {
      setConfirmRemoveItem(target);
      return;
    }

    setCart((prev) =>
      prev.map((item) =>
        String(item.id) === String(productId)
          ? { ...item, qty: item.qty - 1 }
          : item
      )
    );
  };

  const removeCartItem = (productId: number | string) => {
    const target = cart.find((item) => String(item.id) === String(productId));
    if (target) {
      setConfirmRemoveItem(target);
    }
  };

  const confirmDeleteCartItem = () => {
    if (!confirmRemoveItem) return;
    setCart((prev) =>
      prev.filter((item) => String(item.id) !== String(confirmRemoveItem.id))
    );
    setConfirmRemoveItem(null);
  };

  const cartTotal = useMemo(
    () =>
      cart.reduce(
        (sum, item) => sum + Number(item.price || 0) * Number(item.qty || 1),
        0
      ),
    [cart]
  );

  // Kalkulator Cash / Tunai Real-Time
  const parsedCashReceived = useMemo(() => {
    const digits = cashReceivedInput.replace(/\D/g, '');
    return digits ? parseInt(digits, 10) : 0;
  }, [cashReceivedInput]);

  const handleCashInputChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '');
    if (!digits) {
      setCashReceivedInput('');
      return;
    }
    setCashReceivedInput(Number(digits).toLocaleString('id-ID'));
  };

  const setCashShortcut = (amount: number) => {
    setCashReceivedInput(amount.toLocaleString('id-ID'));
  };

  const cashDiff = parsedCashReceived - cartTotal;
  const activeSantriBalance = activeSantri
    ? Number(activeSantri.saldo ?? activeSantri.balance ?? 0)
    : 0;
  const isSantriBlocked =
    Boolean(activeSantri) &&
    (activeSantri?.status || 'Active').toLowerCase() !== 'active';
  const isRfidBalanceInsufficient =
    paymentMethod === 'rfid' &&
    Boolean(activeSantri) &&
    !isSantriBlocked &&
    cartTotal > 0 &&
    activeSantriBalance < cartTotal;

  // Tahap 2: Eksekusi Checkout saat klik Bayar Sekarang
  const handleCheckout = async () => {
    if (isCheckingOut) return;
    if (cart.length === 0) {
      showAlert('Keranjang belanja masih kosong!', 'error');
      return;
    }

    if (cartTotal < MIN_KASIR_CHECKOUT_AMOUNT) {
      showAlert(
        `Minimal belanja/jajan adalah ${formatRupiah(MIN_KASIR_CHECKOUT_AMOUNT)}!`,
        'error'
      );
      return;
    }

    if (paymentMethod === 'cash') {
      if (parsedCashReceived <= 0 || parsedCashReceived < cartTotal) {
        showAlert(
          `Uang tunai diterima kurang! Total belanja ${formatRupiah(cartTotal)}.`,
          'error'
        );
        return;
      }
    }

    setIsCheckingOut(true);
    const snapshotCart = [...cart];
    const snapshotSantri = activeSantri;

    try {
      const result = await kasirService.checkout({
        cart: snapshotCart,
        products,
        paymentMethod,
        selectedSantri: snapshotSantri,
        cashReceived: parsedCashReceived,
        kasirName: currentUser?.name || 'Kasir Kantin',
      });

      const msg =
        paymentMethod === 'cash'
          ? `Pembayaran Cash ${formatRupiah(result.totalCost)} Berhasil!`
          : `Pembayaran RFID ${formatRupiah(result.totalCost)} Berhasil! Sisa Saldo: ${formatRupiah(result.newBalance)}`;

      setPendingReceipt({
        createdAt: result.createdAt,
        buyerName: snapshotSantri
          ? snapshotSantri.full_name || snapshotSantri.name || 'Santri'
          : 'Umum (Tunai)',
        buyerNis: snapshotSantri?.nis,
        paymentMethod,
        items: snapshotCart,
        totalCost: result.totalCost,
        remainingBalance: result.newBalance,
        cashReceived: result.cashReceived,
        change: result.change,
      });
      showAlert(msg, 'success');

      setCart([]);
      setRfidInput('');
      setActiveSantri(null);
      setCashReceivedInput('');
      await loadData(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Transaksi gagal';
      showAlert(msg, 'error');
    } finally {
      setIsCheckingOut(false);
    }
  };

  const handleAddProduct = async (
    payload: Omit<ProductPayload, 'school_id'>
  ) => {
    try {
      await kasirService.addProduct({
        ...payload,
        school_id: Number(currentUser?.school_id || 8),
      });
      setIsAddProductOpen(false);
      setActiveCategory('Semua');
      setCurrentPage(1);
      await loadData(true);
      showAlert(
        `Produk <b>${payload.name}</b> berhasil ditambahkan ke kategori ${payload.category}!`,
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan';
      showAlert(`Gagal menambah produk: ${msg}`, 'error');
    }
  };

  const handleEditProduct = async (
    id: number | string,
    payload: Omit<ProductPayload, 'school_id'>
  ) => {
    try {
      await kasirService.updateProduct(id, payload);
      setEditingProduct(null);
      await loadData(true);
      showAlert(`Produk <b>${payload.name}</b> berhasil diperbarui!`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan';
      showAlert(`Gagal update produk: ${msg}`, 'error');
    }
  };

  const handleDeleteProduct = async (prod: Product) => {
    if (
      !window.confirm(
        `Apakah kamu yakin ingin menghapus produk "${prod.name}" dari katalog?`
      )
    )
      return;
    try {
      await kasirService.deleteProduct(prod.id);
      await loadData(true);
      showAlert(`Produk <b>${prod.name}</b> berhasil dihapus!`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan';
      showAlert(`Gagal menghapus produk: ${msg}`, 'error');
    }
  };

  // Filter tanggal & pagination untuk Riwayat Transaksi Kantin
  const filteredHistory = useMemo(() => {
    const now = new Date();
    const todayKey = now.toLocaleDateString('en-CA');
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(now.getDate() - 7);

    return history.filter((item) => {
      if (!item.created_at) return false;
      const itemDate = new Date(item.created_at);
      const localDate = itemDate.toLocaleDateString('en-CA');

      if (historyQuickRange === 'today' && localDate !== todayKey) {
        return false;
      }
      if (historyQuickRange === 'week' && itemDate < sevenDaysAgo) {
        return false;
      }
      if (historyFromDate && localDate < historyFromDate) {
        return false;
      }
      if (historyToDate && localDate > historyToDate) {
        return false;
      }
      return true;
    });
  }, [history, historyQuickRange, historyFromDate, historyToDate]);

  const totalHistoryPages = Math.max(
    1,
    Math.ceil(filteredHistory.length / HISTORY_PER_PAGE)
  );
  const safeHistoryPage = Math.min(historyPage, totalHistoryPages);
  const paginatedHistory = filteredHistory.slice(
    (safeHistoryPage - 1) * HISTORY_PER_PAGE,
    safeHistoryPage * HISTORY_PER_PAGE
  );

  return (
    <div id="screen-kasir" className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-blue-600 uppercase tracking-wider">
            WARUNG PESANTREN UTAMA
          </span>
          <h2 className="text-2xl font-black text-slate-900">
            Sistem Kasir / POS Cashless
          </h2>
        </div>

        <div className="relative w-full md:w-80">
          <input
            type="text"
            value={rfidInput}
            onChange={(e) => handleRfidInputChange(e.target.value)}
            placeholder="Tap Kartu RFID / Ketik NIS..."
            autoComplete="off"
            autoFocus
            className="w-full bg-white border border-slate-200 rounded-2xl px-4 py-2.5 text-sm pl-10 focus:outline-none focus:ring-2 focus:ring-blue-600 shadow-sm"
          />
          <i className="fa-solid fa-qrcode absolute left-3.5 top-3 text-slate-400" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* KIRI: INFORMASI SANTRI & KATALOG PRODUK */}
        <div className="lg:col-span-2 space-y-4">
          <div
            className={
              activeSantri
                ? isSantriBlocked
                  ? 'bg-rose-50 border border-rose-300 rounded-3xl p-5 flex items-center justify-between transition'
                  : isRfidBalanceInsufficient
                    ? 'bg-amber-50 border border-amber-300 rounded-3xl p-5 flex items-center justify-between transition'
                    : 'bg-blue-50 border border-blue-200 rounded-3xl p-5 flex items-center justify-between transition'
                : 'bg-white border border-dashed border-slate-300 rounded-3xl p-5 flex items-center justify-between transition'
            }
          >
            <div className="flex items-center space-x-4">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-lg ${
                  activeSantri
                    ? isSantriBlocked
                      ? 'bg-rose-600 text-white'
                      : isRfidBalanceInsufficient
                        ? 'bg-amber-500 text-white'
                        : 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-400'
                }`}
              >
                <i className="fa-solid fa-id-card" />
              </div>
              <div>
                <div
                  className={
                    activeSantri
                      ? 'font-bold text-slate-900 text-base'
                      : 'font-bold text-slate-700 text-base'
                  }
                >
                  {activeSantri
                    ? activeSantri.full_name || activeSantri.name
                    : 'Belum Ada Santri Terpilih'}
                </div>
                <div className="text-xs text-slate-500">
                  {activeSantri
                    ? `NIS: ${activeSantri.nis || '-'} | Kelas: ${activeSantri.kelas || '-'}`
                    : 'Silakan tap kartu RFID di alat ESP32 atau ketik NIS santri di atas'}
                </div>
                {isSantriBlocked && (
                  <div className="text-[11px] font-bold text-rose-600 mt-1">
                    <i className="fa-solid fa-ban mr-1" />
                    Kartu RFID santri ini sedang diblokir!
                  </div>
                )}
                {isRfidBalanceInsufficient && (
                  <div className="text-[11px] font-bold text-rose-600 mt-1">
                    <i className="fa-solid fa-triangle-exclamation mr-1" />
                    Saldo tidak mencukupi untuk total keranjang saat ini!
                  </div>
                )}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase font-bold text-slate-400">
                Saldo Tersedia
              </div>
              <div
                className={
                  activeSantri
                    ? isRfidBalanceInsufficient
                      ? 'text-xl font-black text-rose-600'
                      : 'text-xl font-black text-blue-600'
                    : 'text-xl font-black text-slate-400'
                }
              >
                {activeSantri ? formatRupiah(activeSantriBalance) : 'Rp 0'}
              </div>
            </div>
          </div>

          {/* KATALOG PRODUK */}
          <div className="bg-white p-4 rounded-3xl border border-slate-200/80 shadow-sm space-y-3">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-bold text-slate-800 text-sm">
                Katalog Produk Warung
              </h3>
              <button
                type="button"
                onClick={() => setIsAddProductOpen(true)}
                className="text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1.5 rounded-xl hover:bg-emerald-100 transition flex items-center"
              >
                <i className="fa-solid fa-plus mr-1.5" /> Tambah Produk
              </button>
            </div>

            <div className="space-y-2">
              <input
                type="text"
                value={productSearch}
                onChange={(e) => {
                  setProductSearch(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Cari produk..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <div className="flex space-x-1 overflow-x-auto pb-1">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setActiveCategory(cat);
                      setCurrentPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                      activeCategory === cat
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {isLoading ? (
              <ProductGridSkeleton count={6} />
            ) : (
              <div
                id="product-grid"
                className="grid grid-cols-2 sm:grid-cols-3 gap-3"
              >
                {paginatedProducts.length === 0 ? (
                  <div className="col-span-full text-center py-8 text-slate-400 text-xs">
                    Tidak ada produk yang cocok dengan pencarian atau kategori{' '}
                    {activeCategory}.
                  </div>
                ) : (
                  paginatedProducts.map((p) => {
                    const stock = parseInt(String(p.stock || 0), 10) || 0;
                    const isHabis = stock <= 0;

                    return (
                      <div
                        key={p.id}
                        onClick={() => !isHabis && addToCart(p)}
                        className={`bg-slate-50 border border-slate-200/80 p-3 rounded-2xl hover:bg-blue-50/50 hover:border-blue-300 transition flex flex-col justify-between space-y-2 relative group ${
                          isHabis
                            ? 'opacity-50 cursor-not-allowed'
                            : 'cursor-pointer'
                        }`}
                      >
                        <div
                          className="flex items-center space-x-1 absolute top-2 right-2 bg-white/90 backdrop-blur-xs p-1 rounded-xl shadow-2xs border border-slate-200 z-10"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => setEditingProduct(p)}
                            className="text-blue-600 hover:text-blue-800 p-1 text-xs"
                            title="Edit Produk"
                          >
                            <i className="fa-solid fa-pen" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(p)}
                            className="text-rose-600 hover:text-rose-800 p-1 text-xs"
                            title="Hapus Produk"
                          >
                            <i className="fa-solid fa-trash" />
                          </button>
                        </div>

                        <div className="flex items-center space-x-2 pr-16">
                          <div className="w-8 h-8 rounded-xl bg-white text-blue-600 flex items-center justify-center shadow-sm text-sm shrink-0">
                            <i className={`fa-solid ${p.icon || 'fa-box'}`} />
                          </div>
                          <div className="truncate">
                            <div className="font-bold text-slate-800 text-xs truncate">
                              {p.name}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {p.category}
                            </div>
                          </div>
                        </div>

                        <div className="flex justify-between items-center pt-1 border-t border-slate-200/50">
                          <div className="font-bold text-blue-600 text-xs">
                            {formatRupiah(p.price)}
                          </div>
                          <span
                            className={`text-[11px] font-extrabold ${
                              isHabis
                                ? 'text-rose-600'
                                : stock < 10
                                  ? 'text-amber-600'
                                  : 'text-slate-600'
                            }`}
                          >
                            {isHabis ? 'Stok Habis' : `Stok: ${stock}`}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-100">
              <span className="text-xs text-slate-500 font-medium">
                Halaman {safePage} dari {totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={safePage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className={
                    safePage === 1
                      ? 'px-3 py-1.5 bg-slate-200 text-slate-400 rounded-lg text-xs font-semibold cursor-not-allowed'
                      : 'px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg text-xs font-semibold hover:bg-slate-200'
                  }
                >
                  « Prev
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  className={
                    safePage >= totalPages
                      ? 'px-3 py-1.5 bg-slate-200 text-slate-400 rounded-lg text-xs font-semibold cursor-not-allowed'
                      : 'px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg text-xs font-semibold hover:bg-slate-200'
                  }
                >
                  Next »
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* KANAN: KERANJANG BELANJA */}
        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm flex flex-col justify-between h-fit space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-bold text-slate-900 text-base flex items-center">
              <i className="fa-solid fa-cart-shopping text-blue-600 mr-2" />{' '}
              Keranjang Belanja
            </h3>
            <button
              type="button"
              onClick={() => setCart([])}
              className="text-xs font-semibold text-rose-500 hover:underline"
            >
              Kosongkan
            </button>
          </div>

          <div
            id="cart-items-list"
            className="space-y-1 max-h-64 overflow-y-auto text-xs divide-y divide-slate-100"
          >
            {cart.length === 0 ? (
              <div className="text-center text-slate-400 py-8">
                Keranjang masih kosong
              </div>
            ) : (
              cart.map((item) => {
                const itemTotal =
                  Number(item.price || 0) * Number(item.qty || 1);
                return (
                  <div
                    key={item.id}
                    className="py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-slate-800 truncate">
                        {item.name}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {formatRupiah(item.price)} / item
                      </div>
                    </div>

                    <div className="flex items-center space-x-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => decreaseCartItem(item.id)}
                        className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold flex items-center justify-center"
                        title="Kurangi 1"
                      >
                        -
                      </button>
                      <span className="w-6 text-center font-bold text-slate-900">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => increaseCartItem(item.id)}
                        className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold flex items-center justify-center"
                        title="Tambah 1"
                      >
                        +
                      </button>
                      <span className="font-bold text-slate-900 text-xs min-w-[64px] text-right">
                        {formatRupiah(itemTotal)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeCartItem(item.id)}
                        className="w-6 h-6 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center ml-1"
                        title="Hapus Item"
                      >
                        <i className="fa-solid fa-trash text-[10px]" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="border-t border-slate-100 pt-3 space-y-3">
            <div>
              <div className="text-[10px] uppercase font-bold text-slate-500 mb-2">
                Metode Pembayaran
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('rfid')}
                  className={`w-full px-2 py-2 rounded-xl text-xs font-bold border shadow-sm transition ${
                    paymentMethod === 'rfid'
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  RFID / Tap Kartu
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cash')}
                  className={`w-full px-2 py-2 rounded-xl text-xs font-bold border shadow-sm transition ${
                    paymentMethod === 'cash'
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Cash / Tunai
                </button>
              </div>
            </div>

            {/* MODUL PEMBAYARAN CASH / TUNAI */}
            {paymentMethod === 'cash' && (
              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80 space-y-2.5">
                <div>
                  <label
                    htmlFor="kasir-cash-received"
                    className="block text-[10px] uppercase font-bold text-slate-600 mb-1"
                  >
                    Uang Tunai Diterima (Rp)
                  </label>
                  <input
                    id="kasir-cash-received"
                    type="text"
                    inputMode="numeric"
                    value={cashReceivedInput}
                    onChange={(e) => handleCashInputChange(e.target.value)}
                    placeholder="Contoh: 17.000"
                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCashShortcut(cartTotal)}
                    className="px-2.5 py-1 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-800 text-[11px] font-bold transition"
                  >
                    Uang Pas
                  </button>
                  {[5000, 10000, 20000, 50000].map((nominal) => (
                    <button
                      key={nominal}
                      type="button"
                      onClick={() => setCashShortcut(nominal)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold transition"
                    >
                      {nominal.toLocaleString('id-ID')}
                    </button>
                  ))}
                </div>

                {cartTotal > 0 && (
                  <div className="flex justify-between items-center text-xs pt-1 border-t border-slate-200/80">
                    <span className="font-semibold text-slate-600">
                      {cashDiff >= 0 ? 'Kembalian' : 'Uang Kurang'}
                    </span>
                    <span
                      className={`font-extrabold ${
                        cashDiff >= 0 ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {formatRupiah(Math.abs(cashDiff))}
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-between items-center text-sm font-bold text-slate-900">
              <span>Total Pembayaran</span>
              <span className="text-blue-600 text-lg">
                {formatRupiah(cartTotal)}
              </span>
            </div>

            {cart.length > 0 && cartTotal < MIN_KASIR_CHECKOUT_AMOUNT && (
              <p className="text-[11px] font-semibold text-rose-600">
                Minimal belanja/jajan {formatRupiah(MIN_KASIR_CHECKOUT_AMOUNT)}
              </p>
            )}

            <button
              type="button"
              disabled={isCheckingOut}
              onClick={handleCheckout}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold py-3 rounded-xl shadow-lg shadow-blue-100 transition flex items-center justify-center"
            >
              {isCheckingOut ? (
                <>
                  <i className="fa-solid fa-spinner fa-spin mr-2" />{' '}
                  Memproses...
                </>
              ) : (
                <>
                  <i className="fa-solid fa-receipt mr-2" /> Bayar Sekarang
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* PANEL RIWAYAT TRANSAKSI KANTIN (LANGSUNG TERBUKA TANPA TAB DUPLIKAT) */}
      <div
        id="kasirHistoryPanel"
        className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden"
      >
        <div className="p-5 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-slate-800 text-base">
              Riwayat Transaksi Kantin
            </h3>
            <p className="text-xs text-slate-500">
              Catatan transaksi pembayaran RFID &amp; Cash terbaru
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center space-x-1">
              {(
                [
                  { key: 'all', label: 'Semua' },
                  { key: 'today', label: 'Hari Ini' },
                  { key: 'week', label: '7 Hari Terakhir' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setHistoryQuickRange(tab.key);
                    setHistoryPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    historyQuickRange === tab.key
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center space-x-1.5 text-xs">
              <span className="text-[10px] font-bold uppercase text-slate-400">
                Dari Tanggal
              </span>
              <input
                type="date"
                value={historyFromDate}
                onChange={(e) => {
                  setHistoryFromDate(e.target.value);
                  setHistoryPage(1);
                }}
                className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-700"
              />
            </div>

            <div className="flex items-center space-x-1.5 text-xs">
              <span className="text-[10px] font-bold uppercase text-slate-400">
                Sampai Tanggal
              </span>
              <input
                type="date"
                value={historyToDate}
                onChange={(e) => {
                  setHistoryToDate(e.target.value);
                  setHistoryPage(1);
                }}
                className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-700"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setHistoryQuickRange('all');
                setHistoryFromDate('');
                setHistoryToDate('');
                setHistoryPage(1);
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-600"
            >
              Reset Filter
            </button>
          </div>
        </div>

        <div className="p-4">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left text-slate-600">
              <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-100">
                <tr>
                  <th className="px-4 py-3">TANGGAL &amp; WAKTU</th>
                  <th className="px-4 py-3">KANTIN / KASIR</th>
                  <th className="px-4 py-3">METODE BAYAR</th>
                  <th className="px-4 py-3">NOMINAL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  <TableRowsSkeleton rows={4} cols={4} />
                ) : paginatedHistory.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-6 text-center text-slate-400 text-xs"
                    >
                      Belum ada transaksi kantin untuk saat ini.
                    </td>
                  </tr>
                ) : (
                  paginatedHistory.map((item, idx) => {
                    const createdAt =
                      item.created_at || new Date().toISOString();
                    const isTopUp = item.type === 'Top-Up';
                    const isCash =
                      !isTopUp &&
                      (String(item.type || '').toLowerCase() === 'cash' ||
                        item.payment_type === 'cash');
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
                    const total = Number(
                      item.total_amount ?? item.amount ?? 0
                    );

                    return (
                      <tr key={item.id ?? idx} className="hover:bg-slate-50">
                        <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                          {new Date(createdAt).toLocaleString('id-ID')}
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-800 text-xs">
                          {item.kasir_name || 'Kantin Pesantren'}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${methodBadge}`}
                          >
                            {methodLabel}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900 text-xs whitespace-nowrap">
                          {formatRupiah(total)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {filteredHistory.length > 0 && (
            <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500">
              <span>
                Halaman {safeHistoryPage} dari {totalHistoryPages} (
                {filteredHistory.length} transaksi)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={safeHistoryPage === 1}
                  onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                  className={
                    safeHistoryPage === 1
                      ? 'px-3 py-1.5 bg-slate-200 text-slate-400 rounded-lg font-semibold cursor-not-allowed'
                      : 'px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg font-semibold hover:bg-slate-200'
                  }
                >
                  « Prev
                </button>
                <button
                  type="button"
                  disabled={safeHistoryPage >= totalHistoryPages}
                  onClick={() =>
                    setHistoryPage((p) => Math.min(totalHistoryPages, p + 1))
                  }
                  className={
                    safeHistoryPage >= totalHistoryPages
                      ? 'px-3 py-1.5 bg-slate-200 text-slate-400 rounded-lg font-semibold cursor-not-allowed'
                      : 'px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg font-semibold hover:bg-slate-200'
                  }
                >
                  Next »
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <AddProductModal
        isOpen={isAddProductOpen}
        onClose={() => setIsAddProductOpen(false)}
        onSubmit={handleAddProduct}
      />

      <EditProductModal
        product={editingProduct}
        onClose={() => setEditingProduct(null)}
        onSubmit={handleEditProduct}
      />

      <ReceiptModal
        receipt={receiptData}
        onClose={() => setReceiptData(null)}
      />

      <Modal
        isOpen={Boolean(confirmRemoveItem)}
        onClose={() => setConfirmRemoveItem(null)}
        maxWidthClass="max-w-sm"
        title={
          <>
            <i className="fa-solid fa-triangle-exclamation text-amber-500 mr-2" />
            Hapus Produk?
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Apakah Anda yakin ingin menghapus produk{' '}
          <b className="text-slate-900">{confirmRemoveItem?.name}</b> dari
          keranjang belanja?
        </p>
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setConfirmRemoveItem(null)}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={confirmDeleteCartItem}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm transition"
          >
            Ya, Hapus
          </button>
        </div>
      </Modal>
    </div>
  );
}
