import { supabaseClient } from '@/config/supabase';
import {
  AddPesantrenPayload,
  School,
  SystemLog,
  UpdatePesantrenPayload,
} from '@/types';
import { CACHE_TTL, cachedQuery, invalidateCachePrefix } from '@/utils/cache';
import { formatTimeWIB } from '@/utils/format';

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

export const schoolService = {
  async getSchools(forceRefresh = false): Promise<School[]> {
    return cachedQuery(
      'schools:list',
      CACHE_TTL.SCHOOLS,
      async () => {
        const { data, error } = await supabaseClient
          .from('schools')
          .select('*');
        if (error || !Array.isArray(data)) return [];
        return data as School[];
      },
      forceRefresh
    );
  },

  async getSuperAdminMetrics(
    activeSchoolId?: number | null,
    forceRefresh = false
  ) {
    const key = `schools:metrics:${activeSchoolId || 'all'}`;
    return cachedQuery(
      key,
      CACHE_TTL.TRANSACTIONS,
      async () => {
        const { data: listSantri } = await supabaseClient
          .from('santri')
          .select('id');
        const globalSantriCount = listSantri ? listSantri.length : 0;

        let txQuery = supabaseClient
          .from('transactions')
          .select('total_amount, school_id');
        if (activeSchoolId && activeSchoolId > 0) {
          txQuery = txQuery.eq('school_id', activeSchoolId);
        }

        const { data: txRows, error: txError } = await txQuery;
        const globalBalanceTotal =
          txError || !Array.isArray(txRows)
            ? 0
            : txRows.reduce(
                (sum, row) => sum + (Number(row.total_amount) || 0),
                0
              );

        return { globalSantriCount, globalBalanceTotal };
      },
      forceRefresh
    );
  },

  async getActivityLogs(forceRefresh = false): Promise<SystemLog[]> {
    return cachedQuery(
      'schools:logs',
      CACHE_TTL.LOGS,
      async () => {
        try {
          const { data, error } = await supabaseClient
            .from('activity_logs')
            .select('activity, action, branch, cabang, school_name, created_at')
            .order('created_at', { ascending: false })
            .limit(10);

          if (!error && Array.isArray(data) && data.length > 0) {
            return data.map((item) => ({
              activity: item.activity || item.action || 'Aktivitas sistem',
              branch: item.branch || item.cabang || item.school_name || 'Global',
              time: formatTimeWIB(item.created_at),
            }));
          }
        } catch {
          // Fallback ke default logs
        }
        return [...DEFAULT_SYSTEM_LOGS].slice(0, 10);
      },
      forceRefresh
    );
  },

  async getAdminForSchool(schoolId: number) {
    const { data } = await supabaseClient
      .from('users')
      .select('id, name, username, password, role, school_id')
      .eq('school_id', schoolId)
      .in('role', ['admin', 'admin_pesantren'])
      .maybeSingle();
    return data;
  },

  async addPesantren(payload: AddPesantrenPayload): Promise<School> {
    const { data: newSchool, error: schoolError } = await supabaseClient
      .from('schools')
      .insert([
        {
          name: payload.name,
          kode_pesantren: payload.kodePesantren.toUpperCase(),
        },
      ])
      .select();

    if (schoolError) throw schoolError;

    const newSchoolId =
      Array.isArray(newSchool) && newSchool.length > 0
        ? Number(newSchool[0].id)
        : null;
    if (!newSchoolId || !Number.isFinite(newSchoolId) || newSchoolId <= 0) {
      throw new Error('ID sekolah tidak valid setelah insert.');
    }

    const { error: userError } = await supabaseClient.from('users').insert([
      {
        username: payload.username,
        password: payload.password || 'admin123',
        name: payload.adminName,
        role: 'admin',
        school_id: newSchoolId,
      },
    ]);

    if (userError) throw userError;

    invalidateCachePrefix('schools:');

    return {
      id: newSchoolId,
      name: payload.name,
      kode_pesantren: payload.kodePesantren.toUpperCase(),
      admin_name: payload.adminName,
      username: payload.username,
      password: payload.password || 'admin123',
      status: payload.status || 'Aktif',
      santri_count: 0,
      balance: 0,
    };
  },

  async updatePesantren(payload: UpdatePesantrenPayload): Promise<void> {
    const { error } = await supabaseClient
      .from('schools')
      .update({
        name: payload.name,
        kode_pesantren: payload.kodePesantren.toUpperCase(),
      })
      .eq('id', payload.id);

    if (error) throw error;

    try {
      await supabaseClient
        .from('users')
        .update({
          name: payload.adminName,
          username: payload.username,
          password: payload.password,
        })
        .eq('username', payload.previousUsername || payload.username);
    } catch (err) {
      console.warn('Update user admin gagal:', err);
    }

    invalidateCachePrefix('schools:');
  },

  async deletePesantren(id: number): Promise<void> {
    const { error } = await supabaseClient.from('schools').delete().eq('id', id);
    if (error) throw error;
    invalidateCachePrefix('schools:');
  },
};
