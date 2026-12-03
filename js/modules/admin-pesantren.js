async function loadSantriData() {
    try {
        const currentUser = state.currentUser || {};
        const role = String(currentUser.role || '').toLowerCase();

        if (!['admin', 'kasir_warung', 'kasir', 'wali_santri'].includes(role)) {
            state.santriList = [];
            renderSantriTable();
            renderRfidTable();
            renderTopUpSelect();
            renderAdminRealtimeFeed();
            updateDashboardStats();
            return;
        }

        const { data, error } = await supabaseClient
            .from('santri')
            .select('*')
            .order('id', { ascending: true });

        state.santriList = error || !data ? [] : data;
        await syncSchoolSantriCounts();
        await loadSuperAdminStats();
        renderSantriTable();
        renderRfidTable();
        renderTopUpSelect();
        renderAdminRealtimeFeed();
        updateDashboardStats();
    } catch (err) {
        state.santriList = [];
        await syncSchoolSantriCounts();
        await loadSuperAdminStats();
        renderSantriTable();
        renderRfidTable();
        renderTopUpSelect();
        renderAdminRealtimeFeed();
        updateDashboardStats();
    }
}

async function loadKasirData() {
    try {
        const currentUser = state.currentUser || {};
        const role = String(currentUser.role || '').toLowerCase();

        if (!['admin', 'kasir_warung', 'kasir'].includes(role)) {
            state.kasirList = [];
            renderKasirTable();
            return;
        }

        const { data, error } = await supabaseClient
            .from('users')
            .select('*')
            .in('role', ['kasir', 'kasir_warung'])
            .order('id', { ascending: true });

        state.kasirList = error || !data ? [] : data.filter(user => {
            const userRole = String(user.role || '').toLowerCase();
            return userRole === 'kasir' || userRole === 'kasir_warung';
        });
        renderKasirTable();
    } catch (err) {
        state.kasirList = [];
        renderKasirTable();
    }
}

async function loadKasir() {
    try {
        const { data, error } = await supabaseClient
            .from('users')
            .select('*')
            .in('role', ['kasir', 'kasir_warung'])
            .order('id', { ascending: true });

        if (error) throw error;
        state.kasirList = Array.isArray(data) ? data.filter(user => {
            const userRole = String(user.role || '').toLowerCase();
            return userRole === 'kasir' || userRole === 'kasir_warung';
        }) : [];
        renderKasirTable();
    } catch (err) {
        console.error('Error loadKasir:', err);
        state.kasirList = [];
        renderKasirTable();
    }
}

async function loadDashboardAdminMetrics() {
    const statEl = document.getElementById('statTransaksiHariIni') ||
        document.getElementById('stat-today-tx') ||
        document.querySelector('[data-stat="transaksi-hari-ini"]');

    const { data: txs, error } = await supabaseClient
        .from('transactions')
        .select('*');

    if (error) {
        console.error('Gagal memuat transaksi dashboard:', error);
        return 0;
    }

    state.transactions = Array.isArray(txs) ? txs : [];
    const today = new Date();
    const topUpToday = state.transactions.filter(tx =>
        isTopUpTransaction(tx) && tx.created_at && new Date(tx.created_at).toDateString() === today.toDateString()
    );
    const totalTopUp = topUpToday.reduce((sum, tx) => sum + (Number(tx.total_amount || 0) || 0), 0);

    if (statEl) statEl.textContent = formatRupiah(totalTopUp);
    const topUpCount = document.getElementById('stat-topup-count');
    if (topUpCount) topUpCount.textContent = `${topUpToday.length} transaksi`;

    const canteenToday = state.transactions.filter(tx =>
        isCanteenTransaction(tx) && tx.created_at && new Date(tx.created_at).toDateString() === today.toDateString()
    );
    let rfidTotal = 0;
    let cashTotal = 0;
    canteenToday.forEach(tx => {
        const method = getTransactionPaymentMethod(tx);
        const nominal = Number(tx.total_amount || tx.amount || tx.nominal || 0) || 0;
        if (method === 'cash') cashTotal += nominal;
        else rfidTotal += nominal;
    });

    const totalCanteen = rfidTotal + cashTotal;
    const rfidEl = document.getElementById('stat-canteen-rfid');
    const cashEl = document.getElementById('stat-canteen-cash');
    const totalEl = document.getElementById('stat-canteen-total');
    if (rfidEl) rfidEl.textContent = formatRupiah(rfidTotal);
    if (cashEl) cashEl.textContent = formatRupiah(cashTotal);
    if (totalEl) totalEl.textContent = formatRupiah(totalCanteen);
    const rfidShare = totalCanteen ? (rfidTotal / totalCanteen) * 100 : 0;
    const cashShare = totalCanteen ? (cashTotal / totalCanteen) * 100 : 0;
    const rfidBar = document.getElementById('canteen-rfid-bar');
    const cashBar = document.getElementById('canteen-cash-bar');
    if (rfidBar) rfidBar.style.width = `${rfidShare}%`;
    if (cashBar) cashBar.style.width = `${cashShare}%`;

    renderAdminAlerts();
    renderAdminTrendChart();
    renderAdminRealtimeFeed();
    return totalTopUp;
}

function isCanteenTransaction(tx) {
    if (isTopUpTransaction(tx)) return false;
    const combined = [tx.type, tx.payment_method, tx.method, tx.description, tx.kasir_name]
        .map(v => String(v || '').toLowerCase()).join(' ');
    const itemText = Array.isArray(tx.items) ? JSON.stringify(tx.items).toLowerCase() : String(tx.items || '').toLowerCase();
    const text = `${combined} ${itemText}`;
    return /(belanja|kasir|pos|rfid|cash|tunai|pengeluaran|canteen|kantin|warung)/.test(text) || (tx.santri_id && !isTopUpTransaction(tx));
}

function getTransactionPaymentMethod(tx) {
    const text = [tx.payment_method, tx.method, tx.type, tx.description]
        .map(v => String(v || '').toLowerCase()).join(' ');
    if (/cash|tunai/.test(text) && !/rfid/.test(text)) return 'cash';
    if (/rfid|nfc|card|kartu/.test(text)) return 'rfid';
    return 'rfid';
}

async function loadTransactions() {
    const currentUser = state.currentUser || {};
    const currentRole = String(currentUser.role || '').toLowerCase();

    if (!['admin', 'kasir_warung', 'kasir', 'wali_santri'].includes(currentRole)) {
        state.transactions = [];
        return [];
    }

    const { data, error } = await supabaseClient
        .from('transactions')
        .select('*')
        .order('created_at', { ascending: false });

    state.transactions = error ? [] : (Array.isArray(data) ? data : []);
    await loadDashboardAdminMetrics();
    return state.transactions;
}

