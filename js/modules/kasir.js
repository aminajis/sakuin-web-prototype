let currentProductPage = 1;
const productsPerPage = 6;
let isCheckingOut = false;

if (!window.__sakuinLastCartAction) {
    window.__sakuinLastCartAction = { key: '', time: 0 };
}

function isDuplicateCartClick(action, productId) {
    const now = Date.now();
    const key = `${action}:${productId}`;
    if (
        window.__sakuinLastCartAction.key === key &&
        (now - window.__sakuinLastCartAction.time) < 220
    ) {
        return true;
    }
    window.__sakuinLastCartAction = { key, time: now };
    return false;
}

function playKasirTapSound(type = 'success') {
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.connect(gain);
        gain.connect(ctx.destination);

        if (type === 'success') {
            osc.frequency.setValueAtTime(880, ctx.currentTime);
            osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.09);
            gain.gain.setValueAtTime(0.15, ctx.currentTime);
            osc.start();
            osc.stop(ctx.currentTime + 0.22);
        } else if (type === 'scan') {
            osc.frequency.setValueAtTime(740, ctx.currentTime);
            gain.gain.setValueAtTime(0.12, ctx.currentTime);
            osc.start();
            osc.stop(ctx.currentTime + 0.12);
        } else {
            osc.frequency.setValueAtTime(260, ctx.currentTime);
            gain.gain.setValueAtTime(0.18, ctx.currentTime);
            osc.start();
            osc.stop(ctx.currentTime + 0.35);
        }
    } catch (_) {
        // Abaikan jika browser memblokir audio sebelum interaksi user
    }
}

// =========================================================================
// KALKULATOR UANG TUNAI & KEMBALIAN (MODE CASH)
// =========================================================================
function getCartTotalCost() {
    return (state.cart || []).reduce(
        (sum, item) => sum + (Number(item.price || 0) * Number(item.qty || 1)),
        0
    );
}

function getCashReceivedAmount() {
    const input = document.getElementById('kasir-cash-received');
    if (!input) return 0;
    const digits = String(input.value || '').replace(/\D/g, '');
    return parseInt(digits, 10) || 0;
}

function setKasirCashAmount(amount) {
    const input = document.getElementById('kasir-cash-received');
    if (!input) return;
    const numeric = Math.max(0, parseInt(amount, 10) || 0);
    input.value = numeric > 0 ? numeric.toLocaleString('id-ID') : '';
    updateKasirCashChange();
}

function setKasirCashExact() {
    const total = getCartTotalCost();
    setKasirCashAmount(total);
}

function updateKasirCashChange() {
    const changeLabelEl = document.getElementById('kasir-cash-change-label');
    const changeValEl = document.getElementById('kasir-cash-change-value');
    if (!changeLabelEl || !changeValEl) return;

    const total = getCartTotalCost();
    const received = getCashReceivedAmount();

    if (received === 0) {
        changeLabelEl.innerText = 'Kembalian';
        changeLabelEl.className = 'text-xs font-semibold text-slate-500';
        changeValEl.innerText = 'Rp 0';
        changeValEl.className = 'text-sm font-extrabold text-slate-400';
        return;
    }

    const diff = received - total;
    if (diff < 0) {
        changeLabelEl.innerText = 'Uang Kurang';
        changeLabelEl.className = 'text-xs font-bold text-rose-600';
        changeValEl.innerText = `Rp ${Math.abs(diff).toLocaleString('id-ID')}`;
        changeValEl.className = 'text-sm font-black text-rose-600';
    } else {
        changeLabelEl.innerText = 'Kembalian';
        changeLabelEl.className = 'text-xs font-bold text-emerald-700';
        changeValEl.innerText = `Rp ${diff.toLocaleString('id-ID')}`;
        changeValEl.className = 'text-base font-black text-emerald-600';
    }
}

function ensureCashCalculatorUI() {
    const totalEl = document.getElementById('cart-total-price');
    if (!totalEl || !totalEl.parentElement || !totalEl.parentElement.parentElement) return;

    let cashBox = document.getElementById('kasir-cash-calculator');
    if (!cashBox) {
        const totalRow = totalEl.parentElement;
        cashBox = document.createElement('div');
        cashBox.id = 'kasir-cash-calculator';
        cashBox.className = 'hidden mt-3 mb-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5';
        cashBox.innerHTML = `
            <div class="flex items-center justify-between">
                <label for="kasir-cash-received" class="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Uang Tunai Diterima
                </label>
                <button type="button" onclick="setKasirCashAmount(0)" class="text-[11px] font-semibold text-slate-400 hover:text-rose-600 cursor-pointer">
                    Reset
                </button>
            </div>
            <div class="relative flex items-center">
                <span class="absolute left-3 text-xs font-bold text-slate-400">Rp</span>
                <input
                    type="text"
                    id="kasir-cash-received"
                    inputmode="numeric"
                    placeholder="Ketik nominal..."
                    class="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-right font-extrabold text-slate-900 text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
            </div>
            <div class="flex flex-wrap gap-1.5">
                <button type="button" onclick="setKasirCashExact()" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 transition cursor-pointer">
                    Uang Pas
                </button>
                <button type="button" onclick="setKasirCashAmount(5000)" class="px-2 py-1 rounded-lg text-[11px] font-bold bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 transition cursor-pointer">
                    5.000
                </button>
                <button type="button" onclick="setKasirCashAmount(10000)" class="px-2 py-1 rounded-lg text-[11px] font-bold bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 transition cursor-pointer">
                    10.000
                </button>
                <button type="button" onclick="setKasirCashAmount(20000)" class="px-2 py-1 rounded-lg text-[11px] font-bold bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 transition cursor-pointer">
                    20.000
                </button>
                <button type="button" onclick="setKasirCashAmount(50000)" class="px-2 py-1 rounded-lg text-[11px] font-bold bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 transition cursor-pointer">
                    50.000
                </button>
            </div>
            <div class="flex items-center justify-between pt-2 border-t border-dashed border-slate-200">
                <span id="kasir-cash-change-label" class="text-xs font-semibold text-slate-500">Kembalian</span>
                <span id="kasir-cash-change-value" class="text-sm font-extrabold text-slate-400">Rp 0</span>
            </div>
        `;

        totalRow.parentElement.insertBefore(cashBox, totalRow);

        const cashInput = document.getElementById('kasir-cash-received');
        if (cashInput) {
            cashInput.addEventListener('input', (e) => {
                const digits = String(e.target.value || '').replace(/\D/g, '');
                const num = parseInt(digits, 10) || 0;
                e.target.value = num > 0 ? num.toLocaleString('id-ID') : '';
                updateKasirCashChange();
            });
        }
    }

    const isCash = (state.paymentMethod || 'cash') === 'cash';
    cashBox.classList.toggle('hidden', !isCash);
    updateKasirCashChange();
}

