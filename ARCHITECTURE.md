# Arsitektur Frontend SAKUIN (React + TypeScript)

Dokumen ini menjelaskan struktur folder, alur routing, protokol komunikasi data, strategi caching/bandwidth, dan panduan integrasi dengan backend **Next.js TypeScript**.

---

## 1. Struktur Folder (`src/`)

```text
src/
├── main.tsx                  # Entry point React + CSS
├── App.tsx                   # Root app (BrowserRouter + AuthProvider)
├── index.css                 # Tailwind CSS + utilitas global
│
├── config/                   # Konfigurasi aplikasi & environment
│   ├── env.ts                # Membaca VITE_SUPABASE_* dan VITE_API_BASE_URL
│   └── supabase.ts           # Instance Supabase client
│
├── constants/                # Konstanta aplikasi (pagination, kategori, interval)
│   └── index.ts
│
├── types/                    # Kontrak Data (TypeScript Interfaces)
│   ├── auth.ts               # AuthUser, UserRole, LoginCredentials
│   ├── school.ts             # School, SystemLog, Payload pesantren
│   ├── santri.ts             # Santri, KasirUser, Payload santri & kasir
│   ├── kasir.ts              # Product, CartItem, Transaction, PaymentMethod
│   └── index.ts              # Barrel export
│
├── services/                 # Protocol & Data Access Layer
│   ├── apiClient.ts          # Helper fetch() standar untuk Next.js /api/*
│   ├── auth.service.ts       # Protokol login (users/profiles & wali santri)
│   ├── school.service.ts     # Protokol CRUD pesantren, metrik & log
│   ├── santri.service.ts     # Protokol CRUD santri & top-up saldo
│   ├── kasir.service.ts      # Protokol akun kasir, produk, checkout POS & riwayat
│   ├── wali.service.ts       # Protokol data anak & transaksi wali
│   └── index.ts              # Barrel export
│
├── context/                  # Global State
│   └── AuthContext.tsx       # Menyimpan currentUser, alert global, login/logout
│
├── routes/                   # Routing & Role Guard
│   ├── AppRoutes.tsx         # Peta route aplikasi
│   └── ProtectedRoute.tsx    # Proteksi akses berdasarkan UserRole
│
├── components/               # Komponen UI Bersama (Reusable)
│   ├── layout/
│   │   ├── Header.tsx        # Top navbar + logo + tombol keluar
│   │   └── MainLayout.tsx    # Layout utama (Header + AlertBanner + Outlet)
│   └── ui/
│       ├── AlertBanner.tsx   # Banner notifikasi sukses/error
│       ├── Modal.tsx         # Komponen modal generik
│       └── Skeleton.tsx      # Skeleton loading (StatCard, Table, ProductGrid, Wali)
│
├── utils/
│   ├── cache.ts              # In-memory TTL cache + request deduplication
│   └── format.ts             # formatRupiah, formatTanggal, formatTimeWIB
│
└── features/                 # Modul Bisnis per Role
    ├── auth/
    │   └── LoginPage.tsx
    ├── superadmin/
    │   ├── SuperAdminPage.tsx
    │   └── components/ (AddPesantrenModal, ManagePesantrenModal)
    ├── admin/
    │   ├── AdminPesantrenPage.tsx
    │   └── components/ (AddSantriModal, EditSantriModal, TopUpModal, AddKasirModal)
    ├── kasir/
    │   ├── KasirPage.tsx
    │   └── components/ (AddProductModal, EditProductModal)
    └── wali/
        ├── WaliPage.tsx
        └── components/ (TransactionDetailModal)
```

---

## 2. Alur Workflow & Routing (`routes/`)

1. User masuk ke `/login` (`LoginPage`).
2. `AuthContext.login()` memanggil `authService.login()`.
3. Setelah berhasil, `getHomeRouteForRole(user.role)` mengarahkan user sesuai rolenya:
   - `super_admin` -> `/superadmin` (`SuperAdminPage`)
   - `admin` / `admin_pesantren` -> `/admin` (`AdminPesantrenPage`)
   - `kasir` / `kasir_warung` -> `/kasir` (`KasirPage`)
   - `wali_santri` -> `/wali` (`WaliPage`)
4. `ProtectedRoute` memastikan user yang belum login dikembalikan ke `/login`, dan user tidak bisa membuka halaman milik role lain.

---

## 3. Caching, Performa & Efisiensi Bandwidth (`src/utils/cache.ts`)

- **In-Memory TTL Cache**:
  - `schools`: 60 detik
  - `products` & `kasir`: 30 detik
  - `santri` & `logs`: 20 detik
  - `transactions`: 15 detik
- **Request Deduplication**: Request paralel dengan key yang sama otomatis memakai satu promise yang sama agar tidak terjadi duplikasi panggilan jaringan.
- **Smart Invalidation**: Setiap mutasi (`add`, `update`, `delete`, `topUp`, `checkout`) langsung meng-invalidate prefix cache terkait dan melakukan `forceRefresh`. Saat `logout()`, seluruh cache dibersihkan (`clearAllCache()`).
- **Bandwidth Limits**: Query riwayat transaksi dibatasi `.limit(50)`, log aktivitas `.limit(10)`, dan hanya memilih kolom yang dibutuhkan.

---

## 4. Arah Integrasi ke Backend Next.js TypeScript

Ketika backend **Next.js TypeScript** (`app/api/.../route.ts`) sudah siap:
1. Kontrak data di `src/types/*` dapat langsung dipakai ulang sebagai DTO request/response antara Frontend React dan Backend Next.js.
2. Pada `src/services/*.service.ts`, ganti pemanggilan `supabaseClient.from(...)` menjadi `apiRequest(...)` dari `src/services/apiClient.ts`.
3. Komponen UI di `src/features/*` tidak perlu diubah karena seluruh akses data sudah terisolasi di layer `src/services/*`.
