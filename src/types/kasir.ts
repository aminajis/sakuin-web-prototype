export type ProductCategory = 'Semua' | 'Makanan' | 'Minuman' | 'Kitab & Buku';

export type PaymentMethod = 'rfid' | 'cash';

export interface Product {
  id: number | string;
  name: string;
  category: string;
  price: number;
  stock?: number;
  icon?: string;
  school_id?: number;
}

export interface ProductPayload {
  name: string;
  category: string;
  price: number;
  stock: number;
  icon: string;
  school_id?: number;
}

export interface CartItem extends Product {
  qty: number;
}

export interface TransactionItem {
  name?: string;
  product_name?: string;
  item_name?: string;
  qty?: number;
  quantity?: number;
  price?: number;
  subtotal?: number;
  total?: number;
}

export interface Transaction {
  id?: number | string;
  santri_id?: string | null;
  kasir_name?: string;
  school_id?: string | number | null;
  items?: TransactionItem[] | TransactionItem | string;
  total_amount?: number;
  amount?: number;
  type?: string;
  payment_type?: string;
  created_at: string;
}
