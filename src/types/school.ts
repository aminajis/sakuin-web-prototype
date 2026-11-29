export interface School {
  id: number;
  name: string;
  kode_pesantren?: string;
  admin_name?: string;
  username?: string;
  password?: string;
  status?: 'Aktif' | 'Review' | 'Suspend' | string;
  santri_count?: number;
  balance?: number;
}

export interface SystemLog {
  activity: string;
  branch: string;
  time: string;
}

export interface AddPesantrenPayload {
  name: string;
  kodePesantren: string;
  adminName: string;
  username: string;
  password: string;
  status: string;
}

export interface UpdatePesantrenPayload {
  id: number;
  name: string;
  kodePesantren: string;
  adminName: string;
  username: string;
  password: string;
  status: string;
  previousUsername?: string;
}
