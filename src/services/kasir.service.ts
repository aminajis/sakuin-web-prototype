import { supabaseClient } from '@/config/supabase';
import { MIN_KASIR_CHECKOUT_AMOUNT } from '@/constants';
import {
  AddKasirPayload,
  CartItem,
  KasirUser,
  PaymentMethod,
  Product,
  ProductPayload,
  Santri,
  Transaction,
} from '@/types';
import { CACHE_TTL, cachedQuery, invalidateCachePrefix } from '@/utils/cache';

export const kasirService = {
  async getKasirList(forceRefresh = false): Promise<KasirUser[]> {
    return cachedQuery(
      'kasir:list',
      CACHE_TTL.KASIR,
      async () => {
        const { data, error } = await supabaseClient
          .from('users')
          .select('id, name, username, role, school_id')
          .in('role', ['kasir', 'kasir_warung'])
          .order('id', { ascending: true });

        if (error || !Array.isArray(data)) return [];
        return data.filter((user) => {
          const userRole = String(user.role || '').toLowerCase();
          return userRole === 'kasir' || userRole === 'kasir_warung';
        }) as KasirUser[];
      },
      forceRefresh
    );
  },

  async addKasir(payload: AddKasirPayload): Promise<void> {
    const { error } = await supabaseClient.from('users').insert([
      {
        username: payload.username,
        password: payload.password || 'kasir123',
        role: 'kasir_warung',
        name: payload.name,
        school_id: payload.school_id,
      },
    ]);

    if (error) throw error;
    invalidateCachePrefix('kasir:');
  },

  async updateKasir(
    id: number | string,
    payload: { name: string; username: string; password?: string }
  ): Promise<void> {
    const updatePayload: Record<string, unknown> = {
      name: payload.name,
      username: payload.username,
    };
    if (payload.password) {
      updatePayload.password = payload.password;
    }

    const { error } = await supabaseClient
      .from('users')
      .update(updatePayload)
      .eq('id', id);

    if (error) throw error;
    invalidateCachePrefix('kasir:');
  },

  async deleteKasir(kasirId: number | string): Promise<void> {
    const { error } = await supabaseClient
      .from('users')
      .delete()
      .eq('id', kasirId);
    if (error) {
      const { error: fallbackError } = await supabaseClient
        .from('kasir')
        .delete()
        .eq('id', kasirId);
      if (fallbackError) throw fallbackError;
    }
    invalidateCachePrefix('kasir:');
  },

  async getProducts(forceRefresh = false): Promise<Product[]> {
    return cachedQuery(
      'products:list',
      CACHE_TTL.PRODUCTS,
      async () => {
        const { data, error } = await supabaseClient
          .from('products')
          .select('id, name, category, price, stock, icon, school_id')
          .order('id', { ascending: true });

        if (error) throw error;
        return (data || []) as Product[];
      },
      forceRefresh
    );
  },

  async addProduct(payload: ProductPayload): Promise<void> {
    const { error } = await supabaseClient.from('products').insert([
      {
        name: payload.name,
        category: payload.category,
        price: payload.price,
        stock: payload.stock,
        icon: payload.icon,
        school_id: payload.school_id || 8,
      },
    ]);
    if (error) throw error;
    invalidateCachePrefix('products:');
  },

  async updateProduct(
    id: number | string,
    payload: Omit<ProductPayload, 'school_id'>
  ): Promise<void> {
    const { error } = await supabaseClient
      .from('products')
      .update({
        name: payload.name,
        category: payload.category,
        price: payload.price,
        stock: payload.stock,
        icon: payload.icon,
      })
      .eq('id', id);

    if (error) throw error;
    invalidateCachePrefix('products:');
  },

  async deleteProduct(id: number | string): Promise<void> {
    const { error } = await supabaseClient
      .from('products')
      .delete()
      .eq('id', id);
    if (error) throw error;
    invalidateCachePrefix('products:');
  },

  async getTransactionHistory(forceRefresh = false): Promise<Transaction[]> {
    return cachedQuery(
      'transactions:history:50',
      CACHE_TTL.TRANSACTIONS,
      async () => {
        const { data, error } = await supabaseClient
          .from('transactions')
          .select(
            'id, santri_id, kasir_name, items, total_amount, type, created_at, school_id'
          )
          .order('created_at', { ascending: false })
          .limit(100);

        if (error) throw error;
        return Array.isArray(data) ? (data as Transaction[]) : [];
      },
      forceRefresh
    );
  },

  /**
   * Mengosongkan rfid_code pada tabel rfid_scans (id=1) setelah terbaca
   * agar kartu yang sama bisa di-tap ulang di ESP32.
   */
  async clearRfidScan(): Promise<void> {
    try {
      await supabaseClient
        .from('rfid_scans')
        .update({ rfid_code: '' })
        .eq('id', 1);
    } catch {
      // Abaikan jika tabel tidak tersedia
    }
  },

  async pollRfidScan(): Promise<string | null> {
    try {
      const { data, error } = await supabaseClient
        .from('rfid_scans')
        .select('rfid_code')
        .eq('id', 1)
        .maybeSingle();

      if (error || !data?.rfid_code) return null;
      const code = String(data.rfid_code).trim();
      if (!code) return null;
      await this.clearRfidScan();
      return code;
    } catch {
      return null;
    }
  },

  /**
   * Menarik data santri terbaru langsung dari Supabase berdasarkan RFID atau NIS.
   */
  async findSantriFreshByScan(scanCode: string): Promise<Santri | null> {
    const code = scanCode.trim();
    if (!code) return null;

    const { data, error } = await supabaseClient
      .from('santri')
      .select('*')
      .or(`rfid_code.eq.${code},rfid_tag.eq.${code},nis.eq.${code}`)
      .limit(1)
      .maybeSingle();

    if (error || !data) return null;
    return {
      ...data,
      saldo: Number(data.saldo ?? data.balance ?? 0),
      balance: Number(data.saldo ?? data.balance ?? 0),
    } as Santri;
  },

  async checkout(params: {
    cart: CartItem[];
    products: Product[];
    paymentMethod: PaymentMethod;
    selectedSantri: Santri | null;
    cashReceived?: number;
    kasirName?: string;
  }): Promise<{
    totalCost: number;
    newBalance: number;
    cashReceived: number;
    change: number;
    createdAt: string;
  }> {
    const {
      cart,
      products,
      paymentMethod,
      selectedSantri,
      cashReceived = 0,
      kasirName = 'Kasir Kantin',
    } = params;

    const totalCost = cart.reduce(
      (sum, item) => sum + Number(item.price || 0) * Number(item.qty || 1),
      0
    );

    if (totalCost < MIN_KASIR_CHECKOUT_AMOUNT) {
      throw new Error(
        `Minimal belanja/jajan adalah Rp ${MIN_KASIR_CHECKOUT_AMOUNT.toLocaleString('id-ID')}!`
      );
    }

    let newBalance = 0;
    let change = 0;

    if (paymentMethod === 'rfid') {
      if (!selectedSantri) {
        throw new Error(
          'Pilih / Tap kartu RFID santri terlebih dahulu untuk pembayaran RFID!'
        );
      }

      if ((selectedSantri.status || 'Active').toLowerCase() !== 'active') {
        throw new Error(
          `Kartu santri ${selectedSantri.full_name || selectedSantri.name} sedang diblokir (${selectedSantri.status})!`
        );
      }

      const currentBalance = Number(
        selectedSantri.saldo ?? selectedSantri.balance ?? 0
      );
      if (currentBalance < totalCost) {
        throw new Error(
          `Saldo santri tidak cukup! Saldo: Rp ${currentBalance.toLocaleString('id-ID')}, Total: Rp ${totalCost.toLocaleString('id-ID')}`
        );
      }

      newBalance = currentBalance - totalCost;

      const { error: balanceError } = await supabaseClient
        .from('santri')
        .update({ saldo: newBalance, balance: newBalance })
        .eq('id', selectedSantri.id);

      if (balanceError) {
        await supabaseClient
          .from('santri')
          .update({ saldo: newBalance })
          .eq('id', selectedSantri.id);
        await supabaseClient
          .from('santri')
          .update({ balance: newBalance })
          .eq('id', selectedSantri.id);
      }
    } else {
      if (!cashReceived || cashReceived < totalCost) {
        throw new Error(
          `Uang tunai kurang! Total belanja Rp ${totalCost.toLocaleString('id-ID')}, diterima Rp ${cashReceived.toLocaleString('id-ID')}`
        );
      }
      change = cashReceived - totalCost;
    }

    // Potong stok produk secara paralel
    await Promise.all(
      cart.map((item) => {
        const product = products.find((p) => String(p.id) === String(item.id));
        if (!product) return Promise.resolve();
        const nextStock = Math.max(
          0,
          (Number(product.stock) || 0) - Number(item.qty || 0)
        );
        return supabaseClient
          .from('products')
          .update({ stock: nextStock })
          .eq('id', product.id);
      })
    );

    const createdAt = new Date().toISOString();
    const itemsPayload = cart.map((item) => ({
      name: item.name,
      qty: Number(item.qty || 1),
      price: Number(item.price || 0),
    }));

    const txType = paymentMethod === 'rfid' ? 'RFID' : 'Cash';
    const fullPayload = {
      santri_id: selectedSantri ? String(selectedSantri.id) : null,
      total_amount: Number(totalCost),
      type: txType,
      kasir_name: kasirName,
      items: itemsPayload,
      created_at: createdAt,
    };

    const { error: insertError } = await supabaseClient
      .from('transactions')
      .insert([fullPayload]);

    if (insertError) {
      // Fallback jika kolom payment_type / kasir_name tidak ada di skema tabel
      const { error: minimalError } = await supabaseClient
        .from('transactions')
        .insert([
          {
            santri_id: selectedSantri ? String(selectedSantri.id) : null,
            total_amount: Number(totalCost),
            items: itemsPayload,
            created_at: createdAt,
          },
        ]);

      if (minimalError) {
        throw new Error(`Transaksi gagal: ${minimalError.message}`);
      }
    }

    invalidateCachePrefix('products:');
    invalidateCachePrefix('santri:');
    invalidateCachePrefix('transactions:');
    invalidateCachePrefix('wali:');

    return {
      totalCost,
      newBalance,
      cashReceived,
      change,
      createdAt,
    };
  },
};