async function handleTopUpSubmit(e) {
    e.preventDefault();
    const selectedId = document.getElementById('topup-santri-id').value;
    const amount = parseInt(document.getElementById('topup-amount').value) || 0;
    const method = document.getElementById('topup-method').value;

    if (!selectedId || amount <= 0) {
        showAlert('Pilih santri dan isi nominal top-up dengan benar!', 'error');
        return;
    }

    const santri = state.santriList.find(s => String(s.id) === String(selectedId));
    if (!santri) return;

    const currentBal = parseInt(santri.balance ?? santri.saldo ?? 0) || 0;
    const newBalance = currentBal + amount;

    const { error } = await supabaseClient
        .from('santri')
        .update({ balance: newBalance, saldo: newBalance })
        .eq('id', santri.id);

    if (error) {
        showAlert('Gagal Top-Up: ' + error.message, 'error');
    } else {
        await supabaseClient.from('transactions').insert([{
            santri_id: String(santri.id),
            kasir_name: 'Admin Pesantren',
            school_id: getCurrentSchoolId() || santri.school_id || null,
            items: [{ name: `Top-Up Saldo (${method})`, qty: 1, price: amount, subtotal: amount }],
            total_amount: amount,
            type: 'Top-Up',
            created_at: new Date().toISOString()
        }]);

        closeModal('modal-topup');
        showAlert(`Top-Up Rp ${amount.toLocaleString('id-ID')} untuk <b>${santri.full_name || santri.name}</b> Berhasil!`, 'success');
        e.target.reset();
        await loadSantriData();
        await loadTransactions(); // Refresh transactions after top-up
    }
}

async function handleAddSantriSubmit(e) {
    return handleSaveSantri(e);
}

async function handleSaveSantri(event) {
    event.preventDefault();
    const form = event.target;

    const elSaldo = document.getElementById('santriSaldoAwal') ||
        document.getElementById('add-santri-saldo') ||
        form?.querySelector('[name="saldo"]') ||
        form?.querySelector('[name="saldo_awal"]') ||
        form?.querySelector('[name="balance"]');
    const rawSaldo = elSaldo ? elSaldo.value : '50000';
    const parsedSaldo = parseInt(String(rawSaldo).replace(/[^0-9]/g, ''), 10) || 0;

    try {
        const nama = form?.querySelector('#add-santri-nama')?.value ||
            form?.querySelector('#add-santri-name')?.value ||
            form?.querySelector('[name="name"]')?.value ||
            form?.querySelector('[name="full_name"]')?.value || '';
        const nis = form?.querySelector('#add-santri-nis')?.value || form?.querySelector('[name="nis"]')?.value || '';
        const kelas = form?.querySelector('#add-santri-kelas')?.value || form?.querySelector('[name="kelas"]')?.value || '';
        const rfid = (form?.querySelector('#add-santri-rfid')?.value ||
            form?.querySelector('[name="rfid"]')?.value ||
            form?.querySelector('[name="rfid_tag"]')?.value || '').trim().toUpperCase();
        const wali = form?.querySelector('#add-santri-wali')?.value ||
            form?.querySelector('#add-santri-wali-name')?.value ||
            form?.querySelector('[name="parent_name"]')?.value || '';
        const phone = form?.querySelector('#add-santri-phone')?.value || form?.querySelector('[name="parent_phone"]')?.value || '';
        const pass = form?.querySelector('#add-santri-pass')?.value ||
            form?.querySelector('#add-santri-wali-pass')?.value ||
            form?.querySelector('[name="parent_password"]')?.value || '123456';

        if (!pass) {
            showAlert('Password login wali santri wajib diisi!', 'error');
            return;
        }

        const payload = {
            name: nama,
            full_name: nama,
            nis: nis,
            kelas: kelas,
            rfid_tag: rfid,
            rfid_code: rfid,
            parent_name: wali,
            parent_phone: phone,
            parent_password: pass,
            saldo: parsedSaldo,
            balance: parsedSaldo,
            status: 'Active',
            school_id: Number(state.currentUser?.school_id || 8)
        };

        const { error } = await supabaseClient
            .from('santri')
            .insert([payload])
            .select();

        if (error) {
            alert('Gagal menyimpan santri: ' + error.message);
            return;
        }

        form.reset();
        closeModal('modal-add-santri');
        await loadSantriData();
        showAlert(`Santri <b>${nama}</b> (Saldo Awal: Rp ${parsedSaldo.toLocaleString('id-ID')}) berhasil ditambahkan!`, 'success');
    } catch (err) {
        showAlert('Gagal menambahkan santri baru: ' + err.message, 'error');
    }
}

async function loadSantri() {
    return loadSantriData();
}

function openEditSantriModal(id) {
    const santri = state.santriList.find(s => String(s.id) === String(id));
    if (!santri) return;

    document.getElementById('edit-santri-old-rfid').value = santri.id;
    document.getElementById('edit-santri-name').value = santri.full_name || santri.name || santri.nama || '';
    document.getElementById('edit-santri-nis').value = santri.nis || '';
    document.getElementById('edit-santri-kelas').value = santri.kelas || santri.class_name || '';
    document.getElementById('edit-santri-rfid').value = santri.rfid_code || santri.rfid_tag || '';
    document.getElementById('edit-santri-wali').value = santri.parent_name || santri.wali || '';
    document.getElementById('edit-santri-phone').value = santri.wali_phone || santri.parent_phone || santri.phone || '';
    document.getElementById('edit-santri-pass').value = santri.parent_password || '';

    openModal('modal-edit-santri');
}

async function handleEditSantriSubmit(e) {
    e.preventDefault();
    const santriId = document.getElementById('edit-santri-old-rfid').value;
    const nama = document.getElementById('edit-santri-name').value;
    const nis = document.getElementById('edit-santri-nis').value;
    const kelasInput = document.getElementById('edit-santri-kelas').value;
    const newRfid = document.getElementById('edit-santri-rfid').value.trim().toUpperCase();
    const wali = document.getElementById('edit-santri-wali').value;
    const waliPhone = document.getElementById('edit-santri-phone').value;
    const waliPassword = document.getElementById('edit-santri-pass').value.trim();

    const updatePayload = {
        name: nama,
        full_name: nama,
        nis: nis,
        kelas: kelasInput,
        rfid_tag: newRfid,
        rfid_code: newRfid,
        parent_name: wali,
        parent_phone: waliPhone
    };

    if (waliPassword) updatePayload.parent_password = waliPassword;

    const { error } = await supabaseClient
        .from('santri')
        .update(updatePayload)
        .eq('id', santriId);

    if (error) {
        showAlert('Gagal memperbarui santri: ' + error.message, 'error');
    } else {
        closeModal('modal-edit-santri');
        showAlert(`Data santri <b>${nama}</b> berhasil diperbarui!`, 'success');
        await loadSantriData();
    }
}

async function toggleCardStatus(id) {
    const santri = state.santriList.find(s => String(s.id) === String(id));
    if (!santri) {
        showAlert('Data santri tidak ditemukan!', 'error');
        return;
    }

    const currentStatus = (santri.status || 'Active').toLowerCase();
    const newStatus = currentStatus === 'active' ? 'Blocked' : 'Active';

    const { error } = await supabaseClient
        .from('santri')
        .update({ status: newStatus })
        .eq('id', santri.id);

    if (error) {
        showAlert('Gagal mengubah status: ' + error.message, 'error');
    } else {
        showAlert(`Status kartu <b>${santri.full_name || santri.name}</b> berhasil diubah jadi ${newStatus}!`, 'success');
        await loadSantriData();
    }
}

async function deleteSantri(id, namaSantri) {
    if (!confirm(`Apakah kamu yakin ingin menghapus data santri ${namaSantri}?`)) return;

    const { error } = await supabaseClient
        .from('santri')
        .delete()
        .eq('id', id);

    if (error) {
        showAlert('Gagal menghapus santri: ' + error.message, 'error');
    } else {
        showAlert(`Santri <b>${namaSantri}</b> berhasil dihapus dari database!`, 'success');
        await loadSantriData();

        const totalPages = Math.ceil(state.santriList.length / state.pageSize) || 1;
        if (state.currentPage > totalPages) {
            state.currentPage = totalPages;
        }
        renderSantriTable();
    }
}

