export type UserRole =
  | 'super_admin'
  | 'admin'
  | 'admin_pesantren'
  | 'kasir'
  | 'kasir_warung'
  | 'wali_santri';

export interface AuthUser {
  id?: number | string;
  role: UserRole;
  name: string;
  username?: string;
  phone?: string;
  school_id?: number | null;
  school_name?: string;
}

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface AlertMessage {
  id: number;
  message: string;
  type: 'success' | 'error';
}
