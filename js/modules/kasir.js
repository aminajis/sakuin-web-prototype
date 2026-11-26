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
        const itemTotal = Number(item.price || 0) * Number(item.qty || 1);
        total += itemTotal;
        return `
            <div class="py-2 flex justify-between items-center">
                <div>
                    <div class="font-bold text-slate-800">${item.name}</div>
                    <div class="text-[10px] text-slate-400">Rp ${Number(item.price).toLocaleString('id-ID')} x ${item.qty}</div>
                </div>
                <div class="font-bold text-slate-900">Rp ${itemTotal.toLocaleString('id-ID')}</div>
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

        if (state.activeKasirSantri) {
            state.activeKasirSantri.saldo = newBalance;
            state.activeKasirSantri.balance = newBalance;
        }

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

    // 3. INSERT TRANSAKSI BERSIH (HANYA FIELD BERIKUT HARUS SESUAI SKEMA SUPABASE)
    const currentSantriId = selectedSantri ? String(selectedSantri.id) : null;
    const payload = {
        santri_id: currentSantriId,
        total_amount: Number(totalCost),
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

    // 4. RESET KERANJANG & SYNC UI
    state.cart = [];
    const rfidInput = document.getElementById('kasir-rfid-input');
    if (rfidInput) rfidInput.value = '';

    renderCart();
    updateKasirSantriCard();
    await loadProducts();
    await loadKasirTransactionHistory();

    if (typeof loadSantriData === 'function') await loadSantriData();
    if (typeof loadSantri === 'function') await loadSantri();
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

function renderKasirTransactionHistory() {
    const tbody = document.getElementById('kasir-transaction-history-body');
    if (!tbody) return;

    const history = state.kasirTransactionHistory || [];
    if (history.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="px-4 py-6 text-center text-slate-400 text-xs">Belum ada transaksi kantin untuk saat ini.</td></tr>';
        return;
    }

    tbody.innerHTML = history.map((item) => {
        const createdAt = item.created_at || new Date().toISOString();
        const paymentType = item.payment_type === 'cash' ? 'Cash / Tunai' : (item.payment_type ? 'RFID / Tap Kartu' : 'Kasir / POS');
        const total = Number(item.total_amount ?? item.amount ?? 0);

        return `
            <tr class="hover:bg-slate-50">
                <td class="px-4 py-3 text-xs text-slate-600">${new Date(createdAt).toLocaleString('id-ID')}</td>
                <td class="px-4 py-3 font-bold text-slate-800 text-xs">Kantin Pesantren</td>
                <td class="px-4 py-3 text-xs font-semibold ${item.payment_type === 'cash' ? 'text-amber-600' : 'text-blue-600'}">${paymentType}</td>
                <td class="px-4 py-3 font-bold text-slate-900 text-xs">Rp ${total.toLocaleString('id-ID')}</td>
            </tr>
        `;
    }).join('');
}

function setKasirTab(panelName) {
    const catalogPanel = document.getElementById('kasirCatalogPanel');
    const historyPanel = document.getElementById('kasirHistoryPanel');
    const tabCatalog = document.getElementById('kasirTabCatalog');
    const tabHistory = document.getElementById('kasirTabHistory');

    if (!catalogPanel || !historyPanel || !tabCatalog || !tabHistory) return;

    const isHistory = panelName === 'history';
    catalogPanel.classList.toggle('hidden', isHistory);
    historyPanel.classList.toggle('hidden', !isHistory);
    tabCatalog.className = `kasir-tab-btn px-3 py-2 rounded-xl text-xs font-bold ${isHistory ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-blue-600 text-white'}`;
    tabHistory.className = `kasir-tab-btn px-3 py-2 rounded-xl text-xs font-bold ${isHistory ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`;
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
window.renderCart = renderCart;
window.handleCheckout = handleCheckout;
window.loadKasirTransactionHistory = loadKasirTransactionHistory;
window.renderKasirTransactionHistory = renderKasirTransactionHistory;
window.setKasirTab = setKasirTab;
window.bindKasirProductSearch = bindKasirProductSearch;
window.bindKasirPaymentButtons = bindKasirPaymentButtons;