function getFilteredSantriList() {
    const query = (state.santriSearchQuery || '').trim().toLowerCase();
    const filtered = (state.santriList || []).filter(s => {
        const nama = String(s.nama || s.name || s.full_name || '').toLowerCase();
        const nis = String(s.nis || '').toLowerCase();
        const rfid = String(s.rfid_uid || s.rfid_code || s.rfid_tag || s.rfid || '').toLowerCase();
        const matchesSearch = !query || nama.includes(query) || nis.includes(query) || rfid.includes(query);

        const status = String(s.status || 'active').toLowerCase();
        const blocked = status.includes('block') || status.includes('terblokir') || s.is_blocked === true;
        const filter = state.santriStatusFilter || 'all';
        const matchesStatus = filter === 'all'
            ? true
            : filter === 'active'
                ? !blocked
                : blocked;
        return matchesSearch && matchesStatus;
    });

    if (state.santriSortBalance === 'asc') {
        filtered.sort((a, b) => Number(a.balance ?? a.saldo ?? 0) - Number(b.balance ?? b.saldo ?? 0));
    }
    return filtered;
}

function onSearchSantriTable() {
    const input = document.getElementById('santri-search-input');
    state.santriSearchQuery = input ? input.value : '';
    state.currentPage = 1;
    renderSantriTable();
}

function renderSantriTable() {
    const tbody = document.getElementById('santri-table-body');
    const paginationContainer = document.getElementById('santri-pagination-container');
    if (!tbody) return;

    const filteredList = getFilteredSantriList();
    if (filteredList.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="px-6 py-4 text-center text-slate-400">Tidak ada data santri yang cocok.</td></tr>`;
        if (paginationContainer) paginationContainer.innerHTML = '';
        return;
    }

    const startIndex = (state.currentPage - 1) * state.pageSize;
    const paginatedData = filteredList.slice(startIndex, startIndex + state.pageSize);
    const totalPages = Math.ceil(filteredList.length / state.pageSize);

    tbody.innerHTML = paginatedData.map(santri => {
        const nama = santri.nama || santri.name || santri.full_name || 'Santri';
        const rfid = santri.rfid_tag || santri.rfid_code || santri.rfid || '-';
        const status = santri.status || 'Active';
        const isAktif = status.toLowerCase() === 'active';
        const saldoVal = santri.balance ?? santri.saldo ?? 0;

        return `
            <tr class="hover:bg-slate-50/80">
                <td class="px-6 py-4">
                    <div class="font-bold text-slate-900">${nama}</div>
                    <div class="text-xs text-slate-400">NIS: ${santri.nis || '-'} | Kelas ${santri.kelas || '-'}</div>
                </td>
                <td class="px-6 py-4 font-mono text-xs text-blue-600 font-bold">${rfid}</td>
                <td class="px-6 py-4">${santri.parent_name || '-'}</td>
                <td class="px-6 py-4 font-bold text-slate-900">Rp ${Number(saldoVal).toLocaleString('id-ID')}</td>
                <td class="px-6 py-4">
                    <span class="text-xs px-2.5 py-1 rounded-full font-bold ${isAktif ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}">
                        ${status}
                    </span>
                </td>
                <td class="px-6 py-4 flex items-center space-x-2">
                    <button onclick="toggleCardStatus('${santri.id}')" class="text-xs font-semibold px-2.5 py-1 rounded-xl border ${isAktif ? 'border-amber-300 text-amber-700 hover:bg-amber-50' : 'border-emerald-300 text-emerald-700 hover:bg-emerald-50'}">
                        ${isAktif ? 'Blokir' : 'Aktifkan'}
                    </button>
                    <button onclick="openQuickTopUp('${santri.id}')" class="text-xs font-semibold px-2 py-1 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100" title="Top Up Saldo">
                        + TopUp
                    </button>
                    <button onclick="openEditSantriModal('${santri.id}')" class="text-blue-600 hover:text-blue-800 p-1" title="Edit Santri">
                        <i class="fa-solid fa-pen-to-square"></i>
                    </button>
                    <button onclick="deleteSantri('${santri.id}', '${nama}')" class="text-rose-600 hover:text-rose-800 p-1" title="Hapus Santri">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </td>
            </tr>
        `;
    }).join('');

    if (paginationContainer) {
        paginationContainer.innerHTML = `
            <div class="px-6 py-3 border-t border-slate-100 flex items-center justify-between bg-slate-50/50 text-xs text-slate-500">
                <span>Menampilkan <b>${startIndex + 1}</b> - <b>${Math.min(startIndex + state.pageSize, filteredList.length)}</b> dari <b>${filteredList.length}</b> Santri</span>
                <div class="flex items-center space-x-2">
                    <button onclick="changePage(-1)" ${state.currentPage === 1 ? 'disabled class="opacity-40 cursor-not-allowed px-3 py-1 bg-white border rounded-lg"' : 'class="px-3 py-1 bg-white border rounded-lg hover:bg-slate-100 font-bold"'}>
                        &laquo; Prev
                    </button>
                    <span class="font-bold text-slate-700">Hal ${state.currentPage} / ${totalPages}</span>
                    <button onclick="changePage(1)" ${state.currentPage >= totalPages ? 'disabled class="opacity-40 cursor-not-allowed px-3 py-1 bg-white border rounded-lg"' : 'class="px-3 py-1 bg-white border rounded-lg hover:bg-slate-100 font-bold"'}>
                        Next &raquo;
                    </button>
                </div>
            </div>
        `;
    }
}

function changePage(direction) {
    const filteredList = getFilteredSantriList();
    const totalPages = Math.max(1, Math.ceil(filteredList.length / state.pageSize));
    const newPage = state.currentPage + direction;
    if (newPage >= 1 && newPage <= totalPages) {
        state.currentPage = newPage;
        renderSantriTable();
    }
}

function renderKasirTable() {
    const tbody = document.getElementById('kasir-table-body');
    if (!tbody) return;

    const kasirList = Array.isArray(state.kasirList) ? state.kasirList : [];
    if (kasirList.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="px-6 py-4 text-center text-slate-400">Belum ada kasir terdaftar.</td></tr>`;
        return;
    }

    tbody.innerHTML = kasirList.map(kasir => {
        const nama = kasir.name || kasir.full_name || 'Kasir';
        const username = kasir.username || kasir.user_name || '-';
        const id = kasir.id ?? 0;
        const status = String(kasir.status || 'Active');
        const blocked = /block|nonaktif|inactive|disabled/.test(status.toLowerCase()) || kasir.is_active === false;
        const safeNama = nama.replace(/'/g, "\\'");
        return `
            <tr class="hover:bg-slate-50/80">
                <td class="px-6 py-4 font-bold text-slate-900">${nama}</td>
                <td class="px-6 py-4 font-mono text-xs text-indigo-600 font-semibold">${username}</td>
                <td class="px-6 py-4"><span class="${blocked ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'} text-xs px-2.5 py-1 rounded-full font-bold">${blocked ? 'Nonaktif' : 'Aktif'}</span></td>
                <td class="px-6 py-4"><div class="flex items-center gap-2"><button type="button" onclick="openEditKasirModal('${id}')" class="rounded-lg p-2 text-blue-600 hover:bg-blue-50" title="Edit Kasir"><i class="fa-solid fa-pen-to-square"></i></button><button type="button" onclick="deleteKasir('${id}', '${safeNama}')" class="rounded-lg p-2 text-rose-600 hover:bg-rose-50" title="Hapus Kasir"><i class="fa-solid fa-trash"></i></button></div></td>
            </tr>
        `;
    }).join('');
}

function openEditKasirModal(id) {
    const kasir = (state.kasirList || []).find(k => String(k.id) === String(id));
    if (!kasir) return;
    const modalId = 'modal-edit-kasir';
    if (!document.getElementById(modalId)) {
        showAlert('Modal edit kasir belum tersedia.', 'error');
        return;
    }
    document.getElementById('edit-kasir-id').value = kasir.id;
    document.getElementById('edit-kasir-name').value = kasir.name || kasir.full_name || '';
    document.getElementById('edit-kasir-user').value = kasir.username || kasir.user_name || '';
    document.getElementById('edit-kasir-pass').value = '';
    const statusText = String(kasir.status || 'Active').toLowerCase();
    const inactive = /block|nonaktif|inactive|disabled/.test(statusText) || kasir.is_active === false;
    document.getElementById('edit-kasir-status').value = inactive ? 'Nonaktif' : 'Active';
    openAdminModal(modalId);
}

async function handleEditKasirSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('edit-kasir-id').value;
    const name = document.getElementById('edit-kasir-name').value.trim();
    const username = document.getElementById('edit-kasir-user').value.trim();
    const password = document.getElementById('edit-kasir-pass').value.trim();
    const status = document.getElementById('edit-kasir-status').value;
    const payload = { name, username, status, is_active: status === 'Active' };
    if (password) payload.password = password;

    const { error } = await supabaseClient.from('users').update(payload).eq('id', id);
    if (error) showAlert('Gagal memperbarui kasir: ' + error.message, 'error');
    else {
        closeModal('modal-edit-kasir');
        showAlert(`Kasir <b>${name}</b> berhasil diperbarui!`, 'success');
        await loadKasir();
    }
}

