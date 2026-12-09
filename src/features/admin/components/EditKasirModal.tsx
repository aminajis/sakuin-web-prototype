import React, { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { KasirUser } from '@/types';

interface EditKasirModalProps {
  kasir: KasirUser | null;
  onClose: () => void;
  onSubmit: (
    id: number | string,
    payload: { name: string; username: string; password?: string }
  ) => Promise<void>;
}

export function EditKasirModal({
  kasir,
  onClose,
  onSubmit,
}: EditKasirModalProps) {
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    if (!kasir) return;
    setName(kasir.name || kasir.full_name || '');
    setUsername(kasir.username || kasir.user_name || '');
    setPassword('');
  }, [kasir]);

  if (!kasir) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit(kasir.id, {
      name: name.trim(),
      username: username.trim(),
      password: password.trim() || undefined,
    });
  };

  return (
    <Modal
      isOpen={Boolean(kasir)}
      onClose={onClose}
      title={
        <>
          <i className="fa-solid fa-user-pen text-blue-600 mr-2" /> Edit Akun
          Kasir
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
            Nama Petugas Kasir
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
            Username Login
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
            Password Baru (Opsional)
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Kosongkan jika tidak ingin mengubah"
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm"
          />
        </div>
        <button
          type="submit"
          className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-3 rounded-xl transition"
        >
          Simpan Perubahan Kasir
        </button>
      </form>
    </Modal>
  );
}