// =========================================================================
// POPUP NOTA / STRUK TRANSAKSI DIGITAL
// =========================================================================
function showKasirReceiptModal(receipt) {
    let modal = document.getElementById('kasir-receipt-modal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'kasir-receipt-modal';
        modal.className = 'fixed inset-0 z-50 hidden items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4';
        modal.onclick = (e) => {
            if (e.target === modal) closeKasirReceiptModal();
        };
        document.body.appendChild(modal);
    }

    const itemsHtml = receipt.items.map(item => `
        <div class="flex justify-between text-xs py-1.5 border-b border-dashed border-slate-200 last:border-b-0">
            <div>
                <div class="font-bold text-slate-800">${item.name}</div>
                <div class="text-[10px] text-slate-400">${item.qty} x Rp ${item.price.toLocaleString('id-ID')}</div>
            </div>
            <div class="font-bold text-slate-800">Rp ${(item.qty * item.price).toLocaleString('id-ID')}</div>
        </div>
    `).join('');

    const nisRow = receipt.santriNis
        ? `<div class="flex justify-between">
               <span class="text-slate-500">NIS</span>
               <span class="font-semibold text-slate-700">${receipt.santriNis}</span>
           </div>`
        : '';

    const paymentDetailRows = receipt.method === 'RFID'
        ? (receipt.remainingBalance !== null
            ? `<div class="flex justify-between text-xs text-blue-600 font-bold pt-1">
                   <span>Sisa Saldo Santri</span>
                   <span>Rp ${receipt.remainingBalance.toLocaleString('id-ID')}</span>
               </div>`
            : '')
        : `<div class="flex justify-between text-xs text-slate-600 pt-1">
               <span>Uang Tunai Diterima</span>
               <span class="font-bold text-slate-800">Rp ${Number(receipt.cashReceived || 0).toLocaleString('id-ID')}</span>
           </div>
           <div class="flex justify-between text-xs text-emerald-600 font-bold">
               <span>Kembalian</span>
               <span>Rp ${Number(receipt.cashChange || 0).toLocaleString('id-ID')}</span>
           </div>`;

    modal.innerHTML = `
        <div class="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl border border-slate-100 space-y-4">
            <div class="text-center border-b border-dashed border-slate-300 pb-4">
                <div class="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-2 text-lg">
                    <i class="fa-solid fa-check"></i>
                </div>
                <h3 class="font-black text-slate-900 text-base">TRANSAKSI BERHASIL</h3>
                <p class="text-[11px] text-slate-500">SAKUIN PAY • Kantin Pesantren</p>
                <p class="text-[10px] text-slate-400 mt-0.5">${new Date(receipt.date).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</p>
            </div>

            <div class="bg-slate-50 rounded-2xl p-3 text-xs space-y-1">
                <div class="flex justify-between">
                    <span class="text-slate-500">Pembeli</span>
                    <span class="font-bold text-slate-800">${receipt.santriName}</span>
                </div>
                ${nisRow}
                <div class="flex justify-between">
                    <span class="text-slate-500">Metode Bayar</span>
                    <span class="font-bold text-blue-600">${receipt.method}</span>
                </div>
            </div>

            <div class="max-h-44 overflow-y-auto pr-1">
                ${itemsHtml}
            </div>

            <div class="border-t border-dashed border-slate-300 pt-3 space-y-1">
                <div class="flex justify-between text-sm font-black text-slate-900">
                    <span>Total Bayar</span>
                    <span>Rp ${receipt.total.toLocaleString('id-ID')}</span>
                </div>
                ${paymentDetailRows}
            </div>

            <button type="button" onclick="closeKasirReceiptModal()" class="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition cursor-pointer">
                Selesai & Tutup Nota
            </button>
        </div>
    `;

    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function closeKasirReceiptModal() {
    const modal = document.getElementById('kasir-receipt-modal');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
}

async function loadProducts() {
    const currentUser = state.currentUser || {};
    const role = String(currentUser.role || '').toLowerCase();

    if (!['admin', 'kasir_warung', 'kasir'].includes(role)) {
        state.products = [];
        renderProducts(state.activeCategory || 'Semua');
        return;
    }

    const { data, error } = await supabaseClient
        .from('products')
        .select('*')
        .order('id', { ascending: true });

    if (error) {
        console.error('Gagal load produk:', error.message);
        state.products = [];
        renderProducts(state.activeCategory || 'Semua');
    } else {
        state.products = data || [];
        renderProducts(state.activeCategory || 'Semua');
    }
}

function updateProductPageControls(totalProducts) {
    const pageInfo = document.getElementById('productPageInfo');
    const prevBtn = document.getElementById('btnPrevProductPage');
    const nextBtn = document.getElementById('btnNextProductPage');
    const totalPages = Math.max(1, Math.ceil(totalProducts / productsPerPage));

    currentProductPage = Math.min(currentProductPage, totalPages);

    if (pageInfo) {
        pageInfo.textContent = `Halaman ${currentProductPage} dari ${totalPages}`;
    }

    if (prevBtn) {
        prevBtn.disabled = currentProductPage === 1;
        prevBtn.className = currentProductPage === 1
            ? 'px-3 py-1.5 bg-slate-200 text-slate-400 rounded-lg text-xs font-semibold cursor-not-allowed'
            : 'px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg text-xs font-semibold hover:bg-slate-200';
    }

    if (nextBtn) {
        nextBtn.disabled = currentProductPage >= totalPages;
        nextBtn.className = currentProductPage >= totalPages
            ? 'px-3 py-1.5 bg-slate-200 text-slate-400 rounded-lg text-xs font-semibold cursor-not-allowed'
            : 'px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg text-xs font-semibold hover:bg-slate-200';
    }
}

function bindKasirProductSearch() {
    const searchInput = document.getElementById('searchKasirProduct');
    if (!searchInput || searchInput.dataset.bound === 'true') return;

    searchInput.dataset.bound = 'true';
    searchInput.addEventListener('input', (event) => {
        state.kasirProductSearch = (event.target.value || '').trim().toLowerCase();
        currentProductPage = 1;
        renderProducts(state.activeCategory || 'Semua');
    });
}

function bindProductPaginationControls() {
    const prevBtn = document.getElementById('btnPrevProductPage');
    const nextBtn = document.getElementById('btnNextProductPage');
    if (prevBtn && !prevBtn.dataset.bound) {
        prevBtn.dataset.bound = 'true';
        prevBtn.onclick = () => {
            if (currentProductPage > 1) {
                currentProductPage -= 1;
                renderProducts(state.activeCategory || 'Semua');
            }
        };
    }

    if (nextBtn && !nextBtn.dataset.bound) {
        nextBtn.dataset.bound = 'true';
        nextBtn.onclick = () => {
            const filtered = getVisibleKasirProducts();
            const totalPages = Math.max(1, Math.ceil(filtered.length / productsPerPage));
            if (currentProductPage < totalPages) {
                currentProductPage += 1;
                renderProducts(state.activeCategory || 'Semua');
            }
        };
    }
}

function bindKasirPaymentButtons() {
    const paymentButtons = document.querySelectorAll('.payment-method-btn');

    if (!state.paymentMethod) state.paymentMethod = 'cash';

    const updateButtonUI = () => {
        paymentButtons.forEach((button) => {
            const btnText = (button.innerText || '').toLowerCase();
            const method = button.dataset.paymentMethod || (btnText.includes('cash') || btnText.includes('tunai') ? 'cash' : 'rfid');
            const isSelected = state.paymentMethod === method;

            if (isSelected) {
                button.classList.add('bg-blue-600', 'text-white', 'border-blue-600');
                button.classList.remove('bg-slate-100', 'text-slate-700', 'border-slate-200');
            } else {
                button.classList.remove('bg-blue-600', 'text-white', 'border-blue-600');
                button.classList.add('bg-slate-100', 'text-slate-700', 'border-slate-200');
            }
        });

        ensureCashCalculatorUI();
    };

    paymentButtons.forEach((button) => {
        button.onclick = (e) => {
            e.preventDefault();
            const btnText = (button.innerText || '').toLowerCase();
            state.paymentMethod = button.dataset.paymentMethod || (btnText.includes('cash') || btnText.includes('tunai') ? 'cash' : 'rfid');
            updateButtonUI();
        };
    });

    updateButtonUI();
}

function getVisibleKasirProducts() {
    const searchQuery = (state.kasirProductSearch || '').trim().toLowerCase();
    const baseProducts = state.activeCategory === 'Semua'
        ? state.products
        : state.products.filter(p => p.category === state.activeCategory);

    if (!searchQuery) return baseProducts;

    return baseProducts.filter((product) => {
        const name = String(product.name || '').toLowerCase();
        const category = String(product.category || '').toLowerCase();
        return name.includes(searchQuery) || category.includes(searchQuery);
    });
}

function renderProducts(category = 'Semua') {
    state.activeCategory = category;
    const grid = document.getElementById('product-grid');
    if (!grid) return;

    const filtered = getVisibleKasirProducts();
    const totalPages = Math.max(1, Math.ceil(filtered.length / productsPerPage));
    currentProductPage = Math.min(currentProductPage, totalPages);

    const startIndex = (currentProductPage - 1) * productsPerPage;
    const paginatedProducts = filtered.slice(startIndex, startIndex + productsPerPage);
    updateProductPageControls(filtered.length);

    if (filtered.length === 0) {
        grid.innerHTML = `<div class="col-span-full text-center py-8 text-slate-400 text-xs">Tidak ada produk yang cocok dengan pencarian atau kategori ${category}.</div>`;
        return;
    }

    grid.innerHTML = paginatedProducts.map(p => {
        const stock = parseInt(p.stock) || 0;
        const isHabis = stock <= 0;

        return `
            <div onclick="${isHabis ? '' : `addToCart('${p.id}')`}" 
                 class="bg-slate-50 border border-slate-200/80 p-3 rounded-2xl hover:bg-blue-50/50 hover:border-blue-300 transition flex flex-col justify-between space-y-2 relative group ${isHabis ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}">
                <div class="flex items-center space-x-1 absolute top-2 right-2 bg-white/90 backdrop-blur-xs p-1 rounded-xl shadow-2xs border border-slate-200 z-10" onclick="event.stopPropagation()">
                    <button onclick="openEditProductModal('${p.id}')" class="text-blue-600 hover:text-blue-800 p-1 text-xs" title="Edit Produk">
                        <i class="fa-solid fa-pen"></i>
                    </button>
                    <button onclick="deleteProduct('${p.id}', '${p.name}')" class="text-rose-600 hover:text-rose-800 p-1 text-xs" title="Hapus Produk">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>

                <div class="flex items-center space-x-2 pr-12">
                    <div class="w-8 h-8 rounded-xl bg-white text-blue-600 flex items-center justify-center shadow-sm text-sm shrink-0">
                        <i class="fa-solid ${p.icon || 'fa-box'}"></i>
                    </div>
                    <div class="truncate">
                        <div class="font-bold text-slate-800 text-xs truncate">${p.name}</div>
                        <div class="text-[10px] text-slate-400">${p.category}</div>
                    </div>
                </div>

                <div class="flex justify-between items-center pt-1 border-t border-slate-200/50">
                    <div class="font-bold text-blue-600 text-xs">Rp ${parseInt(p.price).toLocaleString('id-ID')}</div>
                    <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${isHabis ? 'bg-rose-100 text-rose-700' : stock < 10 ? 'bg-amber-100 text-amber-700' : 'bg-slate-200 text-slate-700'}">
                        ${isHabis ? 'Stok Habis' : `Stok: ${stock}`}
                    </span>
                </div>
            </div>
        `;
    }).join('');
}

async function handleAddProductSubmit(e) {
    e.preventDefault();
    const name = document.getElementById('prod-name').value.trim();
    const category = document.getElementById('prod-category').value;
    const price = parseInt(document.getElementById('prod-price').value) || 0;
    const stock = parseInt(document.getElementById('prod-stock').value) || 0;
    const icon = document.getElementById('prod-icon').value;

    const { error } = await supabaseClient
        .from('products')
        .insert([{ name, category, price, stock, icon, school_id: Number(state.currentUser?.school_id || 8) }]);

    if (error) {
        showAlert('Gagal menambah produk: ' + error.message, 'error');
    } else {
        showAlert(`Produk <b>${name}</b> berhasil ditambahkan ke kategori ${category}!`, 'success');
        closeModal('modal-add-product');
        e.target.reset();

        state.activeCategory = 'Semua';
        filterCategory('Semua');
        await loadProducts();
    }
}

function openEditProductModal(id) {
    const prod = state.products.find(p => String(p.id) === String(id));
    if (!prod) return;

    document.getElementById('edit-prod-id').value = prod.id;
    document.getElementById('edit-prod-name').value = prod.name;
    document.getElementById('edit-prod-category').value = prod.category;
    document.getElementById('edit-prod-price').value = prod.price;
    document.getElementById('edit-prod-stock').value = prod.stock || 0;
    document.getElementById('edit-prod-icon').value = prod.icon || 'fa-box';

    openModal('modal-edit-product');
}

async function handleEditProductSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('edit-prod-id').value;
    const name = document.getElementById('edit-prod-name').value.trim();
    const category = document.getElementById('edit-prod-category').value;
    const price = parseInt(document.getElementById('edit-prod-price').value) || 0;
    const stock = parseInt(document.getElementById('edit-prod-stock').value) || 0;
    const icon = document.getElementById('edit-prod-icon').value;

    const { error } = await supabaseClient
        .from('products')
        .update({ name, category, price, stock, icon })
        .eq('id', id);

    if (error) {
        showAlert('Gagal update produk: ' + error.message, 'error');
    } else {
        showAlert(`Produk <b>${name}</b> berhasil diperbarui!`, 'success');
        closeModal('modal-edit-product');
        await loadProducts();
    }
}