async function handleAddKasirSubmit(e) {
    e.preventDefault();
    const nama = document.getElementById('add-kasir-name').value.trim();
    const username = document.getElementById('add-kasir-user').value.trim();
    const passwordInput = document.getElementById('add-kasir-pass');
    const password = (passwordInput && passwordInput.value.trim()) || 'kasir123';
    const currentSchoolId = Number(state.currentUser?.school_id);

    if (!Number.isFinite(currentSchoolId) || currentSchoolId <= 0) {
        showAlert('Gagal mendaftarkan kasir: school_id admin tidak valid.', 'error');
        return;
    }

    const { error } = await supabaseClient
        .from('users')
        .insert([{
            username: username,
            password: password,
            role: 'kasir_warung',
            name: nama,
            school_id: currentSchoolId
        }]);

    if (error) {
        showAlert('Gagal mendaftarkan kasir: ' + error.message, 'error');
    } else {
        closeModal('modal-add-kasir');
        showAlert(`Kasir baru <b>${nama}</b> berhasil ditambahkan!`, 'success');
        e.target.reset();
        await loadKasir();
    }
}

async function handleAddKasir(e) {
    return handleAddKasirSubmit(e);
}

async function deleteKasir(kasirId, namaKasir) {
    if (!confirm(`Hapus kasir ${namaKasir}?`)) return;

    const { error } = await supabaseClient
        .from('users')
        .delete()
        .eq('id', kasirId);

    if (error) {
        showAlert('Gagal menghapus kasir: ' + error.message, 'error');
    } else {
        showAlert(`Kasir <b>${namaKasir}</b> berhasil dihapus!`, 'success');
        await loadKasirData();
    }
}

function openQuickTopUp(id) {
    const santri = (state.santriList || []).find(s => String(s.id) === String(id));
    if (!santri) return;

    selectSantriForTopUp(santri);
    openModal('modal-topup');
}

function openGlobalTopUp() {
    document.getElementById('topup-santri-id').value = '';
    document.getElementById('topup-search-input').value = '';
    document.getElementById('topup-amount').value = '';
    document.getElementById('topup-selected-card').classList.add('hidden');
    document.getElementById('preview-current-balance').innerText = 'Rp 0';
    document.getElementById('preview-add-amount').innerText = '+ Rp 0';
    document.getElementById('preview-final-balance').innerText = 'Rp 0';
    openModal('modal-topup');
}

function onSearchSantriTopUp() {
    const query = document.getElementById('topup-search-input').value.toLowerCase().trim();
    const resultBox = document.getElementById('topup-search-results');

    if (!query) {
        resultBox.classList.add('hidden');
        currentSearchResults = [];
        return;
    }

    currentSearchResults = state.santriList.filter(s => {
        const nama = (s.nama || s.name || s.full_name || '').toLowerCase();
        const nis = (s.nis || '').toLowerCase();
        const rfid = (s.rfid_tag || s.rfid_code || '').toLowerCase();
        return nama.includes(query) || nis.includes(query) || rfid.includes(query);
    }).slice(0, 5);

    if (currentSearchResults.length === 0) {
        resultBox.innerHTML = `<div class="p-3 text-slate-400 text-center">Santri tidak ditemukan</div>`;
    } else {
        resultBox.innerHTML = currentSearchResults.map((s, index) => `
            <div onmousedown="selectSantriByIndex(event, ${index})" class="p-2.5 hover:bg-emerald-50 cursor-pointer flex justify-between items-center transition border-b border-slate-100 last:border-b-0">
                <div>
                    <div class="font-bold text-slate-800">${s.nama || s.name || s.full_name}</div>
                    <div class="text-[10px] text-slate-400">NIS: ${s.nis || '-'} | RFID: ${s.rfid_tag || s.rfid_code || '-'}</div>
                </div>
                <span class="font-bold text-emerald-600 text-[11px]">Rp ${(s.balance || s.saldo || 0).toLocaleString('id-ID')}</span>
            </div>
        `).join('');
    }
    resultBox.classList.remove('hidden');
}

function selectSantriByIndex(e, index) {
    if (e) e.preventDefault();
    const santri = currentSearchResults[index];
    if (santri) {
        selectSantriForTopUp(santri);
    }
    document.getElementById('topup-search-results').classList.add('hidden');
}

function selectSantriForTopUp(santri) {
    const nama = santri.nama || santri.name || santri.full_name || 'Santri';
    const balance = santri.balance ?? santri.saldo ?? 0;
    const rfid = santri.rfid_tag || santri.rfid_code || '-';

    document.getElementById('topup-santri-id').value = santri.id;
    document.getElementById('topup-search-input').value = nama;
    document.getElementById('selected-santri-name').innerText = nama;
    document.getElementById('selected-santri-sub').innerText = `NIS: ${santri.nis || '-'} | RFID: ${rfid}`;
    document.getElementById('topup-selected-card').classList.remove('hidden');

    document.getElementById('preview-current-balance').innerText = `Rp ${Number(balance).toLocaleString('id-ID')}`;
    calculateTopUpPreview();
}

function calculateTopUpPreview() {
    const id = document.getElementById('topup-santri-id').value;
    const santri = state.santriList.find(s => String(s.id) === String(id));
    const currentBalance = santri ? (parseInt(santri.balance ?? santri.saldo) || 0) : 0;

    const amountInput = parseInt(document.getElementById('topup-amount').value) || 0;
    const finalBalance = currentBalance + amountInput;

    document.getElementById('preview-add-amount').innerText = `+ Rp ${amountInput.toLocaleString('id-ID')}`;
    document.getElementById('preview-final-balance').innerText = `Rp ${finalBalance.toLocaleString('id-ID')}`;
}

