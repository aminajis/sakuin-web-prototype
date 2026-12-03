function normalizeWaliItems(rawItems) {
    if (!rawItems) return [];

    if (Array.isArray(rawItems)) {
        return rawItems.filter(item => item && typeof item === 'object');
    }

    if (typeof rawItems === 'string') {
        try {
            const parsed = JSON.parse(rawItems);
            if (Array.isArray(parsed)) {
                return parsed.filter(item => item && typeof item === 'object');
            }
            if (parsed && typeof parsed === 'object') {
                return [parsed];
            }
        } catch (error) {
            return [];
        }
    }

    if (typeof rawItems === 'object') {
        return [rawItems];
    }

    return [];
}

function getWaliItemName(item) {
    return item?.name || item?.product_name || item?.item_name || 'Item';
}

function getWaliItemQty(item) {
    const qty = Number(item?.qty ?? item?.quantity ?? 1);
    return Number.isFinite(qty) && qty > 0 ? qty : 1;
}

function getWaliItemSubtotal(item) {
    const price = Number(item?.price ?? item?.subtotal ?? item?.total ?? 0);
    const qty = getWaliItemQty(item);
    return price * qty;
}

function switchChild(indexOrValue) {
    const children = state.waliChildren || [];
    if (!children.length) return;

    let nextIndex = Number(indexOrValue);
    if (Number.isNaN(nextIndex)) {
        nextIndex = children.findIndex(child =>
            String(child.id) === String(indexOrValue) ||
            String(child.nis) === String(indexOrValue) ||
            String(child.rfid_code) === String(indexOrValue)
        );
    }

    if (nextIndex < 0 || nextIndex >= children.length) return;
    state.activeChildIndex = nextIndex;
    renderWaliDashboard();
}

function startWaliAutoRefresh() {
    stopWaliAutoRefresh();
    if (!state.currentUser || state.currentUser.role !== 'wali_santri') return;

    waliRefreshTimer = setInterval(async () => {
        if (state.activeScreen !== 'screen-wali') return;
        await renderWaliDashboard();
    }, 15000);
}

function stopWaliAutoRefresh() {
    if (waliRefreshTimer) {
        clearInterval(waliRefreshTimer);
        waliRefreshTimer = null;
    }
}