async function deleteProduct(id, name) {
    if (!confirm(`Apakah kamu yakin ingin menghapus produk "${name}" dari katalog?`)) return;

    const { error } = await supabaseClient
        .from('products')
        .delete()
        .eq('id', id);

    if (error) {
        showAlert('Gagal menghapus produk: ' + error.message, 'error');
    } else {
        showAlert(`Produk <b>${name}</b> berhasil dihapus!`, 'success');
        await loadProducts();
    }
}

function filterCategory(cat) {
    currentProductPage = 1;
    document.querySelectorAll('.cat-btn').forEach(btn => {
        if (btn.innerText.trim() === cat) {
            btn.className = 'cat-btn px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-600 text-white';
        } else {
            btn.className = 'cat-btn px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-600 hover:bg-slate-200';
        }
    });
    renderProducts(cat);
}

async function onKasirScanRfid(directCode = '') {
    const rawInput = String(directCode || document.getElementById('kasir-rfid-input')?.value || '').trim();
    const input = rawInput.toLowerCase();

    if (!input) {
        state.activeKasirSantri = null;
        updateKasirSantriCard();
        return null;
    }

    // 1. Cari match di list lokal terlebih dahulu
    let santri = (state.santriList || []).find(s =>
        (s.rfid_code || '').toLowerCase() === input ||
        (s.rfid_tag || '').toLowerCase() === input ||
        (s.nis || '').toLowerCase() === input ||
        (s.full_name || s.name || '').toLowerCase().includes(input)
    );

    if (santri) {
        // TARIK SALDO & STATUS REAL-TIME REFRESH DARI SUPABASE
        const { data: freshData, error } = await supabaseClient
            .from('santri')
            .select('*')
            .eq('id', santri.id)
            .single();

        if (!error && freshData) {
            santri = {
                ...santri,
                ...freshData,
                saldo: Number(freshData.saldo ?? freshData.balance ?? 0),
                balance: Number(freshData.saldo ?? freshData.balance ?? 0)
            };

            const localIndex = (state.santriList || []).findIndex(s => String(s.id) === String(santri.id));
            if (localIndex !== -1) {
                state.santriList[localIndex] = santri;
            }
        }
    } else {
        // 2. Fallback: cari langsung ke Supabase jika kartu baru didaftarkan & belum ada di cache lokal
        const { data: dbMatches } = await supabaseClient
            .from('santri')
            .select('*')
            .or(`rfid_code.ilike.${rawInput},rfid_tag.ilike.${rawInput},nis.ilike.${rawInput}`)
            .limit(1);

        if (Array.isArray(dbMatches) && dbMatches.length > 0) {
            const freshData = dbMatches[0];
            santri = {
                ...freshData,
                saldo: Number(freshData.saldo ?? freshData.balance ?? 0),
                balance: Number(freshData.saldo ?? freshData.balance ?? 0)
            };
            if (!Array.isArray(state.santriList)) state.santriList = [];
            state.santriList.push(santri);
        }
    }

    state.activeKasirSantri = santri || null;
    updateKasirSantriCard();
    return state.activeKasirSantri;
}

