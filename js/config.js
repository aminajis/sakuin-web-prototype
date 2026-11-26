const SUPABASE_URL = 'https://ppxtscpxagsvhasuzbmt.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_BtR0rs-MjYWAXvhjm9vF-g_9qevMmCv';
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const fallbackSantri = [];

const fallbackKasir = [];

const defaultSchools = [
    { id: 1, name: 'Pondok Pesantren Al-Hidayah', admin_name: 'Ust. M. Ridwan', username: 'admin.hidayah', password: 'admin123', status: 'Aktif', santri_count: 450 },
    { id: 2, name: 'Madrasah Tahfidz Nurul Fajar', admin_name: 'Ust. Ahmad Fauzi', username: 'admin.nurul', password: 'admin123', status: 'Review', santri_count: 390 }
];

const defaultSystemLogs = [
    { activity: 'Pendaftaran Cabang', branch: 'Pondok Pesantren Al-Hidayah', time: '08:42 WIB' },
    { activity: 'Pengaturan Hardware RFID', branch: 'Madrasah Tahfidz Nurul Fajar', time: '09:15 WIB' },
    { activity: 'Akses Admin Utama', branch: 'Pondok Pesantren Al-Hidayah', time: '10:03 WIB' }
];

let state = {
    currentUser: null,
    activeScreen: 'screen-login',
    scannedRFID: '9847281',
    paymentMethod: 'rfid',
    cart: [],
    santriList: [],
    kasirList: [],
    schools: defaultSchools,
    systemLogs: defaultSystemLogs,
    globalSantriCount: 0,
    currentPage: 1,
    pageSize: 5,
    santriSearchQuery: '',
    waliChildren: [],
    activeChildIndex: 0,
    waliCurrentTransactions: [],
    products: [
        { id: 101, name: 'Al-Qur\'an Hafalan', category: 'Kitab & Buku', price: 65000, icon: 'fa-book-quran' },
        { id: 102, name: 'Kitab Safinatun Najah', category: 'Kitab & Buku', price: 15000, icon: 'fa-book' },
        { id: 103, name: 'Kitab Ta\'lim Muta\'allim', category: 'Kitab & Buku', price: 22000, icon: 'fa-book-open' },
        { id: 104, name: 'Buku Tulis Sidu 38 Lembar', category: 'Kitab & Buku', price: 4500, icon: 'fa-pen-to-square' },
        { id: 105, name: 'Nasi Goreng Kantin', category: 'Makanan', price: 12000, icon: 'fa-utensils' },
        { id: 106, name: 'Roti Bakar Cokelat', category: 'Makanan', price: 8000, icon: 'fa-bread-slice' },
        { id: 107, name: 'Air Mineral 600ml', category: 'Minuman', price: 3000, icon: 'fa-bottle-water' },
        { id: 108, name: 'Es Teh Manis', category: 'Minuman', price: 4000, icon: 'fa-glass-water' }
    ],
    activeKasirSantri: null
};

let currentSearchResults = [];
let waliRefreshTimer = null;

function formatRupiah(value) {
    return `Rp ${Number(value || 0).toLocaleString('id-ID')}`;
}

function formatTanggal(dateValue, withTime = false) {
    if (!dateValue) return '-';
    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) return String(dateValue);
    const dateText = date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
    if (!withTime) return dateText;
    const timeText = date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    return `${dateText}, ${timeText} WIB`;
}

function getCurrentSchoolId() {
    const user = state.currentUser || {};
    const candidates = [user.school_id, user.schoolId, user.pesantren_id, user.schoolID];
    for (const value of candidates) {
        if (value !== undefined && value !== null && String(value).trim() !== '') {
            return String(value);
        }
    }
    return '';
}

function getCurrentSchoolName() {
    const user = state.currentUser || {};
    const schoolId = getCurrentSchoolId();
    const school = (state.schools || []).find(item => String(item.id) === String(schoolId));
    if (school && school.name) return school.name;
    if (user.school_name || user.pesantren_name) return user.school_name || user.pesantren_name;
    return 'Pesantren';
}

async function hydrateCurrentUserSchoolName() {
    const user = state.currentUser;
    if (!user || !user.school_id) return;

    const currentSchoolName = getCurrentSchoolName();
    if (currentSchoolName && currentSchoolName !== 'Pesantren') {
        user.school_name = currentSchoolName;
        return;
    }

    try {
        const { data, error } = await supabaseClient
            .from('schools')
            .select('name')
            .eq('id', user.school_id)
            .maybeSingle();

        if (!error && data && data.name) {
            user.school_name = data.name;
            const schoolList = state.schools || [];
            const exists = schoolList.some(item => String(item.id) === String(user.school_id));
            if (!exists) {
                state.schools = [...schoolList, { id: user.school_id, name: data.name }];
            }
        }
    } catch (err) {
        console.warn('Gagal mengambil nama sekolah user:', err);
    }
}

function renderAdminSchoolHeader() {
    const badge = document.getElementById('admin-school-name');
    if (badge) badge.textContent = getCurrentSchoolName().toUpperCase();
}

function openModal(id) { document.getElementById(id)?.classList.remove('hidden'); }
function closeModal(id) { document.getElementById(id)?.classList.add('hidden'); }

function showAlert(message, type = 'success') {
    const alertBox = document.getElementById('alert-container');
    if (!alertBox) return;
    const bgClass = type === 'success' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-rose-50 text-rose-800 border-rose-200';
    alertBox.className = `mb-4 p-4 rounded-2xl border text-xs font-medium flex items-center justify-between ${bgClass}`;
    alertBox.innerHTML = `<span>${message}</span><button onclick="this.parentElement.classList.add('hidden')"><i class="fa-solid fa-xmark"></i></button>`;
    alertBox.classList.remove('hidden');
    setTimeout(() => alertBox.classList.add('hidden'), 4000);
}

state.activeCategory = 'Semua';

document.addEventListener('DOMContentLoaded', async () => {
    await loadSchools();
    await loadSantriData();
    await loadKasirData();
    await loadSuperAdminStats();
    await loadSuperAdminActivityLog();
    renderSchoolTable();
    renderSystemLogTable();
    await loadProducts();
    renderProducts('Semua');
    renderCart();
    updateKasirSantriCard();
    showScreen('screen-login');
});

window.supabaseClient = supabaseClient;
window.state = state;
window.formatRupiah = formatRupiah;
window.formatTanggal = formatTanggal;
