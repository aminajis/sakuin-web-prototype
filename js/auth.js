function handleRoleChange() {
    const usernameInput = document.getElementById('loginUsername') || document.getElementById('login-username');
    const passwordInput = document.getElementById('loginPassword') || document.getElementById('login-password');
    if (usernameInput) usernameInput.placeholder = 'Username / No. HP / NIS';
    if (passwordInput) passwordInput.placeholder = 'Masukkan kata sandi';
}

function onRoleChange() {
    handleRoleChange();
}

async function showScreen(screenId) {
    ['screen-login', 'screen-superadmin', 'screen-admin', 'screen-kasir', 'screen-wali'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
    });
    const target = document.getElementById(screenId);
    if (target) target.classList.remove('hidden');
    state.activeScreen = screenId;
    renderHeaderUser();
    renderAdminSchoolHeader();

    if (screenId === 'screen-kasir') {
        await loadProducts();
        await loadSantriData();
        await loadKasirTransactionHistory();
        bindKasirProductSearch();
        bindProductPaginationControls();
        bindKasirPaymentButtons();
        setKasirTab('catalog');

        const catalogTab = document.getElementById('kasirTabCatalog');
        const historyTab = document.getElementById('kasirTabHistory');
        if (catalogTab) catalogTab.onclick = () => setKasirTab('catalog');
        if (historyTab) historyTab.onclick = () => setKasirTab('history');
    }

    if (screenId === 'screen-admin') {
        await loadSantriData();
        await loadKasirData();
        await loadTransactions();
    }

    if (screenId === 'screen-superadmin') {
        await loadSchools();
        await loadSuperAdminMetrics();
        await loadSuperAdminActivityLog();
    }

    if (screenId === 'screen-wali') {
        await renderWaliDashboard();
        startWaliAutoRefresh();
    } else {
        stopWaliAutoRefresh();
    }
}

function renderHeaderUser() {
    const el = document.getElementById('header-user-info');
    if (!el) return;
    if (!state.currentUser) { el.innerHTML = ''; return; }
    el.innerHTML = `<span class="text-xs text-white font-bold mr-2">${state.currentUser.name}</span><button onclick="handleLogout()" class="bg-blue-900 text-xs px-3 py-1.5 rounded-xl">Keluar</button>`;
    renderAdminSchoolHeader();
}