function updateKasirSantriCard() {
    const card = document.getElementById('kasir-santri-card');
    const nameEl = document.getElementById('kasir-santri-name');
    const subEl = document.getElementById('kasir-santri-sub');
    const balEl = document.getElementById('kasir-santri-balance');

    if (!card || !nameEl || !subEl || !balEl) return;

    const santri = state.activeKasirSantri;

    if (santri) {
        card.className = 'bg-blue-50/80 border border-blue-200 rounded-3xl p-5 flex items-center justify-between transition';
        nameEl.innerText = santri.full_name || santri.name;
        nameEl.className = 'font-bold text-slate-900 text-base';
        subEl.innerText = `NIS: ${santri.nis || '-'} | Kelas: ${santri.kelas || '-'}`;
        const saldoVal = Number(santri.saldo ?? santri.balance ?? 0);
        balEl.innerText = `Rp ${saldoVal.toLocaleString('id-ID')}`;
        balEl.className = 'text-xl font-black text-blue-600';
    } else {
        card.className = 'bg-slate-100 border border-dashed border-slate-300 rounded-3xl p-5 flex items-center justify-between transition';
        nameEl.innerText = 'Belum Ada Santri Terpilih';
        nameEl.className = 'font-bold text-slate-700 text-base';
        subEl.innerText = 'Silakan tap kartu RFID atau ketik NIS santri di atas';
        balEl.innerText = 'Rp 0';
        balEl.className = 'text-xl font-black text-slate-400';
    }
}

function addToCart(productId) {
    if (isDuplicateCartClick('add', productId)) return;

    const prod = state.products.find(p => String(p.id) === String(productId));
    if (!prod) return;

    const stock = parseInt(prod.stock) || 0;
    const existing = state.cart.find(item => String(item.id) === String(productId));
    const currentQtyInCart = existing ? existing.qty : 0;

    if (currentQtyInCart + 1 > stock) {
        showAlert(`Stok "${prod.name}" tidak mencukupi! Sisa stok: ${stock}`, 'error');
        return;
    }

    if (existing) {
        existing.qty += 1;
    } else {
        state.cart.push({ ...prod, qty: 1 });
    }

    renderCart();
}

function clearCart() {
    state.cart = [];
    renderCart();
}

function increaseCartItem(productId) {
    if (isDuplicateCartClick('inc', productId)) return;

    const item = (state.cart || []).find(cartItem => String(cartItem.id) === String(productId));
    if (!item) return;

    const currentProduct = (state.products || []).find(p => String(p.id) === String(productId));
    const stock = parseInt(item.stock ?? currentProduct?.stock) || 0;
    const currentQty = parseInt(item.qty) || 0;

    if (currentQty + 1 > stock) {
        showAlert(`Stok "${item.name}" sudah maksimal. Sisa stok: ${stock}`, 'error');
        return;
    }

    item.qty = currentQty + 1;
    renderCart();
}

function decreaseCartItem(productId) {
    if (isDuplicateCartClick('dec', productId)) return;

    const itemIndex = (state.cart || []).findIndex(cartItem => String(cartItem.id) === String(productId));
    if (itemIndex < 0) return;

    const item = state.cart[itemIndex];
    const currentQty = parseInt(item.qty) || 0;
    if (currentQty <= 1) {
        state.cart.splice(itemIndex, 1);
    } else {
        item.qty = currentQty - 1;
    }
    renderCart();
}

function removeCartItem(productId) {
    state.cart = (state.cart || []).filter(item => String(item.id) !== String(productId));
    renderCart();
}

