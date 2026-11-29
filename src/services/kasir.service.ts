import { supabaseClient } from '@/config/supabase';
import {
  CartItem,
  PaymentMethod,
  Product,
  ProductPayload,
  Santri,
  Transaction,
} from '@/types';

export const kasirService = {
  async getProducts(): Promise<Product[]> {
    const { data, error } = await supabaseClient
      .from('products')
      .select('*')
      .order('id', { ascending: true });

    if (error) throw error;
    return (data || []) as Product[];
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
  },

  async deleteProduct(id: number | string): Promise<void> {
    const { error } = await supabaseClient
      .from('products')
      .delete()
      .eq('id', id);
    if (error) throw error;
  },

  async getTransactionHistory(): Promise<Transaction[]> {
    const { data, error } = await supabaseClient
      .from('transactions')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return Array.isArray(data) ? (data as Transaction[]) : [];
  },

  async checkout(params: {
    cart: CartItem[];
    products: Product[];
    paymentMethod: PaymentMethod;
    selectedSantri: Santri | null;
  }): Promise<{ totalCost: number; newBalance: number }> {
    const { cart, products, paymentMethod, selectedSantri } = params;
    const totalCost = cart.reduce(
      (sum, item) => sum + Number(item.price || 0) * Number(item.qty || 1),
      0
    );

    let newBalance = 0;

    if (paymentMethod === 'rfid') {
      if (!selectedSantri) {
        throw new Error(
          'Pilih / Scan santri terlebih dahulu untuk pembayaran RFID!'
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
    }

    // Potong stok produk
    for (const item of cart) {
      const product = products.find((p) => String(p.id) === String(item.id));
      if (product) {
        const nextStock = Math.max(
          0,
          (Number(product.stock) || 0) - Number(item.qty || 0)
        );
        await supabaseClient
          .from('products')
          .update({ stock: nextStock })
          .eq('id', product.id);
      }
    }

    const payload = {
      santri_id: selectedSantri ? String(selectedSantri.id) : null,
      total_amount: Number(totalCost),
      items: cart.map((item) => ({
        name: item.name,
        qty: Number(item.qty || 1),
        price: Number(item.price || 0),
      })),
      created_at: new Date().toISOString(),
    };

    const { error: insertError } = await supabaseClient
      .from('transactions')
      .insert([payload]);

    if (insertError) {
      throw new Error(`Transaksi gagal: ${insertError.message}`);
    }

    return { totalCost, newBalance };
  },
};
