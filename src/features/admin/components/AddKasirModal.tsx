import React, { useState } from 'react';
import { Modal } from '@/components/ui/Modal';

interface AddKasirModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    name: string;
    canteen: string;
    username: string;
    password: string;
  }) => Promise<void>;
}

export function AddKasirModal({
  isOpen,
  onClose,
  onSubmit,
}: AddKasirModalProps) {
  const [name, setName] = useState('');
  const [canteen, setCanteen] = useState('Warung Pesantren Utama');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit({
      name: name.trim(),
      canteen: canteen.trim(),
      username: username.trim(),
      password: password.trim() || 'kasir123',
    });
    setName('');
    setCanteen('Warung Pesantren Utama');
    setUsername('');
    setPassword('');
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <>
          <i className="fa-solid fa-store text-indigo-600 mr-2" /> Tambah Kasir
          Warung Baru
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
            placeholder="Misal: Kang Ujang"
            required
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
            Penugasan Kantin / Warung
          </label>
          <input
            type="text"
            value={canteen}
            onChange={(e) => setCanteen(e.target.value)}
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
            placeholder="kasir.ujang"
            required
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
            Password
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="******"
            required
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm"
          />
        </div>
        <button
          type="submit"
          className="w-full bg-[#16325B] hover:bg-[#0D1E36] text-white font-bold py-3 rounded-xl shadow-lg shadow-indigo-200 transition"
        >
          Buat Akun Kasir
        </button>
      </form>
    </Modal>
  );
}