function renderCart() {
    const list = document.getElementById('cart-items-list');
    const totalEl = document.getElementById('cart-total-price');

    if (!state.cart || state.cart.length === 0) {
        if (list) list.innerHTML = '<div class="text-center text-slate-400 py-8">Keranjang masih kosong</div>';
        if (totalEl) totalEl.innerText = 'Rp 0';
        ensureCashCalculatorUI();
        return;
    }

    let total = 0;
    list.innerHTML = state.cart.map(item => {
        const qty = parseInt(item.qty) || 1;
        const itemTotal = Number(item.price || 0) * qty;
        total += itemTotal;
        return `
            <div class="flex items-center justify-between gap-3 border-b border-slate-100 py-3 last:border-b-0">
                <div class="min-w-0 flex-1">
                    <div class="truncate font-bold text-slate-800">${item.name}</div>
                    <div class="mt-0.5 text-[10px] text-slate-400">Rp ${Number(item.price || 0).toLocaleString('id-ID')} / item</div>
                </div>
                <div class="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                    <button type="button" onclick="decreaseCartItem('${item.id}')" class="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 font-bold text-slate-700 hover:bg-slate-100" title="Kurangi jumlah">-</button>
                    <span class="min-w-6 text-center font-extrabold text-slate-900">${qty}</span>
                    <button type="button" onclick="increaseCartItem('${item.id}')" class="flex h-7 w-7 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 font-bold text-blue-700 hover:bg-blue-100" title="Tambah jumlah">+</button>
                    <span class="ml-1 min-w-[72px] text-right font-extrabold text-slate-900">Rp ${itemTotal.toLocaleString('id-ID')}</span>
                    <button type="button" onclick="removeCartItem('${item.id}')" class="ml-1 flex h-7 w-7 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50" title="Hapus item"><i class="fa-solid fa-trash text-xs"></i></button>
                </div>
            </div>
        `;
    }).join('');

    if (totalEl) totalEl.innerText = `Rp ${total.toLocaleString('id-ID')}`;
    ensureCashCalculatorUI();
}

async function handleCheckout() {
    if (isCheckingOut) return false;

    if (!state.cart || state.cart.length === 0) {
        playKasirTapSound('error');
        showAlert('Keranjang belanja masih kosong!', 'error');
        return false;
    }

    const totalCost = getCartTotalCost();
    const paymentMethod = state.paymentMethod || 'cash';
    const selectedSantri = state.activeKasirSantri;

    // 1A. VALIDASI PEMBAYARAN CASH (CEK UANG DITERIMA & KEMBALIAN)
    let cashReceived = 0;
    let cashChange = 0;
    if (paymentMethod === 'cash') {
        cashReceived = getCashReceivedAmount();
        if (cashReceived <= 0) {
            playKasirTapSound('error');
            showAlert('Masukkan nominal uang tunai yang diterima (atau klik <b>Uang Pas</b>) terlebih dahulu!', 'error');
            document.getElementById('kasir-cash-received')?.focus();
            return false;
        }
        if (cashReceived < totalCost) {
            const kurang = totalCost - cashReceived;
            playKasirTapSound('error');
            showAlert(`Uang tunai kurang <b>Rp ${kurang.toLocaleString('id-ID')}</b> dari total pembayaran!`, 'error');
            document.getElementById('kasir-cash-received')?.focus();
            return false;
        }
        cashChange = cashReceived - totalCost;
    }

    // 1B. VALIDASI PEMBAYARAN RFID & UPDATE SALDO SANTRI
    let newBalance = 0;
    if (paymentMethod === 'rfid') {
        if (!selectedSantri) {
            playKasirTapSound('error');
            showAlert('Pilih / Tap kartu santri terlebih dahulu untuk pembayaran RFID!', 'error');
            return false;
        }

        if ((selectedSantri.status || 'Active').toLowerCase() !== 'active') {
            playKasirTapSound('error');
            showAlert(`Transaksi Ditolak: Kartu atas nama <b>${selectedSantri.full_name || selectedSantri.name}</b> sedang diblokir!`, 'error');
            return false;
        }

        const { data: latestSantri } = await supabaseClient
            .from('santri')
            .select('saldo, balance, status')
            .eq('id', selectedSantri.id)
            .single();

        if (latestSantri && String(latestSantri.status || 'Active').toLowerCase() !== 'active') {
            playKasirTapSound('error');
            showAlert(`Transaksi Ditolak: Kartu atas nama <b>${selectedSantri.full_name || selectedSantri.name}</b> sedang diblokir!`, 'error');
            return false;
        }

        const currentBalance = latestSantri
            ? Number(latestSantri.saldo ?? latestSantri.balance ?? 0)
            : Number(selectedSantri.saldo ?? selectedSantri.balance ?? 0);

        if (currentBalance < totalCost) {
            playKasirTapSound('error');
            showAlert(`Transaksi Ditolak: Saldo tidak mencukupi! Saldo: Rp ${currentBalance.toLocaleString('id-ID')}, Total: Rp ${totalCost.toLocaleString('id-ID')}`, 'error');
            return false;
        }

        isCheckingOut = true;
        newBalance = currentBalance - totalCost;

        const { error: balanceError } = await supabaseClient
            .from('santri')
            .update({ saldo: newBalance, balance: newBalance })
            .eq('id', selectedSantri.id);

        if (balanceError) {
            const { error: errSaldoOnly } = await supabaseClient.from('santri').update({ saldo: newBalance }).eq('id', selectedSantri.id);
            const { error: errBalOnly } = await supabaseClient.from('santri').update({ balance: newBalance }).eq('id', selectedSantri.id);
            if (errSaldoOnly && errBalOnly) {
                isCheckingOut = false;
                playKasirTapSound('error');
                showAlert('Gagal memotong saldo santri. Silakan coba lagi.', 'error');
                return false;
            }
        }

        selectedSantri.saldo = newBalance;
        selectedSantri.balance = newBalance;

        const santriInList = (state.santriList || []).find(s => String(s.id) === String(selectedSantri.id));
        if (santriInList) {
            santriInList.saldo = newBalance;
            santriInList.balance = newBalance;
        }
    } else {
        isCheckingOut = true;
    }

    try {
        // 2. POTONG STOK PRODUK DI SUPABASE
        for (const item of state.cart) {
            const product = state.products.find(p => String(p.id) === String(item.id));
            if (product) {
                const nextStock = Math.max(0, (Number(product.stock) || 0) - Number(item.qty || 0));
                await supabaseClient
                    .from('products')
                    .update({ stock: nextStock })
                    .eq('id', product.id);
            }
        }

        // 3. INSERT TRANSAKSI BERSIH
        const currentSantriId = selectedSantri ? String(selectedSantri.id) : null;
        const payload = {
            santri_id: currentSantriId,
            total_amount: Number(totalCost),
            type: paymentMethod === 'rfid' ? 'RFID' : 'Cash',
            items: state.cart.map(item => ({
                name: item.name,
                qty: Number(item.qty || 1),
                price: Number(item.price || 0)
            })),
            created_at: new Date().toISOString()
        };

        const { error: insertError } = await supabaseClient
            .from('transactions')
            .insert([payload]);

        if (insertError) {
            playKasirTapSound('error');
            showAlert(`Transaksi gagal: ${insertError.message}`, 'error');
            return false;
        }

        const namaSantri = selectedSantri
            ? (selectedSantri.full_name || selectedSantri.name)
            : '';

        const receiptSnapshot = {
            date: new Date(),
            method: paymentMethod === 'rfid' ? 'RFID' : 'Cash',
            santriName: namaSantri || 'Umum (Tunai)',
            santriNis: selectedSantri?.nis || '',
            items: state.cart.map(item => ({
                name: item.name,
                qty: Number(item.qty || 1),
                price: Number(item.price || 0)
            })),
            total: Number(totalCost),
            remainingBalance: paymentMethod === 'rfid' ? Number(newBalance) : null,
            cashReceived: paymentMethod === 'cash' ? Number(cashReceived) : null,
            cashChange: paymentMethod === 'cash' ? Number(cashChange) : null
        };

        const successMessage = paymentMethod === 'cash'
            ? `Pembayaran Cash Rp ${totalCost.toLocaleString('id-ID')} Berhasil! Kembalian: <b>Rp ${cashChange.toLocaleString('id-ID')}</b>`
            : `Transaksi Berhasil! <b>${namaSantri}</b> membayar Rp ${totalCost.toLocaleString('id-ID')} | Sisa Saldo: <b>Rp ${newBalance.toLocaleString('id-ID')}</b>`;

        playKasirTapSound('success');
        showAlert(successMessage, 'success');
        showKasirReceiptModal(receiptSnapshot);

        // 4. RESET KERANJANG, INPUT TUNAI, DATA SANTRI TERPILIH, & UPDATE UI
        state.cart = [];
        state.activeKasirSantri = null;
        state.selectedSantri = null;
        setKasirCashAmount(0);

        const resetSantriUI = () => {
            state.activeKasirSantri = null;
            state.selectedSantri = null;
            const rfidInput = document.getElementById('kasir-rfid-input');
            if (rfidInput) rfidInput.value = '';
            updateKasirSantriCard();
        };

        resetSantriUI();
        renderCart();

        await loadProducts();
        await loadKasirTransactionHistory();

        if (typeof loadSantriData === 'function') await loadSantriData();
        if (typeof loadSantri === 'function') await loadSantri();

        resetSantriUI();
        return true;
    } finally {
        isCheckingOut = false;
    }
}

