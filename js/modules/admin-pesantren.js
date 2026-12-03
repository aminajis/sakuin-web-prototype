async function loadSantriData() {
    try {
        const currentUser = state.currentUser || {};
        const role = String(currentUser.role || '').toLowerCase();

        if (!['admin', 'kasir_warung', 'kasir', 'wali_santri'].includes(role)) {
            state.santriList = [];
            renderSantriTable();
            renderTopUpSelect();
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
        renderTopUpSelect();
        updateDashboardStats();
    } catch (err) {
        state.santriList = [];
        await syncSchoolSantriCounts();
        await loadSuperAdminStats();
        renderSantriTable();
        renderTopUpSelect();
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

    if (!statEl) return 0;

    const todayStr = new Date().toISOString().split('T')[0];
    const { data: txs } = await supabaseClient
        .from('transactions')
        .select('total_amount, created_at');

    const totalHariIni = (txs || [])
        .filter(t => t.created_at && String(t.created_at).startsWith(todayStr))
        .reduce((sum, t) => sum + (Number(t.total_amount) || 0), 0);

    statEl.textContent = formatRupiah(totalHariIni);
    return totalHariIni;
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
    if (!query) return state.santriList;

    return state.santriList.filter(s => {
        const nama = (s.nama || s.name || s.full_name || '').toLowerCase();
        const nis = (s.nis || '').toLowerCase();
        const rfid = (s.rfid_code || s.rfid_tag || '').toLowerCase();
        return nama.includes(query) || nis.includes(query) || rfid.includes(query);
    });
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
        return `
            <tr class="hover:bg-slate-50/80">
                <td class="px-6 py-4 font-bold text-slate-900">${nama}</td>
                <td class="px-6 py-4 font-mono text-xs text-indigo-600 font-semibold">${username}</td>
                <td class="px-6 py-4"><span class="bg-emerald-100 text-emerald-700 text-xs px-2.5 py-1 rounded-full font-bold">Aktif</span></td>
                <td class="px-6 py-4">
                    <button onclick="deleteKasir(${id}, '${nama.replace(/'/g, "\\'")}')" class="text-rose-600 hover:text-rose-800 text-xs font-semibold">
                        <i class="fa-solid fa-trash mr-1"></i> Hapus Kasir
                    </button>
                </td>
            </tr>
        `;
    }).join('');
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
    const santri = state.santriList.find(s => s.id === id);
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