async function loadSuperAdminMetrics() {
    try {
        const currentUser = state.currentUser || {};
        const activeSchoolId = Number(currentUser.school_id ?? currentUser.schoolId ?? currentUser.pesantren_id ?? 0) || 0;
        const activeSchoolName = currentUser.school_name || currentUser.pesantren_name || '';

        const { data: listSantri } = await supabaseClient
            .from('santri')
            .select('id, name');

        const totalSantri = listSantri ? listSantri.length : 0;
        state.globalSantriCount = totalSantri;

        const elCard = document.getElementById('statTotalSantriGlobal');
        if (elCard) elCard.textContent = `${totalSantri} Santri`;

        const schools = Array.isArray(state.schools) ? state.schools : [];
        const scopedSchools = activeSchoolId > 0 ? schools.filter((school) => Number(school.id) === activeSchoolId) : schools;
        state.schools = scopedSchools.map((school) => ({
            ...school,
            santri_count: String((school.name || '')).toLowerCase().includes('al huda') ? totalSantri : Number(school.santri_count || 0)
        }));

        let txQuery = supabaseClient.from('transactions').select('total_amount, school_id');
        if (activeSchoolId > 0) {
            txQuery = txQuery.eq('school_id', activeSchoolId);
        }

        const { data: txRows, error: txError } = await txQuery;
        const totalSaldoGlobal = txError || !Array.isArray(txRows)
            ? 0
            : txRows.reduce((sum, row) => sum + (Number(row.total_amount) || 0), 0);
        state.globalBalanceTotal = totalSaldoGlobal;

        const totalBalanceEl = document.getElementById('statTotalPerputaranGlobal') || document.getElementById('superadmin-total-balance');
        if (totalBalanceEl) totalBalanceEl.textContent = formatRupiah(totalSaldoGlobal);

        renderSchoolTable();
    } catch (err) {
        state.globalSantriCount = 0;
        state.globalBalanceTotal = 0;
        const totalSantriEl = document.getElementById('statTotalSantriGlobal');
        if (totalSantriEl) totalSantriEl.textContent = '0 Santri';
        const totalBalanceEl = document.getElementById('statTotalPerputaranGlobal') || document.getElementById('superadmin-total-balance');
        if (totalBalanceEl) totalBalanceEl.textContent = 'Rp 0';
    }
}

async function loadSuperAdminStats() {
    return loadSuperAdminMetrics();
}