async function renderWaliDashboard() {
    const container = document.getElementById('screen-wali');
    if (!container) return;

    if (!state.waliState) {
        state.waliState = {
            filterRange: 'all',
            dateFrom: '',
            dateTo: '',
            currentPage: 1,
            pageSize: 10
        };
    } else {
        state.waliState.pageSize = 10;
        if (!Object.prototype.hasOwnProperty.call(state.waliState, 'dateFrom')) state.waliState.dateFrom = '';
        if (!Object.prototype.hasOwnProperty.call(state.waliState, 'dateTo')) state.waliState.dateTo = '';
    }

    const currentPhone = String(state.currentUser?.phone || state.currentUser?.username || '').trim();
    let children = Array.isArray(state.waliChildren) && state.waliChildren.length > 0
        ? state.waliChildren
        : [];

    if (!children.length && currentPhone) {
        const { data: fetchedChildren, error } = await supabaseClient
            .from('santri')
            .select('*')
            .eq('parent_phone', currentPhone);

        if (!error && Array.isArray(fetchedChildren)) {
            children = fetchedChildren.filter(child => String(child.parent_phone || '').trim() === currentPhone);
        }
    }

    const normalizedChildren = children.filter(child => String(child.parent_phone || '').trim() === currentPhone || String(child.parent_phone || '').trim() === String(state.currentUser?.username || '').trim());
    state.waliChildren = normalizedChildren;

    if (!normalizedChildren.length) {
        container.innerHTML = `
            <div class="max-w-xl mx-auto bg-white border border-slate-200 rounded-3xl p-8 text-center shadow-sm">
                <div class="text-3xl text-slate-300 mb-3"><i class="fa-solid fa-user-group"></i></div>
                <h3 class="font-bold text-slate-800 text-lg mb-2">Data santri belum tersedia</h3>
                <p class="text-sm text-slate-500">Belum ada santri yang terhubung dengan akun wali ini.</p>
            </div>
        `;
        return;
    }

    const activeChild = normalizedChildren[state.activeChildIndex || 0] || normalizedChildren[0];
    const childId = String(activeChild.id);
    const childNis = String(activeChild.nis || '');

    const { data: rawTx, error: txErr } = await supabaseClient
        .from('transactions')
        .select('*')
        .or(`santri_id.eq.${childId},santri_id.eq.${childNis}`)
        .order('created_at', { ascending: false });

    if (txErr) console.error('Error fetch transactions:', txErr);

    let transactionsList = rawTx || [];

    const now = new Date();
    if (state.waliState.dateFrom || state.waliState.dateTo) {
        const dateKey = tx => {
            const d = new Date(tx.created_at);
            if (Number.isNaN(d.getTime())) return '';
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        };
        const from = state.waliState.dateFrom || '0000-00-00';
        const to = state.waliState.dateTo || '9999-99-99';
        transactionsList = transactionsList.filter(tx => {
            const key = dateKey(tx);
            return key && key >= from && key <= to;
        });
    } else if (state.waliState.filterRange === 'today') {
        const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        transactionsList = transactionsList.filter(tx => {
            const d = new Date(tx.created_at);
            if (Number.isNaN(d.getTime())) return false;
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            return key === today;
        });
    } else if (state.waliState.filterRange === 'week') {
        const sevenDaysAgo = new Date(now);
        sevenDaysAgo.setHours(0, 0, 0, 0);
        sevenDaysAgo.setDate(now.getDate() - 6);
        transactionsList = transactionsList.filter(tx => new Date(tx.created_at) >= sevenDaysAgo);
    } else if (state.waliState.filterRange === 'month') {
        transactionsList = transactionsList.filter(tx => {
            const txDate = new Date(tx.created_at);
            return txDate.getMonth() === now.getMonth() && txDate.getFullYear() === now.getFullYear();
        });
    }

    const totalItems = transactionsList.length;
    const totalPages = Math.ceil(totalItems / state.waliState.pageSize) || 1;

    if (state.waliState.currentPage > totalPages) state.waliState.currentPage = 1;

    const startIndex = (state.waliState.currentPage - 1) * state.waliState.pageSize;
    const paginatedList = transactionsList.slice(startIndex, startIndex + state.waliState.pageSize);
    const schoolLookup = (state.schools || []).reduce((acc, school) => {
        acc[String(school.id)] = school.name || 'Pesantren';
        return acc;
    }, {});

    container.innerHTML = `
        <div class="max-w-4xl mx-auto space-y-6">
            <div class="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <span class="text-xs font-bold text-blue-600 bg-blue-50 px-3 py-1 rounded-full uppercase tracking-wider">Portal Orang Tua</span>
                    <h2 class="text-xl font-black text-slate-900 mt-1">Selamat Datang, ${state.currentUser.name}</h2>
                    <p class="text-xs text-slate-400">Pantau transaksi pengeluaran & saldo santri secara real-time</p>
                </div>

                ${normalizedChildren.length > 1 ? `
                    <div class="bg-slate-50 p-1.5 rounded-2xl border border-slate-200 flex flex-wrap gap-1">
                        ${normalizedChildren.map((child, idx) => {
                            const schoolName = schoolLookup[String(child.school_id)] || 'Pesantren';
                            const isActive = idx === (state.activeChildIndex || 0);
                            return `
                                <button onclick="switchChild(${idx})" class="px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${isActive ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-200'}">
                                    [ ${child.full_name || child.name} — ${schoolName} ]
                                </button>
                            `;
                        }).join('')}
                    </div>
                ` : ''}
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div class="bg-gradient-to-br from-blue-600 to-indigo-700 p-6 rounded-3xl text-white shadow-xl shadow-blue-100 flex flex-col justify-between">
                    <div>
                        <div class="text-xs opacity-80 uppercase tracking-wider font-semibold">Sisa Saldo SAKUIN</div>
                        <div class="text-3xl font-black mt-2">Rp ${(activeChild.balance || 0).toLocaleString('id-ID')}</div>
                    </div>
                    <div class="pt-4 border-t border-white/20 text-xs flex justify-between opacity-90 mt-4">
                        <span>Status: <b class="capitalize">${activeChild.status || 'Active'}</b></span>
                        <span>RFID: <b>${activeChild.rfid_code || '-'}</b></span>
                    </div>
                </div>

                <div class="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm md:col-span-2 space-y-2">
                    <h4 class="font-bold text-slate-900 text-xs uppercase tracking-wider text-slate-400">Informasi Santri Terpilih</h4>
                    <div class="grid grid-cols-2 gap-3 text-xs pt-1">
                        <div class="bg-slate-50 p-3 rounded-2xl"><span class="text-slate-400 block text-[10px]">NAMA LENGKAP</span><b class="text-slate-800 text-sm">${activeChild.full_name || activeChild.name}</b></div>
                        <div class="bg-slate-50 p-3 rounded-2xl"><span class="text-slate-400 block text-[10px]">NIS</span><b class="text-slate-800 text-sm">${activeChild.nis || '-'}</b></div>
                        <div class="bg-slate-50 p-3 rounded-2xl"><span class="text-slate-400 block text-[10px]">KELAS</span><b class="text-slate-800 text-sm">${activeChild.kelas || '-'}</b></div>
                        <div class="bg-slate-50 p-3 rounded-2xl"><span class="text-slate-400 block text-[10px]">WALI SANTRI</span><b class="text-slate-800 text-sm">${activeChild.parent_name || '-'}</b></div>
                    </div>
                </div>
            </div>

            <div class="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 pb-3 gap-3">
                    <div>
                        <h3 class="font-bold text-slate-900 text-base flex items-center">
                            <i class="fa-solid fa-receipt text-blue-600 mr-2"></i> Rincian Transaksi & Struk Belanja
                        </h3>
                        <p class="text-xs text-slate-400">Laporan pembelian barang, jam transaksi, dan kasir bertugas</p>
                    </div>

                    <div class="flex flex-wrap items-end gap-2 shrink-0 self-start sm:self-auto">
                        <div class="bg-slate-100 p-1 rounded-2xl flex space-x-1">
                            <button onclick="setWaliFilter('all')" class="px-3 py-1.5 rounded-xl text-xs font-bold transition ${state.waliState.filterRange === 'all' && !state.waliState.dateFrom && !state.waliState.dateTo ? 'bg-white text-blue-600 shadow-2xs' : 'text-slate-500 hover:text-slate-800'}">Semua</button>
                            <button onclick="setWaliFilter('today')" class="px-3 py-1.5 rounded-xl text-xs font-bold transition ${state.waliState.filterRange === 'today' && !state.waliState.dateFrom && !state.waliState.dateTo ? 'bg-white text-blue-600 shadow-2xs' : 'text-slate-500 hover:text-slate-800'}">Hari Ini</button>
                            <button onclick="setWaliFilter('week')" class="px-3 py-1.5 rounded-xl text-xs font-bold transition ${state.waliState.filterRange === 'week' && !state.waliState.dateFrom && !state.waliState.dateTo ? 'bg-white text-blue-600 shadow-2xs' : 'text-slate-500 hover:text-slate-800'}">7 Hari Terakhir</button>
                        </div>
                        <label class="text-[10px] font-bold text-slate-500">Dari
                            <input type="date" value="${state.waliState.dateFrom || ''}" onchange="setWaliDateRange(this.value, 'from')" class="mt-1 block rounded-xl border border-slate-200 px-2 py-1.5 text-xs text-slate-700">
                        </label>
                        <label class="text-[10px] font-bold text-slate-500">Sampai
                            <input type="date" value="${state.waliState.dateTo || ''}" onchange="setWaliDateRange(this.value, 'to')" class="mt-1 block rounded-xl border border-slate-200 px-2 py-1.5 text-xs text-slate-700">
                        </label>
                        <button onclick="resetWaliFilter()" class="mb-0.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100">Reset Filter</button>
                    </div>
                </div>

                <div class="space-y-3">
                    ${paginatedList.length === 0 ? `
                        <div class="text-center py-10 text-slate-400 text-xs">Tidak ada riwayat transaksi pada rentang waktu ini.</div>
                    ` : paginatedList.map(tx => {
                        const isTopUp = String(tx.type || '').toLowerCase() === 'top-up' || String(tx.type || '').toLowerCase() === 'topup';
                        const rawMethod = String(tx.type || tx.payment_method || tx.payment_type || '').toLowerCase();
                        const method = isTopUp ? 'Top-Up' : (['cash', 'tunai'].includes(rawMethod) || tx.payment_type === 'cash' ? 'Cash' : 'RFID');
                        const methodBadgeClass = method === 'RFID' ? 'bg-indigo-100 text-indigo-700' : method === 'Top-Up' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700';
                        const dateObj = new Date(tx.created_at);
                        const dateFormatted = dateObj.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
                        const timeFormatted = dateObj.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
                        const items = normalizeWaliItems(tx.items);

                        return `
                            <div class="bg-slate-50/70 border border-slate-200/60 rounded-2xl p-4 transition hover:bg-slate-50">
                                <div class="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200/60 pb-2 mb-2 gap-1">
                                    <div class="flex items-center space-x-2">
                                        <span class="text-xs font-bold px-2.5 py-0.5 rounded-lg ${isTopUp ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}">
                                            ${isTopUp ? '+ TOP-UP SALDO' : '- BELANJA KANTIN'}
                                        </span>
                                        <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${methodBadgeClass}">${method}</span>
                                        <span class="text-xs text-slate-400">Petugas/Kasir: <b>${tx.kasir_name || 'Kantin'}</b></span>
                                    </div>
                                    <div class="text-[11px] font-semibold text-slate-400">
                                        <i class="fa-regular fa-clock mr-1"></i>${dateFormatted}, ${timeFormatted} WIB
                                    </div>
                                </div>

                                <div class="flex justify-between items-end gap-4">
                                    <div class="space-y-2 flex-1 min-w-0">
                                        <div class="text-xs font-bold text-slate-700">Rincian Barang:</div>
                                        <div class="space-y-1.5">
                                            ${items.length ? items.map(item => {
                                                const itemName = getWaliItemName(item);
                                                const itemQty = getWaliItemQty(item);
                                                const itemSubtotal = getWaliItemSubtotal(item);
                                                return `
                                                    <div class="flex items-center justify-between bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs">
                                                        <div class="min-w-0 pr-3">
                                                            <div class="font-semibold text-slate-800 truncate">${itemName}</div>
                                                        </div>
                                                        <div class="text-right shrink-0">
                                                            <div class="text-blue-600 font-bold">x${itemQty}</div>
                                                            <div class="text-slate-700 font-bold">Rp ${itemSubtotal.toLocaleString('id-ID')}</div>
                                                        </div>
                                                    </div>
                                                `;
                                            }).join('') : '<div class="text-xs text-slate-400">Rincian item tidak tersedia</div>'}
                                        </div>
                                    </div>
                                    <div class="text-right pl-3 shrink-0">
                                        <div class="text-[10px] text-slate-400 uppercase font-bold">Total Nominal</div>
                                        <div class="text-base font-black ${isTopUp ? 'text-emerald-600' : 'text-rose-600'}">
                                            ${isTopUp ? '+' : '-'} Rp ${parseInt(tx.total_amount || 0).toLocaleString('id-ID')}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>

                ${totalItems > 0 ? `
                    <div class="flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
                        <div>
                            Menampilkan <b>${startIndex + 1} - ${Math.min(startIndex + state.waliState.pageSize, totalItems)}</b> dari <b>${totalItems}</b> transaksi
                        </div>

                        <div class="flex items-center space-x-2">
                            <button onclick="changeWaliPage(-1)" ${state.waliState.currentPage === 1 ? 'disabled class="px-3 py-1.5 rounded-xl border border-slate-200 opacity-40 cursor-not-allowed"' : 'class="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 font-semibold text-slate-700"'}>
                                <i class="fa-solid fa-chevron-left mr-1"></i> Prev
                            </button>
                            <span class="font-bold text-slate-800 px-2">Halaman ${state.waliState.currentPage} dari ${totalPages}</span>
                            <button onclick="changeWaliPage(1)" ${state.waliState.currentPage === totalPages ? 'disabled class="px-3 py-1.5 rounded-xl border border-slate-200 opacity-40 cursor-not-allowed"' : 'class="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 font-semibold text-slate-700"'}>
                                Next <i class="fa-solid fa-chevron-right ml-1"></i>
                            </button>
                        </div>
                    </div>
                ` : ''}
            </div>
        </div>
    `;
}

async function setWaliFilter(range) {
    state.waliState.filterRange = range;
    state.waliState.dateFrom = '';
    state.waliState.dateTo = '';
    state.waliState.currentPage = 1;
    await renderWaliDashboard();
}

async function setWaliDateRange(value, side) {
    if (side === 'from') state.waliState.dateFrom = value;
    if (side === 'to') state.waliState.dateTo = value;
    state.waliState.filterRange = 'all';
    state.waliState.currentPage = 1;
    await renderWaliDashboard();
}

async function resetWaliFilter() {
    state.waliState.filterRange = 'all';
    state.waliState.dateFrom = '';
    state.waliState.dateTo = '';
    state.waliState.currentPage = 1;
    await renderWaliDashboard();
}

async function changeWaliPage(direction) {
    if (!state.waliState) return;
    const nextPage = state.waliState.currentPage + Number(direction || 0);
    if (nextPage < 1) return;
    state.waliState.currentPage = nextPage;
    await renderWaliDashboard();
}

function openTransactionDetail(index) {
    const tx = state.waliCurrentTransactions?.[index];
    if (!tx) return;

    const modal = document.getElementById('modal-transaction-detail');
    if (!modal) return;

    const isTopUp = tx.type === 'Top-Up';
    const items = normalizeWaliItems(tx.items);
    const dateObj = new Date(tx.created_at);
    const dateFormatted = dateObj.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
    const timeFormatted = dateObj.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

    document.getElementById('transaction-detail-title').innerText = isTopUp ? 'Detail Top-Up Saldo' : 'Detail Pembelian Kantin';
    document.getElementById('transaction-detail-type').innerText = isTopUp ? 'Top-Up Saldo' : 'Pengeluaran Kantin';
    document.getElementById('transaction-detail-kasir').innerText = tx.kasir_name || 'Kantin';
    document.getElementById('transaction-detail-time').innerText = `${dateFormatted}, ${timeFormatted} WIB`;
    document.getElementById('transaction-detail-amount').innerText = `${isTopUp ? '+' : '-'} Rp ${parseInt(tx.total_amount || 0).toLocaleString('id-ID')}`;
    document.getElementById('transaction-detail-amount').className = `text-2xl font-black ${isTopUp ? 'text-emerald-600' : 'text-rose-600'}`;
    document.getElementById('transaction-detail-items').innerHTML = items.length ? items.map(item => {
        const itemName = getWaliItemName(item);
        const itemQty = getWaliItemQty(item);
        const itemSubtotal = getWaliItemSubtotal(item);
        return `
            <div class="flex items-center justify-between py-2 border-b border-slate-100 last:border-b-0">
                <div>
                    <div class="font-semibold text-slate-800">${itemName}</div>
                    <div class="text-[11px] text-slate-400">Qty: x${itemQty}</div>
                </div>
                <div class="font-bold text-slate-700">Rp ${itemSubtotal.toLocaleString('id-ID')}</div>
            </div>
        `;
    }).join('') : '<div class="text-center text-slate-400 text-xs py-4">Rincian item tidak tersedia</div>';

    modal.classList.remove('hidden');
}

function closeTransactionDetail() {
    document.getElementById('modal-transaction-detail')?.classList.add('hidden');
}

window.switchChild = switchChild;
window.startWaliAutoRefresh = startWaliAutoRefresh;
window.stopWaliAutoRefresh = stopWaliAutoRefresh;
window.renderWaliDashboard = renderWaliDashboard;
window.setWaliFilter = setWaliFilter;
window.changeWaliPage = changeWaliPage;
window.openTransactionDetail = openTransactionDetail;
window.closeTransactionDetail = closeTransactionDetail;
window.setWaliDateRange = setWaliDateRange;
window.resetWaliFilter = resetWaliFilter;
