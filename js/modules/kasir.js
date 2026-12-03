let currentProductPage = 1;
const productsPerPage = 6;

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

async function onKasirScanRfid() {
    const input = document.getElementById('kasir-rfid-input').value.trim().toLowerCase();

    if (!input) {
        state.activeKasirSantri = null;
        updateKasirSantriCard();
        return;
    }

    // Cari match di list lokal
    let santri = (state.santriList || []).find(s =>
        (s.rfid_code || '').toLowerCase() === input ||
        (s.rfid_tag || '').toLowerCase() === input ||
        (s.nis || '').toLowerCase() === input ||
        (s.full_name || s.name || '').toLowerCase().includes(input)
    );

    if (santri) {
        // TARIK SALDO REAL-TIME REFRESH DARI SUPABASE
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
    }

    state.activeKasirSantri = santri || null;
    updateKasirSantriCard();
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
}

async function handleCheckout() {
    if (!state.cart || state.cart.length === 0) {
        showAlert('Keranjang belanja masih kosong!', 'error');
        return;
    }

    const totalCost = state.cart.reduce((sum, item) => sum + (Number(item.price || 0) * Number(item.qty || 1)), 0);
    const paymentMethod = state.paymentMethod || 'cash';
    const selectedSantri = state.activeKasirSantri;

    // 1. VALIDASI PEMBAYARAN RFID & UPDATE SALDO SANTRI
    let newBalance = 0;
    if (paymentMethod === 'rfid') {
        if (!selectedSantri) {
            showAlert('Pilih / Scan santri terlebih dahulu untuk pembayaran RFID!', 'error');
            return;
        }

        if ((selectedSantri.status || 'Active').toLowerCase() !== 'active') {
            showAlert(`Kartu atas nama <b>${selectedSantri.full_name || selectedSantri.name}</b> sedang diblokir!`, 'error');
            return;
        }

        const currentBalance = Number(selectedSantri.saldo ?? selectedSantri.balance ?? 0);
        if (currentBalance < totalCost) {
            showAlert(`Saldo santri tidak cukup! Saldo: Rp ${currentBalance.toLocaleString('id-ID')}, Total: Rp ${totalCost.toLocaleString('id-ID')}`, 'error');
            return;
        }

        newBalance = currentBalance - totalCost;

        const { error: balanceError } = await supabaseClient
            .from('santri')
            .update({ saldo: newBalance, balance: newBalance })
            .eq('id', selectedSantri.id);

        if (balanceError) {
            await supabaseClient.from('santri').update({ saldo: newBalance }).eq('id', selectedSantri.id);
            await supabaseClient.from('santri').update({ balance: newBalance }).eq('id', selectedSantri.id);
        }

        selectedSantri.saldo = newBalance;
        selectedSantri.balance = newBalance;

        const santriInList = (state.santriList || []).find(s => String(s.id) === String(selectedSantri.id));
        if (santriInList) {
            santriInList.saldo = newBalance;
            santriInList.balance = newBalance;
        }
    }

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
        showAlert(`Transaksi gagal: ${insertError.message}`, 'error');
        return;
    }

    const successMessage = paymentMethod === 'cash'
        ? `Pembayaran Cash Rp ${totalCost.toLocaleString('id-ID')} Berhasil!`
        : `Pembayaran RFID Rp ${totalCost.toLocaleString('id-ID')} Berhasil! Sisa Saldo: Rp ${newBalance.toLocaleString('id-ID')}`;

    showAlert(successMessage, 'success');

    // 4. RESET KERANJANG, RESET DATA SANTRI TERPILIH (SEBELUM & SESUDAH SYNC), & UPDATE UI
    state.cart = [];
    state.activeKasirSantri = null;
    state.selectedSantri = null;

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

    // Paksa reset ulang setelah semua data selesai di-sync
    resetSantriUI();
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
// INTEGRASI HARDWARE ESP32 (SUPABASE REALTIME LISTENER)
// =========================================================================
let rfidRealtimeChannel = null;

