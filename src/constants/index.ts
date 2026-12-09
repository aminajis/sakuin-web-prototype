import { ProductCategory, SystemLog } from '@/types';

export const DEFAULT_PAGE_SIZE = 5;
export const KASIR_PRODUCTS_PER_PAGE = 6;
export const WALI_AUTO_REFRESH_MS = 15000;
export const MIN_TOPUP_AMOUNT = 10000;
export const MIN_KASIR_CHECKOUT_AMOUNT = 1000;

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  'Semua',
  'Makanan',
  'Minuman',
  'Kitab & Buku',
];

export const DEFAULT_SYSTEM_LOGS: SystemLog[] = [
  {
    activity: 'Pendaftaran Cabang',
    branch: 'Pondok Pesantren Al-Hidayah',
    time: '08:42 WIB',
  },
  {
    activity: 'Pengaturan Hardware RFID',
    branch: 'Madrasah Tahfidz Nurul Fajar',
    time: '09:15 WIB',
  },
  {
    activity: 'Akses Admin Utama',
    branch: 'Pondok Pesantren Al-Hidayah',
    time: '10:03 WIB',
  },
];