async function loadKasirTransactionHistory() {
    try {
        const { data: historyData, error } = await supabaseClient
            .from('transactions')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) throw error;

        state.kasirTransactionHistory = Array.isArray(historyData) ? historyData : [];
        renderKasirTransactionHistory();
        return state.kasirTransactionHistory;
    } catch (err) {
        console.error('Gagal memuat riwayat transaksi kasir:', err);
        state.kasirTransactionHistory = [];
        renderKasirTransactionHistory();
        return [];
    }
}

function getKasirHistoryDateKey(createdAt) {
    if (!createdAt) return '';
    const date = new Date(createdAt);
    if (Number.isNaN(date.getTime())) return '';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function getKasirPaymentMethod(item) {
    const rawType = String(item.type || item.payment_method || item.payment_type || '').trim().toLowerCase();
    if (rawType === 'top-up' || rawType === 'topup' || rawType === 'top_up') return 'Top-Up';
    if (['rfid', 'tap', 'tap rfid', 'saldo'].includes(rawType) || item.payment_type === 'rfid') return 'RFID';
    if (['cash', 'tunai', 'cash / tunai'].includes(rawType) || item.payment_type === 'cash') return 'Cash';
    if (rawType === 'kasir / pos' || rawType === 'belanja' || rawType === 'purchase') {
        return item.santri_id ? 'RFID' : 'Cash';
    }
    return item.santri_id ? 'RFID' : 'Cash';
}

function bindKasirHistoryFilters() {
    if (!state.kasirHistoryState) {
        state.kasirHistoryState = { page: 1, pageSize: 10, quick: 'all', dateFrom: '', dateTo: '' };
    }

    const quickButtons = document.querySelectorAll('[data-kasir-history-filter]');
    quickButtons.forEach(button => {
        if (button.dataset.bound === 'true') return;
        button.dataset.bound = 'true';
        button.onclick = () => {
            state.kasirHistoryState.quick = button.dataset.kasirHistoryFilter || 'all';
            state.kasirHistoryState.dateFrom = '';
            state.kasirHistoryState.dateTo = '';
            const dateFrom = document.getElementById('kasir-history-date-from');
            const dateTo = document.getElementById('kasir-history-date-to');
            if (dateFrom) dateFrom.value = '';
            if (dateTo) dateTo.value = '';
            state.kasirHistoryState.page = 1;
            renderKasirTransactionHistory();
        };
    });

    const dateFrom = document.getElementById('kasir-history-date-from');
    const dateTo = document.getElementById('kasir-history-date-to');
    [dateFrom, dateTo].forEach(input => {
        if (!input || input.dataset.bound === 'true') return;
        input.dataset.bound = 'true';
        input.addEventListener('change', () => {
            state.kasirHistoryState.quick = 'all';
            state.kasirHistoryState.dateFrom = dateFrom?.value || '';
            state.kasirHistoryState.dateTo = dateTo?.value || '';
            state.kasirHistoryState.page = 1;
            renderKasirTransactionHistory();
        });
    });

    const resetBtn = document.getElementById('kasir-history-reset');
    if (resetBtn && resetBtn.dataset.bound !== 'true') {
        resetBtn.dataset.bound = 'true';
        resetBtn.onclick = () => {
            state.kasirHistoryState = { page: 1, pageSize: 10, quick: 'all', dateFrom: '', dateTo: '' };
            if (dateFrom) dateFrom.value = '';
            if (dateTo) dateTo.value = '';
            renderKasirTransactionHistory();
        };
    }

    const prevBtn = document.getElementById('kasir-history-prev');
    const nextBtn = document.getElementById('kasir-history-next');
    if (prevBtn && prevBtn.dataset.bound !== 'true') {
        prevBtn.dataset.bound = 'true';
        prevBtn.onclick = () => {
            if (state.kasirHistoryState.page > 1) {
                state.kasirHistoryState.page -= 1;
                renderKasirTransactionHistory();
            }
        };
    }
    if (nextBtn && nextBtn.dataset.bound !== 'true') {
        nextBtn.dataset.bound = 'true';
        nextBtn.onclick = () => {
            const filtered = getFilteredKasirHistory();
            const totalPages = Math.max(1, Math.ceil(filtered.length / state.kasirHistoryState.pageSize));
            if (state.kasirHistoryState.page < totalPages) {
                state.kasirHistoryState.page += 1;
                renderKasirTransactionHistory();
            }
        };
    }
}

function getFilteredKasirHistory() {
    const history = state.kasirTransactionHistory || [];
    const filterState = state.kasirHistoryState || { quick: 'all', dateFrom: '', dateTo: '' };
    const now = new Date();
    const today = getKasirHistoryDateKey(now);

    return history.filter(item => {
        const dateKey = getKasirHistoryDateKey(item.created_at);
        if (!dateKey) return false;

        if (filterState.dateFrom || filterState.dateTo) {
            const from = filterState.dateFrom || '0000-00-00';
            const to = filterState.dateTo || '9999-12-31';
            return dateKey >= from && dateKey <= to;
        }

        if (filterState.quick === 'today') return dateKey === today;
        if (filterState.quick === 'week') {
            const weekAgo = new Date(now);
            weekAgo.setDate(now.getDate() - 6);
            return dateKey >= getKasirHistoryDateKey(weekAgo) && dateKey <= today;
        }
        return true;
    });
}

function renderKasirTransactionHistory() {
    const tbody = document.getElementById('kasir-transaction-history-body');
    if (!tbody) return;

    bindKasirHistoryFilters();
    const history = getFilteredKasirHistory();
    const filterState = state.kasirHistoryState;
    const totalPages = Math.max(1, Math.ceil(history.length / filterState.pageSize));
    filterState.page = Math.min(filterState.page, totalPages);

    if (history.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="px-4 py-6 text-center text-slate-400 text-xs">Tidak ada transaksi pada filter yang dipilih.</td></tr>';
    } else {
        const startIndex = (filterState.page - 1) * filterState.pageSize;
        const paginated = history.slice(startIndex, startIndex + filterState.pageSize);

        tbody.innerHTML = paginated.map((item) => {
            const createdAt = item.created_at || new Date().toISOString();
            const method = getKasirPaymentMethod(item);
            const total = Number(item.total_amount ?? item.amount ?? 0);
            const items = Array.isArray(item.items) ? item.items : (typeof item.items === 'string' ? (() => { try { return JSON.parse(item.items); } catch (_) { return []; } })() : []);
            const itemSummary = items.slice(0, 2).map(i => i.name || i.product_name || i.item_name).filter(Boolean).join(', ');
            const santri = (state.santriList || []).find(s => String(s.id) === String(item.santri_id));
            const santriName = santri ? (santri.full_name || santri.name) : '';
            const subText = santriName || itemSummary || item.kasir_name || 'Kantin Pesantren';

            const badgeClass = method === 'RFID'
                ? 'bg-indigo-100 text-indigo-700'
                : method === 'Top-Up'
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-emerald-100 text-emerald-700';

            return `
                <tr class="hover:bg-slate-50">
                    <td class="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">${new Date(createdAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                    <td class="px-4 py-3">
                        <div class="font-bold text-slate-800 text-xs">Kantin Pesantren</div>
                        <div class="text-[10px] text-slate-400 mt-0.5 truncate max-w-[220px]">${subText}</div>
                    </td>
                    <td class="px-4 py-3"><span class="inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${badgeClass}">${method}</span></td>
                    <td class="px-4 py-3 font-bold text-slate-900 text-xs text-right whitespace-nowrap">Rp ${total.toLocaleString('id-ID')}</td>
                </tr>
            `;
        }).join('');
    }

    const startIndex = history.length === 0 ? 0 : (filterState.page - 1) * filterState.pageSize + 1;
    const endIndex = history.length === 0 ? 0 : Math.min(filterState.page * filterState.pageSize, history.length);
    const pageInfo = document.getElementById('kasir-history-page-info');
    const pageLabel = document.getElementById('kasir-history-page-label');
    const prevBtn = document.getElementById('kasir-history-prev');
    const nextBtn = document.getElementById('kasir-history-next');
    if (pageInfo) pageInfo.textContent = `Menampilkan ${startIndex} - ${endIndex} dari ${history.length} transaksi`;
    if (pageLabel) pageLabel.textContent = `Hal ${filterState.page} / ${totalPages}`;
    if (prevBtn) prevBtn.disabled = filterState.page === 1;
    if (nextBtn) nextBtn.disabled = filterState.page >= totalPages;

    document.querySelectorAll('[data-kasir-history-filter]').forEach(button => {
        const active = (filterState.quick === (button.dataset.kasirHistoryFilter || 'all')) && !filterState.dateFrom && !filterState.dateTo;
        button.className = `kasir-history-filter px-3 py-2 rounded-xl text-xs font-bold ${active ? 'bg-blue-600 text-white' : 'bg-white text-slate-600 border border-slate-200'}`;
    });
}

// =========================================================================
// INTEGRASI HARDWARE ESP32 (REALTIME + FALLBACK POLLING ANTI-PUTUS)
// =========================================================================
async function processIncomingRfidCode(rawCode) {
    const scannedCode = String(rawCode || '').trim();
    if (!scannedCode || window.__sakuinIsProcessingRfid) return;

    const now = Date.now();
    if (
        window.__sakuinLastRfidHandled &&
        window.__sakuinLastRfidHandled.code === scannedCode &&
        (now - window.__sakuinLastRfidHandled.time) < 2000
    ) {
        return;
    }

    window.__sakuinIsProcessingRfid = true;
    window.__sakuinLastRfidHandled = { code: scannedCode, time: now };
    console.log('[HARDWARE TAP] RFID Terdeteksi:', scannedCode);

    try {
        // Kosongkan kembali rfid_scans segera agar tap kartu yang sama berikutnya tetap terbaca
        await supabaseClient
            .from('rfid_scans')
            .update({ rfid_code: '' })
            .eq('id', 1);

        const rfidInput = document.getElementById('kasir-rfid-input');
        if (rfidInput) {
            rfidInput.value = scannedCode;
        }

        state.paymentMethod = 'rfid';
        if (typeof bindKasirPaymentButtons === 'function') {
            bindKasirPaymentButtons();
        }

        const santri = await onKasirScanRfid(scannedCode);

        if (!santri) {
            playKasirTapSound('error');
            if (rfidInput) rfidInput.value = '';
            showAlert(`Kartu RFID (<b>${scannedCode}</b>) belum terdaftar pada santri mana pun!`, 'error');
            return;
        }

        const nama = santri.full_name || santri.name;
        const statusKartu = (santri.status || 'Active').toLowerCase();

        if (statusKartu !== 'active') {
            state.activeKasirSantri = null;
            updateKasirSantriCard();
            if (rfidInput) rfidInput.value = '';
            playKasirTapSound('error');
            showAlert(`Kartu milik <b>${nama}</b> dalam status <b>DIBLOKIR</b>!`, 'error');
            return;
        }

        const saldoSantri = Number(santri.saldo ?? santri.balance ?? 0);
        const totalBelanja = getCartTotalCost();

        if (totalBelanja > 0 && saldoSantri < totalBelanja) {
            playKasirTapSound('error');
            showAlert(
                `Kartu <b>${nama}</b> terbaca, namun saldo (Rp ${saldoSantri.toLocaleString('id-ID')}) kurang dari total belanja (Rp ${totalBelanja.toLocaleString('id-ID')})!`,
                'error'
            );
        } else {
            playKasirTapSound('scan');
            showAlert(
                `Kartu Terbaca: <b>${nama}</b> terpilih! Klik <b>Bayar Sekarang</b> untuk memproses pembayaran.`,
                'success'
            );
        }
    } finally {
        setTimeout(() => {
            window.__sakuinIsProcessingRfid = false;
        }, 600);
    }
}

function startKasirRfidFallbackPolling() {
    if (window.__sakuinRfidPollTimer) return;

    window.__sakuinRfidPollTimer = setInterval(async () => {
        if (typeof supabaseClient === 'undefined') return;
        if (window.__sakuinIsProcessingRfid) return;

        // Jalankan hanya saat komponen kasir aktif di halaman
        const isKasirVisible = Boolean(
            document.getElementById('kasir-santri-card') ||
            document.getElementById('product-grid')
        );
        if (!isKasirVisible) return;

        try {
            const { data, error } = await supabaseClient
                .from('rfid_scans')
                .select('rfid_code')
                .eq('id', 1)
                .single();

            if (!error && data && data.rfid_code && String(data.rfid_code).trim() !== '') {
                await processIncomingRfidCode(data.rfid_code);
            }
        } catch (_) {
            // Abaikan error sementara jaringan
        }
    }, 1500);
}

function initKasirRfidRealtime() {
    startKasirRfidFallbackPolling();

    if (typeof supabaseClient === 'undefined') {
        setTimeout(initKasirRfidRealtime, 1000);
        return;
    }
    if (window.__sakuinRfidChannel) return;

    window.__sakuinRfidChannel = supabaseClient
        .channel('kasir-rfid-listener')
        .on(
            'postgres_changes',
            {
                event: 'UPDATE',
                schema: 'public',
                table: 'rfid_scans',
                filter: 'id=eq.1'
            },
            async (payload) => {
                const scannedCode = (payload.new?.rfid_code || '').trim();
                if (!scannedCode) return;
                await processIncomingRfidCode(scannedCode);
            }
        )
        .subscribe((status) => {
            console.log('[REALTIME STATUS] RFID Listener:', status);
            if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
                window.__sakuinRfidChannel = null;
                setTimeout(initKasirRfidRealtime, 3000);
            }
        });
}