function renderTopUpSelect() {
    const legacySelect = document.getElementById('topup-santri-select');
    if (legacySelect) {
        legacySelect.innerHTML = state.santriList.map(s => {
            const nama = s.nama || s.name || s.full_name || 'Santri';
            return `<option value="${s.id}">${nama} (NIS: ${s.nis || '-'})</option>`;
        }).join('');
    }
}

async function updateTodayTransactionStats() {
    return loadDashboardAdminMetrics();
}

async function updateDashboardStats() {
    const currentUser = state.currentUser || {};
    const role = String(currentUser.role || '').toLowerCase();

    if (!['admin', 'kasir_warung', 'kasir'].includes(role)) {
        if (document.getElementById('stat-total-santri')) document.getElementById('stat-total-santri').innerText = '0 Santri';
        if (document.getElementById('stat-active-cards')) document.getElementById('stat-active-cards').innerText = '0 Kartu';
        if (document.getElementById('stat-total-balance')) document.getElementById('stat-total-balance').innerText = 'Rp 0';
        if (document.getElementById('stat-today-tx')) document.getElementById('stat-today-tx').innerText = 'Rp 0';
        return;
    }

    const scopedSantri = Array.isArray(state.santriList) ? state.santriList : [];
    const totalSantri = scopedSantri.length;
    const activeCards = scopedSantri.filter(s => (s.status || 'Active').toLowerCase() === 'active').length;
    const totalBalance = scopedSantri.reduce((sum, s) => sum + (parseInt(s.balance ?? s.saldo ?? 0) || 0), 0);

    if (document.getElementById('stat-total-santri')) document.getElementById('stat-total-santri').innerText = `${totalSantri} Santri`;
    if (document.getElementById('stat-active-cards')) document.getElementById('stat-active-cards').innerText = `${activeCards} Kartu`;
    if (document.getElementById('stat-total-balance')) document.getElementById('stat-total-balance').innerText = `Rp ${totalBalance.toLocaleString('id-ID')}`;

    await updateTodayTransactionStats();
}

// ===== Dashboard Admin Pesantren SPA =====
if (!state.adminTab) state.adminTab = 'beranda';
if (!state.rfidFilter) state.rfidFilter = 'all';
if (!state.rfidPage) state.rfidPage = 1;
if (!state.topUpFilter) state.topUpFilter = 'all';
if (!state.topUpPage) state.topUpPage = 1;
state.pageSize = 10;
state.santriStatusFilter = state.santriStatusFilter || 'all';
state.feedPage = state.feedPage || 1;

function toggleAdminSidebar(open) {
    const sidebar = document.getElementById('admin-sidebar');
    const overlay = document.getElementById('admin-sidebar-overlay');
    if (!sidebar || !overlay) return;
    if (open) {
        sidebar.classList.remove('-translate-x-full');
        overlay.classList.remove('hidden');
    } else {
        sidebar.classList.add('-translate-x-full');
        overlay.classList.add('hidden');
    }
}

function switchAdminTab(tab) {
    const validTabs = ['beranda', 'santri', 'rfid', 'topup', 'kasir'];
    if (!validTabs.includes(tab)) tab = 'beranda';
    state.adminTab = tab;

    document.querySelectorAll('.admin-tab-panel').forEach(panel => panel.classList.add('hidden'));
    const panel = document.getElementById(`admin-tab-${tab}`);
    if (panel) panel.classList.remove('hidden');

    const titles = { beranda: 'Beranda', santri: 'Data Santri & RFID', rfid: 'Kartu RFID Aktif', topup: 'Riwayat Top-Up', kasir: 'Kelola Kasir' };
    const title = document.getElementById('admin-page-title');
    if (title) title.textContent = titles[tab];

    const actions = document.getElementById('admin-tab-actions');
    if (actions) {
        if (tab === 'santri') actions.innerHTML = '<button type="button" onclick="openModal(\'modal-add-santri\')" class="rounded-xl bg-[#16325B] px-3.5 py-2.5 text-xs font-semibold text-white shadow transition hover:bg-[#0D1E36]"><i class="fa-solid fa-plus mr-1.5"></i>Tambah Santri Baru</button>';
        else if (tab === 'topup') actions.innerHTML = '<button type="button" onclick="openGlobalTopUp()" class="rounded-xl bg-[#16325B] px-3.5 py-2.5 text-xs font-semibold text-white shadow transition hover:bg-[#0D1E36]"><i class="fa-solid fa-plus mr-1.5"></i>Top-Up Saldo Santri</button>';
        else if (tab === 'kasir') actions.innerHTML = '<button type="button" onclick="openModal(\'modal-add-kasir\')" class="rounded-xl bg-[#16325B] px-3.5 py-2.5 text-xs font-semibold text-white shadow transition hover:bg-[#0D1E36]"><i class="fa-solid fa-plus mr-1.5"></i>Tambah Kasir / Kantin</button>';
        else actions.innerHTML = '';
    }

    document.querySelectorAll('[data-admin-tab]').forEach(button => {
        const active = button.dataset.adminTab === tab;
        button.className = `admin-tab-button flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold transition ${active ? 'bg-[#F3A81D] text-[#16325B]' : 'text-blue-100 hover:bg-white/10 hover:text-white'}`;
    });

    if (tab === 'beranda') { renderAdminRealtimeFeed(); updateDashboardStats(); }
    if (tab === 'santri') renderSantriTable();
    if (tab === 'rfid') renderRfidTable();
    if (tab === 'topup') renderTopUpHistory();
    if (tab === 'kasir') renderKasirTable();

    if (tab === 'santri') {
        state.santriSearchQuery = '';
        state.currentPage = 1;
        const search = document.getElementById('santri-search-input');
        if (search) search.value = '';
    }
    if (tab === 'rfid') setRfidFilter('all');
    if (tab === 'topup') setTopUpFilter('all');

    toggleAdminSidebar(false);
}

function isTopUpTransaction(tx) {
    const type = String(tx.type || '').toLowerCase();
    const items = Array.isArray(tx.items) ? JSON.stringify(tx.items).toLowerCase() : '';
    return type.includes('top') || type.includes('saldo') || items.includes('top-up') || items.includes('top up');
}

function getSantriNameById(id) {
    const santri = (state.santriList || []).find(s => String(s.id) === String(id));
    return santri ? (santri.full_name || santri.name || santri.nama || '-') : '-';
}