async function loadSuperAdminActivityLog() {
    try {
        const { data, error } = await supabaseClient
            .from('activity_logs')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(10);

        if (!error && Array.isArray(data) && data.length > 0) {
            state.systemLogs = data.map(item => ({
                activity: item.activity || item.action || 'Aktivitas sistem',
                branch: item.branch || item.cabang || item.school_name || 'Global',
                time: item.created_at ? new Date(item.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB' : 'Baru'
            }));
        } else {
            state.systemLogs = [...defaultSystemLogs].slice(0, 10);
        }
        renderSystemLogTable();
    } catch (err) {
        state.systemLogs = [...defaultSystemLogs].slice(0, 10);
        renderSystemLogTable();
    }
}

async function loadSchools() {
    try {
        const { data, error } = await supabaseClient
            .from('schools')
            .select('*');

        if (error) {
            state.schools = [];
            renderSchoolTable();
            return;
        }

        state.schools = Array.isArray(data) ? data : [];
        syncSchoolSantriCounts();
        renderSchoolTable();
    } catch (err) {
        state.schools = [];
        renderSchoolTable();
    }
}

async function syncSchoolSantriCounts() {
    if (!Array.isArray(state.schools) || state.schools.length === 0) return;

    const schools = state.schools;
    const santriRows = Array.isArray(state.santriList) ? state.santriList : [];

    schools.forEach((school) => {
        let count = 0;
        const schoolId = String(school.id ?? '');
        const schoolName = String(school.name || '');

        count = santriRows.filter((santri) => {
            const santriSchoolId = String(santri.school_id ?? santri.pesantren_id ?? santri.cabang_id ?? '');
            const santriSchoolName = String(santri.school_name || santri.pesantren || santri.cabang || santri.pesantren_name || '');

            return (
                (schoolId && santriSchoolId && santriSchoolId === schoolId) ||
                (schoolName && santriSchoolName && santriSchoolName.toLowerCase() === schoolName.toLowerCase()) ||
                (schoolId && String(santri.schoolId ?? santri.schoolid ?? '') === schoolId)
            );
        }).length;

        if (count === 0 && Number(school.santri_count) > 0) {
            count = Number(school.santri_count);
        }

        school.santri_count = count;
    });
}

function renderSchoolTable() {
    const tbody = document.getElementById('superadmin-school-table-body');
    if (!tbody) return;

    const schools = state.schools || [];
    const totalPesantren = document.getElementById('superadmin-total-pesantren');
    const totalSantri = document.getElementById('statTotalSantriGlobal');
    const totalBalance = document.getElementById('superadmin-total-balance');

    const schoolCount = schools.length;
    const localSantriCount = schools.reduce((sum, school) => sum + (Number(school.santri_count) || 0), 0);
    const balanceTotal = schools.reduce((sum, school) => sum + (Number(school.balance) || 0), 0);
    const displayedSantriCount = Number.isFinite(state.globalSantriCount) && state.globalSantriCount >= 0 ? state.globalSantriCount : localSantriCount;
    const displayedBalance = Number.isFinite(state.globalBalanceTotal) && state.globalBalanceTotal >= 0 ? state.globalBalanceTotal : balanceTotal;

    if (totalPesantren) totalPesantren.innerText = `${schoolCount} Pesantren`;
    if (totalSantri) totalSantri.innerText = `${displayedSantriCount} Santri`;
    if (totalBalance) totalBalance.innerText = `Rp ${displayedBalance.toLocaleString('id-ID')}`;

    if (schools.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="px-6 py-4 text-center text-slate-400">Belum ada cabang pesantren.</td></tr>';
        return;
    }

    tbody.innerHTML = schools.map(school => {
        const status = school.status || 'Aktif';
        const statusClass = status === 'Aktif' ? 'bg-emerald-100 text-emerald-700' : status === 'Suspend' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700';
        const isAlHuda = String(school.name || '').toLowerCase().includes('al huda');
        const realSchoolCount = isAlHuda ? Number(state.globalSantriCount || 0) : Number(school.santri_count) || 0;
        return `
            <tr class="hover:bg-slate-50/80">
                <td class="px-6 py-4 font-bold text-slate-900">${school.name}</td>
                <td class="px-6 py-4">${school.admin_name || school.name}</td>
                <td class="px-6 py-4">${realSchoolCount} Santri</td>
                <td class="px-6 py-4"><span class="text-xs px-2.5 py-1 rounded-full font-bold ${statusClass}">${status}</span></td>
                <td class="px-6 py-4"><button onclick="openManagePesantren('${school.id}')" class="text-blue-600 hover:underline font-semibold text-xs">Kelola</button></td>
            </tr>
        `;
    }).join('');
}

function renderSystemLogTable() {
    const tbody = document.getElementById('superadmin-activity-log-body');
    if (!tbody) return;

    const logs = (state.systemLogs || []).slice(0, 10);
    tbody.innerHTML = logs.map(log => `
        <tr class="hover:bg-slate-50/80">
            <td class="px-6 py-3 font-medium text-slate-700">${log.activity}</td>
            <td class="px-6 py-3 text-slate-600">${log.branch}</td>
            <td class="px-6 py-3 text-xs text-slate-400">${log.time}</td>
        </tr>
    `).join('');
}

async function openManagePesantrenModal(schoolId) {
    const sId = Number(schoolId);
    const school = (state.schools || []).find(item => Number(item.id) === sId);
    if (!school) return;

    const modal = document.getElementById('modalManagePesantren');
    const header = modal?.querySelector('.flex.items-center.justify-between');
    if (modal && header && !header.querySelector('.close-modal')) {
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'close-modal text-slate-400 hover:text-slate-600';
        closeBtn.setAttribute('data-modal-id', 'modalManagePesantren');
        closeBtn.innerHTML = '<i class="fa-solid fa-xmark text-lg"></i>';
        header.appendChild(closeBtn);
    }

    document.getElementById('manage-pesantren-id').value = school.id;
    document.getElementById('input-edit-school-name').value = school.name || '';
    document.getElementById('input-edit-school-kode').value = school.kode_pesantren || '';
    document.getElementById('input-edit-school-status').value = school.status || 'Aktif';

    try {
        const { data: adminData } = await supabaseClient
            .from('users')
            .select('*')
            .eq('school_id', sId)
            .eq('role', 'admin_pesantren')
            .maybeSingle();

        document.getElementById('input-edit-admin-name').value = adminData?.name || adminData?.admin_name || school.admin_name || '';
        document.getElementById('input-edit-admin-username').value = adminData?.username || school.username || '';
        document.getElementById('input-edit-admin-password').value = adminData?.password || school.password || '';
        document.getElementById('input-edit-school-status').value = adminData?.status || school.status || 'Aktif';
    } catch (err) {
        console.warn('Gagal memuat admin pesantren:', err);
        document.getElementById('input-edit-admin-name').value = school.admin_name || '';
        document.getElementById('input-edit-admin-username').value = school.username || '';
        document.getElementById('input-edit-admin-password').value = school.password || '';
        document.getElementById('input-edit-school-status').value = school.status || 'Aktif';
    }

    openModal('modalManagePesantren');
}

function openManagePesantren(id) {
    return openManagePesantrenModal(id);
}

async function handleAddPesantren(event) {
    event.preventDefault();
    const name = document.getElementById('add-pesantren-name').value.trim();
    const kodePesantren = document.getElementById('add-pesantren-kode').value.trim().toUpperCase();
    const adminName = document.getElementById('add-pesantren-admin').value.trim();
    const username = document.getElementById('add-pesantren-username').value.trim();
    const password = document.getElementById('add-pesantren-password').value.trim() || 'admin123';
    const status = document.getElementById('add-pesantren-status').value || 'Aktif';

    if (!name || !kodePesantren || !adminName || !username) {
        showAlert('Nama pesantren, kode pesantren, nama admin, dan username wajib diisi!', 'error');
        return;
    }

    const schoolPayload = {
        name,
        kode_pesantren: kodePesantren
    };

    try {
        const { data: newSchool, error: schoolError } = await supabaseClient
            .from('schools')
            .insert([schoolPayload])
            .select();

        if (schoolError) throw schoolError;

        const newSchoolId = Array.isArray(newSchool) && newSchool.length > 0 ? Number(newSchool[0].id) : null;
        if (!newSchoolId || !Number.isFinite(newSchoolId) || newSchoolId <= 0) {
            throw new Error('ID sekolah tidak valid setelah insert.');
        }

        const { error: userError } = await supabaseClient
            .from('users')
            .insert([{
                username,
                password,
                name: adminName,
                role: 'admin',
                school_id: newSchoolId
            }]);

        if (userError) throw userError;

        state.schools = [...(state.schools || []), {
            id: newSchoolId,
            name,
            kode_pesantren: kodePesantren,
            admin_name: adminName,
            username,
            password,
            status,
            santri_count: 0,
            balance: 0
        }];

        state.systemLogs = [{
            activity: 'Pendaftaran Cabang',
            branch: name,
            time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB'
        }, ...(state.systemLogs || [])].slice(0, 10);

        renderSchoolTable();
        renderSystemLogTable();
        closeModal('modalManagePesantren');
        event.target.reset();
        showAlert(`Pesantren <b>${name}</b> berhasil ditambahkan!`, 'success');

        if (typeof loadSchools === 'function') await loadSchools();
    } catch (err) {
        console.error('Gagal menambah pesantren:', err);
        showAlert('Gagal menambahkan pesantren: ' + (err?.message || 'Terjadi kesalahan'), 'error');
    }
}

async function handleAddPesantrenSubmit(e) {
    return handleAddPesantren(e);
}

async function handleUpdatePesantren(e) {
    e.preventDefault();
    const id = document.getElementById('manage-pesantren-id').value;
    const school = (state.schools || []).find(item => String(item.id) === String(id));
    if (!school) return;

    const newName = document.getElementById('input-edit-school-name').value.trim();
    const newKodePesantren = document.getElementById('input-edit-school-kode')?.value.trim().toUpperCase() || school.kode_pesantren || '';
    const newAdminName = document.getElementById('input-edit-admin-name').value.trim();
    const newUsername = document.getElementById('input-edit-admin-username').value.trim();
    const newPassword = document.getElementById('input-edit-admin-password').value.trim() || 'admin123';
    const newStatus = document.getElementById('input-edit-school-status').value || 'Aktif';

    if (!newName || !newKodePesantren || !newAdminName || !newUsername) {
        showAlert('Semua field kelola pesantren wajib diisi!', 'error');
        return;
    }

    const previousUsername = school.username || '';
    school.name = newName;
    school.kode_pesantren = newKodePesantren;
    school.admin_name = newAdminName;
    school.username = newUsername;
    school.password = newPassword;
    school.status = newStatus;

    try {
        const { error } = await supabaseClient
            .from('schools')
            .update({
                name: newName,
                kode_pesantren: newKodePesantren,
                admin_name: newAdminName,
                username: newUsername,
                password: newPassword,
                status: newStatus
            })
            .eq('id', school.id);
        if (error) throw error;
    } catch (err) {
        console.warn('Update sekolah gagal:', err);
        showAlert('Gagal memperbarui data pesantren: ' + (err?.message || 'Terjadi kesalahan'), 'error');
        return;
    }

    try {
        await supabaseClient
            .from('users')
            .update({
                name: newAdminName,
                username: newUsername,
                password: newPassword
            })
            .eq('username', previousUsername || newUsername);
    } catch (userErr) {
        console.warn('Update user admin gagal:', userErr);
    }

    state.systemLogs = [{
        activity: 'Perbarui Data Cabang',
        branch: newName,
        time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB'
    }, ...(state.systemLogs || [])].slice(0, 10);

    renderSchoolTable();
    renderSystemLogTable();
    closeModal('modalManagePesantren');
    showAlert('Data Pesantren Berhasil Diperbarui!', 'success');
}

async function handleSavePesantrenSubmit(e) {
    return handleUpdatePesantren(e);
}

async function resetPesantrenPassword() {
    const id = document.getElementById('manage-pesantren-id').value;
    const school = (state.schools || []).find(item => String(item.id) === String(id));
    if (!school) return;

    school.password = 'admin123';
    state.systemLogs = [{
        activity: 'Reset Password Admin Utama',
        branch: school.name,
        time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB'
    }, ...(state.systemLogs || [])].slice(0, 10);

    renderSystemLogTable();
    closeModal('modalManagePesantren');
    showAlert(`Password admin utama <b>${school.name}</b> berhasil direset ke <b>admin123</b>.`, 'success');
}

async function handleDeletePesantren() {
    const id = document.getElementById('manage-pesantren-id').value;
    const school = (state.schools || []).find(item => String(item.id) === String(id));
    if (!school) return;

    if (!confirm(`Hapus cabang ${school.name}?`)) return;

    try {
        const { error } = await supabaseClient
            .from('schools')
            .delete()
            .eq('id', school.id);

        if (error) throw error;
    } catch (err) {
        console.warn('Delete sekolah gagal:', err);
        showAlert('Gagal menghapus pesantren: ' + (err?.message || 'Terjadi kesalahan'), 'error');
        return;
    }

    state.schools = (state.schools || []).filter(item => String(item.id) !== String(id));
    state.systemLogs = [{
        activity: 'Hapus Cabang Pesantren',
        branch: school.name,
        time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB'
    }, ...(state.systemLogs || [])].slice(0, 10);

    renderSchoolTable();
    renderSystemLogTable();
    closeModal('modalManagePesantren');
    showAlert(`Pesantren <b>${school.name}</b> berhasil dihapus.`, 'success');
}

async function deletePesantren() {
    return handleDeletePesantren();
}

window.loadSchools = loadSchools;
window.loadSuperAdminStats = loadSuperAdminStats;
window.loadSuperAdminMetrics = loadSuperAdminMetrics;
window.loadSuperAdminActivityLog = loadSuperAdminActivityLog;
window.renderSchoolTable = renderSchoolTable;
window.renderSystemLogTable = renderSystemLogTable;
window.openManagePesantren = openManagePesantren;
window.openManagePesantrenModal = openManagePesantrenModal;
window.handleAddPesantren = handleAddPesantren;
window.handleAddPesantrenSubmit = handleAddPesantrenSubmit;
window.handleUpdatePesantren = handleUpdatePesantren;
window.handleSavePesantrenSubmit = handleSavePesantrenSubmit;
window.resetPesantrenPassword = resetPesantrenPassword;
window.handleDeletePesantren = handleDeletePesantren;
window.deletePesantren = deletePesantren;
