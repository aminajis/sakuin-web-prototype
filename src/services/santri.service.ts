import { supabaseClient } from '@/config/supabase';
import {
  AddKasirPayload,
  AddSantriPayload,
  KasirUser,
  Santri,
  UpdateSantriPayload,
} from '@/types';

export const santriService = {
  async getSantriList(): Promise<Santri[]> {
    const { data, error } = await supabaseClient
      .from('santri')
      .select('*')
      .order('id', { ascending: true });

    if (error || !data) return [];
    return data as Santri[];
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

  async getTodayTransactionsTotal(): Promise<number> {
    const todayStr = new Date().toISOString().split('T')[0];
    const { data: txs } = await supabaseClient
      .from('transactions')
      .select('total_amount, created_at');

    return (txs || [])
      .filter((t) => t.created_at && String(t.created_at).startsWith(todayStr))
      .reduce((sum, t) => sum + (Number(t.total_amount) || 0), 0);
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
          saldo: payload.saldo,
          school_id: payload.school_id || 8,
        },
      ])
      .select();

    if (error) throw error;
  },

  async updateSantri(payload: UpdateSantriPayload): Promise<void> {
    const updateData: Record<string, unknown> = {
      nama: payload.nama,
      nis: payload.nis,
      kelas: payload.kelas,
      rfid_tag: payload.rfid_tag,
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
  },

  async toggleCardStatus(santri: Santri): Promise<string> {
    const currentStatus = (santri.status || 'Active').toLowerCase();
    const newStatus = currentStatus === 'active' ? 'Blocked' : 'Active';

    const { error } = await supabaseClient
      .from('santri')
      .update({ status: newStatus })
      .eq('id', santri.id);

    if (error) throw error;
    return newStatus;
  },

  async deleteSantri(id: number | string): Promise<void> {
    const { error } = await supabaseClient.from('santri').delete().eq('id', id);
    if (error) throw error;
  },

  async topUpSaldo(
    santri: Santri,
    amount: number,
    method: string,
    schoolId?: number | string | null
  ): Promise<void> {
    const newBalance = (Number(santri.balance) || 0) + amount;

    const { error } = await supabaseClient
      .from('santri')
      .update({ balance: newBalance })
      .eq('id', santri.id);

    if (error) throw error;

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
  },

  async getKasirList(): Promise<KasirUser[]> {
    const { data, error } = await supabaseClient
      .from('users')
      .select('*')
      .in('role', ['kasir', 'kasir_warung'])
      .order('id', { ascending: true });

    if (error || !Array.isArray(data)) return [];
    return data.filter((user) => {
      const userRole = String(user.role || '').toLowerCase();
      return userRole === 'kasir' || userRole === 'kasir_warung';
    }) as KasirUser[];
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
  },

  async deleteKasir(kasirId: number | string): Promise<void> {
    const { error } = await supabaseClient
      .from('kasir')
      .delete()
      .eq('id', kasirId);
    if (error) throw error;
  },
};
