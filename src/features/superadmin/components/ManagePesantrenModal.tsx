import React, { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { School, UpdatePesantrenPayload } from '@/types';
import { schoolService } from '@/services';

interface ManagePesantrenModalProps {
  school: School | null;
  onClose: () => void;
  onSave: (payload: UpdatePesantrenPayload) => Promise<void>;
  onResetPassword: (school: School) => void;
  onDelete: (school: School) => Promise<void>;
}

export function ManagePesantrenModal({
  school,
  onClose,
  onSave,
  onResetPassword,
  onDelete,
}: ManagePesantrenModalProps) {
  const [name, setName] = useState('');
  const [kodePesantren, setKodePesantren] = useState('');
  const [adminName, setAdminName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState('Aktif');

  useEffect(() => {
    if (!school) return;
    setName(school.name || '');
    setKodePesantren(school.kode_pesantren || '');
    setAdminName(school.admin_name || '');
    setUsername(school.username || '');
    setPassword(school.password || '');
    setStatus(school.status || 'Aktif');

    schoolService
      .getAdminForSchool(school.id)
      .then((adminData) => {
        if (adminData) {
          setAdminName(adminData.name || school.admin_name || '');
          setUsername(adminData.username || school.username || '');
          setPassword(adminData.password || school.password || '');
          setStatus(adminData.status || school.status || 'Aktif');
        }
      })
      .catch(() => {
        // Fallback ke data school lokal
      });
  }, [school]);

  if (!school) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave({
      id: school.id,
      name: name.trim(),
      kodePesantren: (
        kodePesantren.trim() ||
        school.kode_pesantren ||
        ''
      ).toUpperCase(),
      adminName: adminName.trim(),
      username: username.trim(),
      password: password.trim() || 'admin123',
      status: status || 'Aktif',
      previousUsername: school.username,
    });
  };

  return (
    <Modal
      isOpen={Boolean(school)}
      onClose={onClose}
      title={
        <>
          <i className="fa-solid fa-gear text-indigo-600 mr-2" /> Kelola
          Pesantren
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
            Nama Pesantren
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
            Kode Pesantren
          </label>
          <input
            type="text"
            value={kodePesantren}
            onChange={(e) => setKodePesantren(e.target.value)}
            required
            placeholder="Contoh: HIDAYAH"
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm uppercase"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
            Nama Admin Utama
          </label>
          <input
            type="text"
            value={adminName}
            onChange={(e) => setAdminName(e.target.value)}
            required
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
            Username Admin
          </label>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
            Password Admin
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
            Status Akun
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm"
          >
            <option value="Aktif">Aktif</option>
            <option value="Review">Review</option>
            <option value="Suspend">Suspend</option>
          </select>
        </div>
        <button
          type="submit"
          className="w-full bg-[#16325B] hover:bg-[#0D1E36] text-white font-bold py-2.5 rounded-xl"
        >
          Simpan Perubahan
        </button>
        <div className="flex flex-col gap-2 pt-1">
          <button
            type="button"
            onClick={() => onResetPassword(school)}
            className="w-full bg-amber-500 hover:bg-amber-600 text-white font-bold py-2.5 rounded-xl"
          >
            Reset Password Admin Utama
          </button>
          <button
            type="button"
            onClick={() => onDelete(school)}
            className="w-full bg-rose-600 hover:bg-rose-700 text-white font-bold py-2.5 rounded-xl"
          >
            Hapus Pesantren
          </button>
        </div>
      </form>
    </Modal>
  );
}