function renderAdminRealtimeFeed() {
    const feed = document.getElementById('admin-realtime-feed');
    if (!feed) return;
    const transactions = (Array.isArray(state.transactions) ? state.transactions : [])
        .slice()
        .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));

    if (!state.feedPage) state.feedPage = 1;
    const totalPages = Math.max(1, Math.ceil(transactions.length / 10));
    if (state.feedPage > totalPages) state.feedPage = totalPages;
    const start = (state.feedPage - 1) * 10;
    const pageData = transactions.slice(start, start + 10);

    if (!pageData.length) {
        feed.innerHTML = '<tr><td colspan="5" class="px-5 py-8 text-center text-xs text-slate-400"><i class="fa-solid fa-clock-rotate-left mb-2 block text-lg"></i>Belum ada aktivitas terbaru.</td></tr>';
    } else {
        feed.innerHTML = pageData.map(tx => {
            const topUp = isTopUpTransaction(tx);
            const name = getSantriNameById(tx.santri_id) || '-';
            const nominal = Number(tx.total_amount || tx.amount || tx.nominal || 0);
            const date = tx.created_at ? new Date(tx.created_at) : null;
            const time = date && !isNaN(date) ? date.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '-';
            const payment = topUp ? 'Top-Up' : (getTransactionPaymentMethod(tx) === 'cash' ? 'Cash' : 'RFID');
            const keterangan = topUp ? 'Top-Up Saldo' : (tx.description || tx.kasir_name || tx.type || 'Belanja Kantin');
            const badge = topUp ? 'bg-amber-100 text-amber-700' : (payment === 'Cash' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700');
            return `<tr class="hover:bg-slate-50"><td class="px-5 py-4 text-slate-600">${time}</td><td class="px-5 py-4 font-bold text-slate-800">${name}</td><td class="px-5 py-4 text-slate-600">${keterangan}</td><td class="px-5 py-4"><span class="rounded-full px-2.5 py-1 text-xs font-bold ${badge}">${payment}</span></td><td class="px-5 py-4 text-right font-extrabold ${topUp ? 'text-emerald-600' : 'text-slate-800'}">Rp ${nominal.toLocaleString('id-ID')}</td></tr>`;
        }).join('');
    }

    const pagination = document.getElementById('admin-feed-pagination');
    if (pagination) {
        const first = transactions.length ? start + 1 : 0;
        const last = Math.min(start + 10, transactions.length);
        pagination.innerHTML = `<div class="flex flex-col gap-2 border-t border-slate-100 bg-slate-50/50 px-5 py-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between"><span>Menampilkan <b>${first} - ${last}</b> dari <b>${transactions.length}</b> aktivitas</span><div class="flex items-center gap-2"><button type="button" onclick="changeAdminFeedPage(-1)" ${state.feedPage === 1 ? 'disabled' : ''} class="rounded-lg border bg-white px-3 py-1.5 font-bold disabled:opacity-40">&laquo; Prev</button><span class="font-bold text-slate-700">Hal ${state.feedPage} / ${totalPages}</span><button type="button" onclick="changeAdminFeedPage(1)" ${state.feedPage >= totalPages ? 'disabled' : ''} class="rounded-lg border bg-white px-3 py-1.5 font-bold disabled:opacity-40">Next &raquo;</button></div></div>`;
    }
}

function changeAdminFeedPage(direction) {
    const totalPages = Math.max(1, Math.ceil((state.transactions || []).length / 10));
    const next = (state.feedPage || 1) + direction;
    if (next >= 1 && next <= totalPages) {
        state.feedPage = next;
        renderAdminRealtimeFeed();
    }
}

function renderAdminAlerts() {
    const low = (state.santriList || []).filter(s => Number(s.balance ?? s.saldo ?? 0) < 10000)
        .sort((a, b) => Number(a.balance ?? a.saldo ?? 0) - Number(b.balance ?? b.saldo ?? 0));
    const lowCount = document.getElementById('low-balance-count');
    const lowList = document.getElementById('low-balance-list');
    if (lowCount) lowCount.textContent = low.length;
    if (lowList) {
        lowList.innerHTML = low.length ? low.slice(0, 3).map(s => {
            const name = s.full_name || s.name || s.nama || 'Santri';
            const balance = Number(s.balance ?? s.saldo ?? 0);
            return `<div class="flex items-center justify-between py-3"><button type="button" onclick="drillDownSantri('${s.id}')" class="text-left"><span class="block text-sm font-bold text-slate-800 hover:text-[#16325B]">${name}</span><span class="text-xs font-semibold text-rose-600">Rp ${balance.toLocaleString('id-ID')}</span></button><button type="button" onclick="openQuickTopUp('${s.id}')" class="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700">+ Top-Up</button></div>`;
        }).join('') : '<div class="my-3 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">Semua saldo santri aman</div>';
    }

    const problems = (state.santriList || []).filter(s => {
        const status = String(s.status || '').toLowerCase();
        const rfid = s.rfid_uid ?? s.rfid_tag ?? s.rfid_code ?? s.rfid;
        return status.includes('block') || s.is_blocked === true || rfid == null || String(rfid).trim() === '';
    });
    const problemCount = document.getElementById('card-problem-count');
    const problemList = document.getElementById('card-problem-list');
    if (problemCount) problemCount.textContent = problems.length;
    if (problemList) {
        problemList.innerHTML = problems.length ? problems.slice(0, 3).map(s => {
            const name = s.full_name || s.name || s.nama || 'Santri';
            const status = s.is_blocked === true || String(s.status || '').toLowerCase().includes('block') ? 'Terblokir' : 'RFID belum terdaftar';
            return `<button type="button" onclick="drillDownSantri('${s.id}')" class="flex w-full items-center justify-between py-3 text-left"><span class="text-sm font-bold text-slate-800">${name}</span><span class="text-xs font-bold text-rose-600">${status}</span></button>`;
        }).join('') : '<div class="my-3 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">Semua kartu RFID aktif &amp; terdaftar</div>';
    }
}

function drillDownSantri(id) {
    switchAdminTab('santri');
    state.santriSearchQuery = '';
    state.santriStatusFilter = 'all';
    state.currentPage = 1;
    renderSantriTable();
    setTimeout(() => {
        const row = document.querySelector(`#santri-table-body button[onclick*="${id}"]`);
        if (row) row.scrollIntoView({ block: 'center' });
    }, 50);
}

function showLowBalanceSantri() {
    switchAdminTab('santri');
    state.santriStatusFilter = 'all';
    state.santriSortBalance = 'asc';
    state.currentPage = 1;
    setSantriStatusFilter('all');
}

function showProblemCards() {
    switchAdminTab('santri');
    state.santriSortBalance = '';
    state.currentPage = 1;
    setSantriStatusFilter('blocked');
}