function cleanupDuplicateBottomCatalog() {
    const catalogTab = document.getElementById('kasirTabCatalog');
    const catalogPanel = document.getElementById('kasirCatalogPanel');
    const historyTab = document.getElementById('kasirTabHistory');
    const historyPanel = document.getElementById('kasirHistoryPanel');

    if (catalogTab) catalogTab.remove();
    if (catalogPanel) catalogPanel.remove();

    if (historyTab) {
        historyTab.onclick = null;
        historyTab.className = 'px-3 py-2 rounded-xl text-xs font-bold bg-blue-600 text-white cursor-default';
    }
    if (historyPanel) {
        historyPanel.classList.remove('hidden');
    }
}

window.loadProducts = loadProducts;
window.renderProducts = renderProducts;
window.handleAddProductSubmit = handleAddProductSubmit;
window.openEditProductModal = openEditProductModal;
window.handleEditProductSubmit = handleEditProductSubmit;
window.deleteProduct = deleteProduct;
window.filterCategory = filterCategory;
window.onKasirScanRfid = onKasirScanRfid;
window.updateKasirSantriCard = updateKasirSantriCard;
window.addToCart = addToCart;
window.clearCart = clearCart;
window.increaseCartItem = increaseCartItem;
window.decreaseCartItem = decreaseCartItem;
window.removeCartItem = removeCartItem;
window.renderCart = renderCart;
window.handleCheckout = handleCheckout;
window.loadKasirTransactionHistory = loadKasirTransactionHistory;
window.renderKasirTransactionHistory = renderKasirTransactionHistory;
window.setKasirTab = setKasirTab;
window.bindKasirProductSearch = bindKasirProductSearch;
window.bindKasirPaymentButtons = bindKasirPaymentButtons;
window.setKasirHistoryQuickFilter = setKasirHistoryQuickFilter;
window.setKasirHistoryDateRange = setKasirHistoryDateRange;
window.resetKasirHistoryFilter = resetKasirHistoryFilter;
window.changeKasirHistoryPage = changeKasirHistoryPage;
window.bindKasirHistoryFilters = bindKasirHistoryFilters;
window.getFilteredKasirHistory = getFilteredKasirHistory;
window.showKasirReceiptModal = showKasirReceiptModal;
window.closeKasirReceiptModal = closeKasirReceiptModal;
window.setKasirCashAmount = setKasirCashAmount;
window.setKasirCashExact = setKasirCashExact;
window.updateKasirCashChange = updateKasirCashChange;
window.ensureCashCalculatorUI = ensureCashCalculatorUI;
window.initKasirRfidRealtime = initKasirRfidRealtime;