async function handleLogin(e) {
    e.preventDefault();

    const usernameInput = document.getElementById('loginUsername') || document.getElementById('login-username');
    const passwordInput = document.getElementById('loginPassword') || document.getElementById('login-password');
    const username = (usernameInput?.value || '').trim();
    const password = (passwordInput?.value || '').trim();

    if (!username || !password) {
        showAlert('Username / No. HP / NIS dan kata sandi wajib diisi!', 'error');
        return;
    }

    const normalizedInput = username.toLowerCase();
    const normalizedPhone = normalizedInput.replace(/\D/g, '');
    
    // Normalisasi pencarian nama: hapus titik & ubah spasi ganda ("Bpk.Zaldi" -> "Bpk Zaldi")
    const cleanSearchName = normalizedInput.replace(/\./g, ' ').replace(/\s+/g, ' ').trim();
    const alphaNumericInput = normalizedInput.replace(/[^a-z0-9]/g, '');

    // 1. CEK LOGIN ADMIN / KASIR / SUPERADMIN DI TABEL USERS & PROFILES
    const tables = ['users', 'profiles'];
    for (const tableName of tables) {
        try {
            const { data, error } = await supabaseClient.from(tableName).select('*').limit(200);
            if (error) continue;

            const matchedUser = (Array.isArray(data) ? data : []).find((item) => {
                const itemRole = String(item.role || item.user_role || '').toLowerCase();
                const passwordMatches = String(item.password ?? item.user_password ?? '').trim() === password;
                const loginValues = [
                    item.username,
                    item.phone,
                    item.mobile,
                    item.no_hp,
                    item.email,
                    item.nis,
                    item.user_name,
                    item.name,
                    item.full_name
                ];

                const isMatch = loginValues.some((value) => {
                    const normalizedValue = String(value ?? '').trim().toLowerCase();
                    if (!normalizedValue) return false;
                    const cleanValue = normalizedValue.replace(/[^a-z0-9]/g, '');
                    return normalizedValue === normalizedInput || 
                           (normalizedPhone && normalizedValue.replace(/\D/g, '') === normalizedPhone) ||
                           (cleanValue && cleanValue === alphaNumericInput);
                });

                return passwordMatches && isMatch && ['super_admin', 'admin', 'kasir', 'kasir_warung'].includes(itemRole);
            });

            if (matchedUser) {
                const userRole = String(matchedUser.role || matchedUser.user_role || '').toLowerCase();
                state.currentUser = {
                    ...matchedUser,
                    role: userRole,
                    name: matchedUser.name || matchedUser.full_name || matchedUser.username || 'Pengguna',
                    school_id: Number(matchedUser.school_id ?? matchedUser.schoolId ?? matchedUser.pesantren_id ?? matchedUser.schoolID ?? 0) || null
                };

                await hydrateCurrentUserSchoolName();
                await reloadCurrentTenantData();

                if (userRole === 'super_admin') {
                    showScreen('screen-superadmin');
                    return;
                }
                if (userRole.includes('kasir')) {
                    showScreen('screen-kasir');
                    return;
                }
                showScreen('screen-admin');
                return;
            }
        } catch (err) {
            console.warn(`Gagal mengecek tabel ${tableName}:`, err);
        }
    }

    // 2. CEK LOGIN WALI SANTRI DI TABEL SANTRI
    try {
        const { data: waliData, error: waliError } = await supabaseClient
            .from('santri')
            .select('*')
            .or(`parent_phone.eq.${username},parent_name.ilike.%${cleanSearchName}%,parent_name.ilike.%${username}%,nis.eq.${username}`);

        if (!waliError && Array.isArray(waliData)) {
            const validChildren = waliData.filter((child) => {
                const passwordMatches = String(child.parent_password ?? '').trim() === password;
                const normalizedParentPhone = String(child.parent_phone ?? '').trim().toLowerCase();
                const normalizedParentName = String(child.parent_name ?? '').trim().toLowerCase();
                const normalizedNis = String(child.nis ?? '').trim().toLowerCase();

                // Pembandingan berbasis karakter alfa-numerik murni ("bpkzaldi" vs "bpkzaldi")
                const cleanParentName = normalizedParentName.replace(/[^a-z0-9]/g, '');

                const isMatch = normalizedParentPhone === normalizedInput ||
                    normalizedParentName.includes(cleanSearchName) ||
                    (alphaNumericInput.length > 2 && cleanParentName.includes(alphaNumericInput)) ||
                    normalizedNis === normalizedInput ||
                    (normalizedPhone && normalizedParentPhone.replace(/\D/g, '') === normalizedPhone);

                return passwordMatches && isMatch;
            });

            if (validChildren.length > 0) {
                const firstChild = validChildren[0];
                state.currentUser = {
                    role: 'wali_santri',
                    name: firstChild.parent_name || firstChild.name || 'Wali Santri',
                    phone: firstChild.parent_phone || username,
                    username: username,
                    school_id: Number(firstChild.school_id ?? firstChild.pesantren_id ?? 0) || null
                };
                state.waliChildren = validChildren;
                state.activeChildIndex = 0;

                await renderWaliDashboard();
                await reloadCurrentTenantData();
                showScreen('screen-wali');
                return;
            }
        }
    } catch (err) {
        console.warn('Gagal mengecek login wali santri:', err);
    }

    showAlert('Login gagal! Username / No. HP / NIS atau kata sandi tidak sesuai.', 'error');
}

function handleLogout() {
    stopWaliAutoRefresh();
    state.currentUser = null;
    state.waliChildren = [];
    state.activeChildIndex = 0;
    state.waliCurrentTransactions = [];
    showScreen('screen-login');
}

function handleLogoClick() {
    if (state.currentUser) {
        if (state.currentUser.role === 'super_admin') {
            showScreen('screen-superadmin');
            return;
        }
        if (state.currentUser.role === 'admin') {
            showScreen('screen-admin');
            return;
        }
        if (state.currentUser.role === 'kasir_warung' || state.currentUser.role === 'kasir') {
            showScreen('screen-kasir');
            return;
        }
        if (state.currentUser.role === 'wali_santri') {
            showScreen('screen-wali');
            return;
        }
    }
    showScreen('screen-login');
}

function quickFill(role, username, password) {
    const usernameInput = document.getElementById('loginUsername') || document.getElementById('login-username');
    const passwordInput = document.getElementById('loginPassword') || document.getElementById('login-password');
    if (usernameInput) usernameInput.value = username;
    if (passwordInput) passwordInput.value = password;
    handleRoleChange();
}

async function reloadCurrentTenantData() {
    await loadSantri();
    await loadKasir();
    await loadProducts();
    await loadTransactions();
}

window.handleLogin = handleLogin;
window.handleLogout = handleLogout;
window.handleLogoClick = handleLogoClick;
window.quickFill = quickFill;
window.handleRoleChange = handleRoleChange;
window.onRoleChange = onRoleChange;
window.showScreen = showScreen;
window.renderHeaderUser = renderHeaderUser;