function renderAdminTrendChart() {
    const canvas = document.getElementById('admin-trend-chart');
    if (!canvas || typeof Chart === 'undefined') return;
    const labels = [];
    const topUpData = [];
    const canteenData = [];
    for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setHours(0, 0, 0, 0);
        date.setDate(date.getDate() - i);
        labels.push(date.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric' }));
        const dayTx = (state.transactions || []).filter(tx => tx.created_at && new Date(tx.created_at).toDateString() === date.toDateString());
        topUpData.push(dayTx.filter(isTopUpTransaction).reduce((s, tx) => s + (Number(tx.total_amount || 0) || 0), 0));
        canteenData.push(dayTx.filter(isCanteenTransaction).reduce((s, tx) => s + (Number(tx.total_amount || tx.amount || tx.nominal || 0) || 0), 0));
    }
    if (window.__adminTrendChart) window.__adminTrendChart.destroy();
    window.__adminTrendChart = new Chart(canvas, {
        type: 'line',
        data: { labels, datasets: [{ label: 'Top-Up', data: topUpData, borderColor: '#F3A81D', backgroundColor: 'rgba(243,168,29,.12)', fill: true, tension: .35 }, { label: 'Belanja Kantin', data: canteenData, borderColor: '#16325B', backgroundColor: 'rgba(22,50,91,.08)', fill: true, tension: .35 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } }, scales: { y: { beginAtZero: true, ticks: { callback: value => 'Rp ' + Number(value).toLocaleString('id-ID') } } } }
    });
}
window.loadSantriData = loadSantriData;
window.loadKasirData = loadKasirData;
window.loadKasir = loadKasir;
window.loadDashboardAdminMetrics = loadDashboardAdminMetrics;
window.loadTransactions = loadTransactions;
window.handleTopUpSubmit = handleTopUpSubmit;
window.handleAddSantriSubmit = handleAddSantriSubmit;
window.handleSaveSantri = handleSaveSantri;
window.loadSantri = loadSantri;
window.openEditSantriModal = openEditSantriModal;
window.handleEditSantriSubmit = handleEditSantriSubmit;
window.toggleCardStatus = toggleCardStatus;
window.deleteSantri = deleteSantri;
window.onSearchSantriTable = onSearchSantriTable;
window.renderSantriTable = renderSantriTable;
window.changePage = changePage;
window.renderKasirTable = renderKasirTable;
window.handleAddKasirSubmit = handleAddKasirSubmit;
window.handleAddKasir = handleAddKasir;
window.deleteKasir = deleteKasir;
window.openQuickTopUp = openQuickTopUp;
window.openGlobalTopUp = openGlobalTopUp;
window.onSearchSantriTopUp = onSearchSantriTopUp;
window.selectSantriByIndex = selectSantriByIndex;
window.selectSantriForTopUp = selectSantriForTopUp;
window.calculateTopUpPreview = calculateTopUpPreview;
window.renderTopUpSelect = renderTopUpSelect;
window.updateTodayTransactionStats = updateTodayTransactionStats;
window.updateDashboardStats = updateDashboardStats;
window.toggleAdminSidebar = toggleAdminSidebar;
window.switchAdminTab = switchAdminTab;
window.refreshAdminFeed = refreshAdminFeed;
window.setRfidFilter = setRfidFilter;
window.changeRfidPage = changeRfidPage;
window.setSantriStatusFilter = setSantriStatusFilter;
window.filterAdminSantriStatus = setSantriStatusFilter;
window.changeAdminFeedPage = changeAdminFeedPage;
window.drillDownSantri = drillDownSantri;
window.renderAdminAlerts = renderAdminAlerts;
window.renderAdminTrendChart = renderAdminTrendChart;
window.openEditKasirModal = openEditKasirModal;
window.handleEditKasirSubmit = handleEditKasirSubmit;
window.setTopUpFilter = setTopUpFilter;
window.changeTopUpPage = changeTopUpPage;
window.renderTopUpHistory = renderTopUpHistory;
window.setTopUpMonthRange = setTopUpMonthRange;
window.resetTopUpMonthRange = resetTopUpMonthRange;
window.drillDownRfidStatus = drillDownRfidStatus;
window.renderAdminPagination = renderAdminPagination;
window.showLowBalanceSantri = showLowBalanceSantri;
window.showProblemCards = showProblemCards;

// Render initial tab and keep feed/statistics fresh
setTimeout(() => switchAdminTab(state.adminTab || 'beranda'), 0);
if (!window.__adminAutoRefresh) {
    window.__adminAutoRefresh = setInterval(() => {
        if (state.activeScreen === 'screen-admin') refreshAdminFeed();
    }, 30000);
}

function setSantriStatusFilter(filter) {
    state.santriStatusFilter = ['all', 'active', 'blocked'].includes(filter) ? filter : 'all';
    state.currentPage = 1;
    document.querySelectorAll('[data-santri-status]').forEach(button => {
        const active = button.dataset.santriStatus === state.santriStatusFilter;
        button.className = `santri-status-filter rounded-lg border px-3 py-2 text-xs font-bold ${active ? 'border-[#16325B] bg-[#16325B] text-white' : 'border-slate-200 bg-white text-slate-600'}`;
    });
    renderSantriTable();
}

function setRfidFilter(filter) {
    state.rfidFilter = ['all', 'active', 'blocked'].includes(filter) ? filter : 'all';
    state.rfidPage = 1;
    renderRfidTable();
}
function getFilteredRfidList() {
    return (state.santriList || []).filter(s => {
        const status = String(s.status || 'active').toLowerCase();
        const blocked = status.includes('block') || status.includes('terblokir') || s.is_blocked === true;
        if (state.rfidFilter === 'active') return !blocked;
        if (state.rfidFilter === 'blocked') return blocked;
        return true;
    });
}
function changeRfidPage(direction) {
    const list = getFilteredRfidList();
    const totalPages = Math.max(1, Math.ceil(list.length / state.pageSize));
    const next = state.rfidPage + direction;
    if (next >= 1 && next <= totalPages) { state.rfidPage = next; renderRfidTable(); }
}
function renderRfidTable() {
    const tbody = document.getElementById('rfid-table-body');
    const pagination = document.getElementById('rfid-pagination-container');
    if (!tbody) return;
    const list = getFilteredRfidList();
    const totalPages = Math.max(1, Math.ceil(list.length / state.pageSize));
    if (state.rfidPage > totalPages) state.rfidPage = totalPages;
    const start = (state.rfidPage - 1) * state.pageSize;
    const pageData = list.slice(start, start + state.pageSize);
    tbody.innerHTML = pageData.length ? pageData.map(s => {
        const name = s.full_name || s.name || s.nama || 'Santri';
        const rfid = s.rfid_uid || s.rfid_tag || s.rfid_code || s.rfid || '-';
        const status = String(s.status || 'active').toLowerCase();
        const active = !status.includes('block') && s.is_blocked !== true;
        return `<tr class="hover:bg-slate-50"><td class="px-5 py-4 font-bold">${name}</td><td class="px-5 py-4">${s.nis || '-'}</td><td class="px-5 py-4 font-mono text-xs text-[#16325B]">${rfid}</td><td class="px-5 py-4"><span class="rounded-full px-2.5 py-1 text-xs font-bold ${active ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}">${active ? 'Aktif' : 'Terblokir'}</span></td><td class="px-5 py-4"><button type="button" onclick="toggleCardStatus('${s.id}')" class="rounded-lg border px-3 py-1.5 text-xs font-bold ${active ? 'border-amber-300 text-amber-700' : 'border-emerald-300 text-emerald-700'}">${active ? 'Blokir' : 'Aktifkan'}</button></td></tr>`;
    }).join('') : '<tr><td colspan="5" class="px-5 py-8 text-center text-slate-400">Tidak ada kartu dengan status ini.</td></tr>';
    if (pagination) pagination.innerHTML = renderAdminPagination(start, list.length, state.rfidPage, totalPages, 'changeRfidPage');
}

function renderAdminPagination(start, total, page, totalPages, changeFunction) {
    const first = total ? start + 1 : 0;
    const last = Math.min(start + 10, total);
    return `<div class="flex flex-col gap-2 border-t border-slate-100 bg-slate-50/50 px-5 py-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between"><span>Menampilkan <b>${first} - ${last}</b> dari <b>${total}</b> data</span><div class="flex items-center gap-2"><button type="button" onclick="${changeFunction}(-1)" ${page === 1 ? 'disabled' : ''} class="rounded-lg border bg-white px-3 py-1.5 font-bold disabled:opacity-40">&laquo; Prev</button><span class="font-bold text-slate-700">Hal ${page} / ${totalPages}</span><button type="button" onclick="${changeFunction}(1)" ${page >= totalPages ? 'disabled' : ''} class="rounded-lg border bg-white px-3 py-1.5 font-bold disabled:opacity-40">Next &raquo;</button></div></div>`;
}