document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
        cleanupDuplicateBottomCatalog();
        bindKasirHistoryFilters();
        initKasirRfidRealtime();
        ensureCashCalculatorUI();
    }, 500);
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        closeKasirReceiptModal();
    }
});

function setKasirHistoryQuickFilter(range) {
    if (!state.kasirHistoryState) state.kasirHistoryState = { page: 1, pageSize: 10, quick: 'all', dateFrom: '', dateTo: '' };
    state.kasirHistoryState.quick = range || 'all';
    state.kasirHistoryState.dateFrom = '';
    state.kasirHistoryState.dateTo = '';
    state.kasirHistoryState.page = 1;

    const dateFrom = document.getElementById('kasir-history-date-from');
    const dateTo = document.getElementById('kasir-history-date-to');
    if (dateFrom) dateFrom.value = '';
    if (dateTo) dateTo.value = '';
    renderKasirTransactionHistory();
}

function setKasirHistoryDateRange(value, side) {
    if (!state.kasirHistoryState) state.kasirHistoryState = { page: 1, pageSize: 10, quick: 'all', dateFrom: '', dateTo: '' };
    if (side === 'from') state.kasirHistoryState.dateFrom = value || '';
    if (side === 'to') state.kasirHistoryState.dateTo = value || '';
    state.kasirHistoryState.quick = 'all';
    state.kasirHistoryState.page = 1;
    renderKasirTransactionHistory();
}

function resetKasirHistoryFilter() {
    state.kasirHistoryState = { page: 1, pageSize: 10, quick: 'all', dateFrom: '', dateTo: '' };
    const dateFrom = document.getElementById('kasir-history-date-from');
    const dateTo = document.getElementById('kasir-history-date-to');
    if (dateFrom) dateFrom.value = '';
    if (dateTo) dateTo.value = '';
    renderKasirTransactionHistory();
}

function changeKasirHistoryPage(direction) {
    if (!state.kasirHistoryState) state.kasirHistoryState = { page: 1, pageSize: 10, quick: 'all', dateFrom: '', dateTo: '' };
    const filtered = getFilteredKasirHistory();
    const totalPages = Math.max(1, Math.ceil(filtered.length / state.kasirHistoryState.pageSize));
    const nextPage = state.kasirHistoryState.page + Number(direction || 0);
    if (nextPage >= 1 && nextPage <= totalPages) {
        state.kasirHistoryState.page = nextPage;
        renderKasirTransactionHistory();
    }
}

function setKasirTab(panelName) {
    const historyPanel = document.getElementById('kasirHistoryPanel');
    const historyTab = document.getElementById('kasirTabHistory');

    cleanupDuplicateBottomCatalog();

    if (historyTab) {
        historyTab.className = 'px-3 py-2 rounded-xl text-xs font-bold bg-blue-600 text-white cursor-default';
    }
    if (historyPanel) {
        historyPanel.classList.remove('hidden');
    }
    bindKasirHistoryFilters();
    renderKasirTransactionHistory();
}