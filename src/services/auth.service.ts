import { supabaseClient } from '@/config/supabase';
import { AuthUser, LoginCredentials, Santri, UserRole } from '@/types';

export interface LoginResult {
  user: AuthUser;
  waliChildren?: Santri[];
}

export const authService = {
  async hydrateUserSchoolName(user: AuthUser): Promise<AuthUser> {
    if (!user.school_id || user.school_name) return user;
    try {
      const { data, error } = await supabaseClient
        .from('schools')
        .select('name')
        .eq('id', user.school_id)
        .maybeSingle();

      if (!error && data?.name) {
        return { ...user, school_name: data.name };
      }
    } catch (err) {
      console.warn('Gagal mengambil nama sekolah user:', err);
    }
    return user;
  },

  async login({ username, password }: LoginCredentials): Promise<LoginResult> {
    const trimmedUsername = username.trim();
    const trimmedPassword = password.trim();

    if (!trimmedUsername || !trimmedPassword) {
      throw new Error('Username / No. HP / NIS dan kata sandi wajib diisi!');
    }

    const normalizedInput = trimmedUsername.toLowerCase();
    const normalizedPhone = normalizedInput.replace(/\D/g, '');
    const cleanSearchName = normalizedInput
      .replace(/\./g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const alphaNumericInput = normalizedInput.replace(/[^a-z0-9]/g, '');

    // 1. Cek login Admin / Kasir / SuperAdmin di tabel users & profiles
    const tables = ['users', 'profiles'] as const;
    for (const tableName of tables) {
      try {
        const { data, error } = await supabaseClient
          .from(tableName)
          .select('*')
          .limit(200);
        if (error) continue;

        const matchedUser = (Array.isArray(data) ? data : []).find((item) => {
          const itemRole = String(
            item.role || item.user_role || ''
          ).toLowerCase();
          const passwordMatches =
            String(item.password ?? item.user_password ?? '').trim() ===
            trimmedPassword;
          const loginValues = [
            item.username,
            item.phone,
            item.mobile,
            item.no_hp,
            item.email,
            item.nis,
            item.user_name,
            item.name,
            item.full_name,
          ];

          const isMatch = loginValues.some((value) => {
            const normalizedValue = String(value ?? '').trim().toLowerCase();
            if (!normalizedValue) return false;
            const cleanValue = normalizedValue.replace(/[^a-z0-9]/g, '');
            return (
              normalizedValue === normalizedInput ||
              (normalizedPhone &&
                normalizedValue.replace(/\D/g, '') === normalizedPhone) ||
              (cleanValue && cleanValue === alphaNumericInput)
            );
          });

          return (
            passwordMatches &&
            isMatch &&
            ['super_admin', 'admin', 'kasir', 'kasir_warung'].includes(itemRole)
          );
        });

        if (matchedUser) {
          const userRole = String(
            matchedUser.role || matchedUser.user_role || ''
          ).toLowerCase() as UserRole;
          const baseUser: AuthUser = {
            id: matchedUser.id,
            role: userRole,
            name:
              matchedUser.name ||
              matchedUser.full_name ||
              matchedUser.username ||
              'Pengguna',
            username: matchedUser.username,
            school_id:
              Number(
                matchedUser.school_id ??
                  matchedUser.schoolId ??
                  matchedUser.pesantren_id ??
                  matchedUser.schoolID ??
                  0
              ) || null,
          };
          const hydratedUser = await this.hydrateUserSchoolName(baseUser);
          return { user: hydratedUser };
        }
      } catch (err) {
        console.warn(`Gagal mengecek tabel ${tableName}:`, err);
      }
    }

    // 2. Cek login Wali Santri di tabel santri
    try {
      const { data: waliData, error: waliError } = await supabaseClient
        .from('santri')
        .select('*')
        .or(
          `parent_phone.eq.${trimmedUsername},parent_name.ilike.%${cleanSearchName}%,parent_name.ilike.%${trimmedUsername}%,nis.eq.${trimmedUsername}`
        );

      if (!waliError && Array.isArray(waliData)) {
        const validChildren = waliData.filter((child) => {
          const passwordMatches =
            String(child.parent_password ?? '').trim() === trimmedPassword;
          const normalizedParentPhone = String(child.parent_phone ?? '')
            .trim()
            .toLowerCase();
          const normalizedParentName = String(child.parent_name ?? '')
            .trim()
            .toLowerCase();
          const normalizedNis = String(child.nis ?? '').trim().toLowerCase();
          const cleanParentName = normalizedParentName.replace(
            /[^a-z0-9]/g,
            ''
          );

          const isMatch =
            normalizedParentPhone === normalizedInput ||
            normalizedParentName.includes(cleanSearchName) ||
            (alphaNumericInput.length > 2 &&
              cleanParentName.includes(alphaNumericInput)) ||
            normalizedNis === normalizedInput ||
            (normalizedPhone &&
              normalizedParentPhone.replace(/\D/g, '') === normalizedPhone);

          return passwordMatches && isMatch;
        });

        if (validChildren.length > 0) {
          const firstChild = validChildren[0];
          const user: AuthUser = {
            role: 'wali_santri',
            name: firstChild.parent_name || firstChild.name || 'Wali Santri',
            phone: firstChild.parent_phone || trimmedUsername,
            username: trimmedUsername,
            school_id:
              Number(firstChild.school_id ?? firstChild.pesantren_id ?? 0) ||
              null,
          };
          return { user, waliChildren: validChildren };
        }
      }
    } catch (err) {
      console.warn('Gagal mengecek login wali santri:', err);
    }

    throw new Error(
      'Login gagal! Username / No. HP / NIS atau kata sandi tidak sesuai.'
    );
  },
};
