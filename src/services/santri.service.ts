import { supabaseClient } from '@/config/supabase';
import { MIN_TOPUP_AMOUNT } from '@/constants';
import { AddSantriPayload, Santri, UpdateSantriPayload } from '@/types';
import { CACHE_TTL, cachedQuery, invalidateCachePrefix } from '@/utils/cache';

export const santriService = {
  async getSantriList(forceRefresh = false): Promise<Santri[]> {
    return cachedQuery(
      'santri:list',
      CACHE_TTL.SANTRI,
      async () => {
        const { data, error } = await supabaseClient
          .from('santri')
          .select('*')
          .order('id', { ascending: true });

        if (error || !data) return [];
        return data as Santri[];
      },
      forceRefresh
    );
  },

  async getSantriById(id: number | string): Promise<Santri | null> {
    const { data, error } = await supabaseClient
      .from('santri')
      .select('*')
      .eq('id', id)
      .single();
    if (error || !data) return null;
    return data as Santri;
  },

  async getTodayTransactionsTotal(forceRefresh = false): Promise<number> {
    const todayStr = new Date().toISOString().split('T')[0];
    return cachedQuery(
      `transactions:today:${todayStr}`,
      CACHE_TTL.TRANSACTIONS,
      async () => {
        const { data: txs } = await supabaseClient
          .from('transactions')
          .select('total_amount, created_at')
          .gte('created_at', `${todayStr}T00:00:00`);

        return (txs || [])
          .filter(
            (t) => t.created_at && String(t.created_at).startsWith(todayStr)
          )
          .reduce((sum, t) => sum + (Number(t.total_amount) || 0), 0);
      },
      forceRefresh
    );
  },

  async addSantri(payload: AddSantriPayload): Promise<void> {
    const { error } = await supabaseClient
      .from('santri')
      .insert([
        {
          name: payload.name,
          full_name: payload.name,
          nis: payload.nis,
          kelas: payload.kelas,
          rfid_tag: payload.rfid,
          rfid_code: payload.rfid,
          parent_name: payload.parent_name,
          parent_phone: payload.parent_phone,
          parent_password: payload.parent_password || '123456',
          balance: payload.saldo,
          saldo: payload.saldo,
          school_id: payload.school_id || 8,
        },
      ])
      .select();

    if (error) throw error;
    invalidateCachePrefix('santri:');
    invalidateCachePrefix('schools:metrics');
  },

  async updateSantri(payload: UpdateSantriPayload): Promise<void> {
    const updateData: Record<string, unknown> = {
      name: payload.nama,
      full_name: payload.nama,
      nis: payload.nis,
      kelas: payload.kelas,
      rfid_tag: payload.rfid_tag,
      rfid_code: payload.rfid_tag,
      parent_name: payload.parent_name,
      parent_phone: payload.parent_phone,
    };

    if (payload.parent_password) {
      updateData.parent_password = payload.parent_password;
    }

    const { error } = await supabaseClient
      .from('santri')
      .update(updateData)
      .eq('id', payload.id);

    if (error) throw error;
    invalidateCachePrefix('santri:');
  },

  async toggleCardStatus(santri: Santri): Promise<string> {
    const currentStatus = (santri.status || 'Active').toLowerCase();
    const newStatus = currentStatus === 'active' ? 'Blocked' : 'Active';

    const { error } = await supabaseClient
      .from('santri')
      .update({ status: newStatus })
      .eq('id', santri.id);

    if (error) throw error;
    invalidateCachePrefix('santri:');
    return newStatus;
  },

  async deleteSantri(id: number | string): Promise<void> {
    const { error } = await supabaseClient.from('santri').delete().eq('id', id);
    if (error) throw error;
    invalidateCachePrefix('santri:');
    invalidateCachePrefix('schools:metrics');
  },

  async topUpSaldo(
    santri: Santri,
    amount: number,
    method: string,
    schoolId?: number | string | null
  ): Promise<void> {
    if (amount < MIN_TOPUP_AMOUNT) {
      throw new Error(
        `Minimal top-up saldo adalah Rp ${MIN_TOPUP_AMOUNT.toLocaleString('id-ID')}!`
      );
    }
    const currentBalance = Number(santri.balance ?? santri.saldo ?? 0);
    const newBalance = currentBalance + amount;

    const { error } = await supabaseClient
      .from('santri')
      .update({ balance: newBalance, saldo: newBalance })
      .eq('id', santri.id);

    if (error) {
      const { error: fallbackError } = await supabaseClient
        .from('santri')
        .update({ balance: newBalance })
        .eq('id', santri.id);
      if (fallbackError) throw fallbackError;
    }

    await supabaseClient.from('transactions').insert([
      {
        santri_id: String(santri.id),
        kasir_name: 'Admin Pesantren',
        school_id: schoolId || santri.school_id || null,
        items: [
          {
            name: `Top-Up Saldo (${method})`,
            qty: 1,
            price: amount,
            subtotal: amount,
          },
        ],
        total_amount: amount,
        type: 'Top-Up',
        created_at: new Date().toISOString(),
      },
    ]);

    invalidateCachePrefix('santri:');
    invalidateCachePrefix('transactions:');
    invalidateCachePrefix('wali:');
  },
};