function setTopUpFilter(filter) {
    state.topUpFilter = ['all', 'today', 'week', 'month'].includes(filter) ? filter : 'all';
    state.topUpPage = 1;
    document.querySelectorAll('[data-topup-filter]').forEach(button => {
        const active = button.dataset.topupFilter === state.topUpFilter;
        button.className = `topup-filter rounded-lg border px-3 py-2 text-xs font-bold ${active ? 'border-[#16325B] bg-[#16325B] text-white' : 'border-slate-200 bg-white text-slate-600'}`;
    });
    renderTopUpHistory();
}
function getFilteredTopUpTransactions() {
    const now = new Date();
    return (state.transactions || []).filter(tx => {
        if (!isTopUpTransaction(tx)) return false;
        if (!tx.created_at) return state.topUpFilter === 'all';
        const date = new Date(tx.created_at);
        if (state.topUpFilter === 'today' && date.toDateString() !== now.toDateString()) return false;
        if (state.topUpFilter === 'week' && date < new Date(now.getTime() - 7 * 86400000)) return false;
        if (state.topUpFilter === 'month' && (date.getFullYear() !== now.getFullYear() || date.getMonth() !== now.getMonth())) return false;
        if (state.topUpMonthFrom && date < new Date(`${state.topUpMonthFrom}-01T00:00:00`)) return false;
        if (state.topUpMonthTo) { const to = new Date(`${state.topUpMonthTo}-01T00:00:00`); to.setMonth(to.getMonth() + 1); if (date >= to) return false; }
        return true;
    }).sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
}
function setTopUpMonthRange() {
    state.topUpMonthFrom = document.getElementById('topup-month-from')?.value || '';
    state.topUpMonthTo = document.getElementById('topup-month-to')?.value || '';
    state.topUpPage = 1;
    renderTopUpHistory();
}
function resetTopUpMonthRange() {
    const from = document.getElementById('topup-month-from'); const to = document.getElementById('topup-month-to');
    if (from) from.value = ''; if (to) to.value = '';
    state.topUpMonthFrom = ''; state.topUpMonthTo = '';
    setTopUpFilter('all');
}
async function refreshAdminFeed() {
    await loadTransactions();
    await loadSantriData();
    renderAdminRealtimeFeed();
}
function drillDownRfidStatus(status) { switchAdminTab('santri'); setSantriStatusFilter(status === 'active' ? 'active' : 'all'); }
function renderTopUpHistory() {
    const tbody = document.getElementById('topup-table-body'); const pagination = document.getElementById('topup-pagination-container');
    if (!tbody) return;
    const list = getFilteredTopUpTransactions(); const totalPages = Math.max(1, Math.ceil(list.length / state.pageSize));
    if (state.topUpPage > totalPages) state.topUpPage = totalPages;
    const start = (state.topUpPage - 1) * state.pageSize; const pageData = list.slice(start, start + state.pageSize);
    tbody.innerHTML = pageData.length ? pageData.map(tx => {
        const date = tx.created_at ? new Date(tx.created_at) : null;
        const dateText = date && !isNaN(date) ? date.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '-';
        const name = getSantriNameById(tx.santri_id); const admin = tx.kasir_name || tx.admin_name || tx.description || 'Admin Pesantren';
        return `<tr class="hover:bg-slate-50"><td class="px-5 py-4 text-slate-600">${dateText}</td><td class="px-5 py-4 font-bold text-slate-800">${name}</td><td class="px-5 py-4 font-extrabold text-emerald-600">Rp ${Number(tx.total_amount || 0).toLocaleString('id-ID')}</td><td class="px-5 py-4 text-slate-700">${admin}</td></tr>`;
    }).join('') : '<tr><td colspan="4" class="px-5 py-8 text-center text-slate-400">Belum ada riwayat top-up pada filter ini.</td></tr>';
    if (pagination) pagination.innerHTML = renderAdminPagination(start, list.length, state.topUpPage, totalPages, 'changeTopUpPage');
}

function openAdminModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function closeAdminModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.remove('flex');
    modal.classList.add('hidden');
}

function openModal(id) {
    openAdminModal(id);
}

function closeModal(id) {
    closeAdminModal(id);
}

window.openAdminModal = openAdminModal;
window.closeAdminModal = closeAdminModal;
window.openModal = openModal;
window.closeModal = closeModal;

window.loadSantriData = loadSantriData;
window.loadKasirData = loadKasirData;
window.loadKasir = loadKasir;
window.loadDashboardAdminMetrics = loadDashboardAdminMetrics;
window.loadTransactions = loadTransactions;
window.handleTopUpSubmit = handleTopUpSubmit;
window.handleAddSantriSubmit = handleAddSantriSubmit;
window.handleSaveSantri = handleSaveSantri;
window.loadSantri = loadSantri;
window.openEditSantriModal = openEditSantriModal;
window.handleEditSantriSubmit = handleEditSantriSubmit;
window.toggleCardStatus = toggleCardStatus;
window.deleteSantri = deleteSantri;
window.onSearchSantriTable = onSearchSantriTable;
window.renderSantriTable = renderSantriTable;
window.changePage = changePage;
window.renderKasirTable = renderKasirTable;
window.handleAddKasirSubmit = handleAddKasirSubmit;
window.handleAddKasir = handleAddKasir;
window.deleteKasir = deleteKasir;
window.openQuickTopUp = openQuickTopUp;
window.openGlobalTopUp = openGlobalTopUp;
window.onSearchSantriTopUp = onSearchSantriTopUp;
window.selectSantriByIndex = selectSantriByIndex;
window.selectSantriForTopUp = selectSantriForTopUp;
window.calculateTopUpPreview = calculateTopUpPreview;
window.renderTopUpSelect = renderTopUpSelect;
window.updateTodayTransactionStats = updateTodayTransactionStats;
window.updateDashboardStats = updateDashboardStats;
window.toggleAdminSidebar = toggleAdminSidebar;
window.switchAdminTab = switchAdminTab;
window.refreshAdminFeed = refreshAdminFeed;
window.setRfidFilter = setRfidFilter;
window.changeRfidPage = changeRfidPage;
window.setSantriStatusFilter = setSantriStatusFilter;
window.filterAdminSantriStatus = setSantriStatusFilter;
window.changeAdminFeedPage = changeAdminFeedPage;
window.drillDownSantri = drillDownSantri;
window.renderAdminAlerts = renderAdminAlerts;
window.renderAdminTrendChart = renderAdminTrendChart;
window.openEditKasirModal = openEditKasirModal;
window.handleEditKasirSubmit = handleEditKasirSubmit;
window.setTopUpFilter = setTopUpFilter;
window.changeTopUpPage = changeTopUpPage;
window.renderTopUpHistory = renderTopUpHistory;
window.setTopUpMonthRange = setTopUpMonthRange;
window.resetTopUpMonthRange = resetTopUpMonthRange;
window.drillDownRfidStatus = drillDownRfidStatus;
window.renderAdminPagination = renderAdminPagination;
window.showLowBalanceSantri = showLowBalanceSantri;
window.showProblemCards = showProblemCards;

// Render initial tab and keep feed/statistics fresh
setTimeout(() => switchAdminTab(state.adminTab || 'beranda'), 0);
if (!window.__adminAutoRefresh) {
    window.__adminAutoRefresh = setInterval(() => {
        if (state.activeScreen === 'screen-admin') refreshAdminFeed();
    }, 30000);
}