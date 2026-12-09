import { supabaseClient } from '@/config/supabase';
import { Santri, Transaction, TransactionItem } from '@/types';
import { CACHE_TTL, cachedQuery } from '@/utils/cache';

export function normalizeWaliItems(
  rawItems: Transaction['items']
): TransactionItem[] {
  if (!rawItems) return [];
  if (Array.isArray(rawItems)) {
    return rawItems.filter((item) => item && typeof item === 'object');
  }
  if (typeof rawItems === 'string') {
    try {
      const parsed = JSON.parse(rawItems);
      if (Array.isArray(parsed)) {
        return parsed.filter((item) => item && typeof item === 'object');
      }
      if (parsed && typeof parsed === 'object') {
        return [parsed];
      }
    } catch {
      return [];
    }
  }
  if (typeof rawItems === 'object') {
    return [rawItems];
  }
  return [];
}

export const waliService = {
  async getChildrenByParentPhone(
    phone: string,
    forceRefresh = false
  ): Promise<Santri[]> {
    if (!phone) return [];
    return cachedQuery(
      `wali:children:${phone}`,
      CACHE_TTL.SANTRI,
      async () => {
        const { data, error } = await supabaseClient
          .from('santri')
          .select('*')
          .eq('parent_phone', phone);

        if (error || !Array.isArray(data)) return [];
        return data.filter(
          (child) => String(child.parent_phone || '').trim() === phone
        ) as Santri[];
      },
      forceRefresh
    );
  },

  async getChildTransactions(
    childId: string,
    childNis: string,
    forceRefresh = false
  ): Promise<Transaction[]> {
    return cachedQuery(
      `wali:tx:${childId}:${childNis}`,
      CACHE_TTL.TRANSACTIONS,
      async () => {
        const { data, error } = await supabaseClient
          .from('transactions')
          .select('*')
          .or(`santri_id.eq.${childId},santri_id.eq.${childNis}`)
          .order('created_at', { ascending: false })
          .limit(50);

        if (error) {
          console.error('Error fetch transactions:', error);
          return [];
        }
        return (data || []) as Transaction[];
      },
      forceRefresh
    );
  },
};
