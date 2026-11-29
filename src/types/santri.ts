export interface Santri {
  id: number | string;
  name?: string;
  nama?: string;
  full_name?: string;
  nis?: string;
  kelas?: string;
  class_name?: string;
  rfid_tag?: string;
  rfid_code?: string;
  rfid?: string;
  parent_name?: string;
  wali?: string;
  parent_phone?: string;
  wali_phone?: string;
  phone?: string;
  parent_password?: string;
  balance?: number;
  saldo?: number;
  status?: string;
  school_id?: number | string | null;
  schoolId?: number | string | null;
  pesantren_id?: number | string | null;
  school_name?: string;
  pesantren?: string;
  cabang?: string;
  pesantren_name?: string;
}

export interface AddSantriPayload {
  name: string;
  nis: string;
  kelas: string;
  rfid: string;
  parent_name: string;
  parent_phone: string;
  parent_password: string;
  saldo: number;
  school_id?: number;
}

export interface UpdateSantriPayload {
  id: number | string;
  nama: string;
  nis: string;
  kelas: string;
  rfid_tag: string;
  parent_name: string;
  parent_phone: string;
  parent_password?: string;
}

export interface KasirUser {
  id: number | string;
  name?: string;
  full_name?: string;
  username?: string;
  user_name?: string;
  role: string;
  school_id?: number;
}

export interface AddKasirPayload {
  name: string;
  username: string;
  password: string;
  school_id: number;
}