function initKasirRfidRealtime() {
    if (typeof supabaseClient === 'undefined') return;
    if (rfidRealtimeChannel) return;

    rfidRealtimeChannel = supabaseClient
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

                console.log('[HARDWARE TAP] RFID Terdeteksi:', scannedCode);

                // 1. Masukkan UID ke kolom input kasir
                const rfidInput = document.getElementById('kasir-rfid-input');
                if (rfidInput) {
                    rfidInput.value = scannedCode;
                }

                // 2. Otomatis pindah metode pembayaran ke RFID
                state.paymentMethod = 'rfid';
                if (typeof bindKasirPaymentButtons === 'function') {
                    bindKasirPaymentButtons();
                }

                // 3. Jalankan pencarian & tarik saldo terbaru santri
                await onKasirScanRfid();

                // 4. Beri notifikasi & validasi status kartu / saldo saat tap
                if (state.activeKasirSantri) {
                    const nama = state.activeKasirSantri.full_name || state.activeKasirSantri.name;
                    const statusKartu = (state.activeKasirSantri.status || 'Active').toLowerCase();

                    if (statusKartu !== 'active') {
                        state.activeKasirSantri = null;
                        updateKasirSantriCard();
                        showAlert(`Kartu milik <b>${nama}</b> dalam status <b>DIBLOKIR</b>!`, 'error');
                    } else {
                        const saldoSantri = Number(state.activeKasirSantri.saldo ?? state.activeKasirSantri.balance ?? 0);
                        const totalBelanja = (state.cart || []).reduce((sum, item) => sum + (Number(item.price || 0) * Number(item.qty || 1)), 0);

                        if (totalBelanja > 0 && saldoSantri < totalBelanja) {
                            showAlert(`Kartu <b>${nama}</b> terbaca, namun saldo (Rp ${saldoSantri.toLocaleString('id-ID')}) kurang dari total belanja (Rp ${totalBelanja.toLocaleString('id-ID')})!`, 'error');
                        } else {
                            showAlert(`Kartu Terbaca: <b>${nama}</b> berhasil dipilih!`, 'success');
                        }
                    }
                } else {
                    showAlert(`Kartu RFID (<b>${scannedCode}</b>) belum terdaftar pada santri mana pun!`, 'error');
                }

                // 5. Kosongkan kembali rfid_scans agar tap kartu yang sama berikutnya tetap terpicu
                await supabaseClient
                    .from('rfid_scans')
                    .update({ rfid_code: '' })
                    .eq('id', 1);
            }
        )
        .subscribe((status) => {
            console.log('[REALTIME STATUS] RFID Listener:', status);
        });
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

document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
        bindKasirHistoryFilters();
        initKasirRfidRealtime();
    }, 800);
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
    const catalogPanel = document.getElementById('kasirCatalogPanel');
    const historyPanel = document.getElementById('kasirHistoryPanel');
    const catalogTab = document.getElementById('kasirTabCatalog');
    const historyTab = document.getElementById('kasirTabHistory');

    if (!catalogPanel || !historyPanel || !catalogTab || !historyTab) return;

    const showHistory = panelName === 'history';
    catalogPanel.classList.toggle('hidden', showHistory);
    historyPanel.classList.toggle('hidden', !showHistory);

    if (showHistory) {
        catalogTab.className = 'kasir-tab-btn px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-600 hover:bg-slate-200';
        historyTab.className = 'kasir-tab-btn px-3 py-2 rounded-xl text-xs font-bold bg-blue-600 text-white';
        bindKasirHistoryFilters();
        renderKasirTransactionHistory();
    } else {
        catalogTab.className = 'kasir-tab-btn px-3 py-2 rounded-xl text-xs font-bold bg-blue-600 text-white';
        historyTab.className = 'kasir-tab-btn px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-600 hover:bg-slate-200';
    }
}