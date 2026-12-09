import React, { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { AddPesantrenPayload } from '@/types';

interface AddPesantrenModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: AddPesantrenPayload) => Promise<void>;
}

export function AddPesantrenModal({
  isOpen,
  onClose,
  onSubmit,
}: AddPesantrenModalProps) {
  const [name, setName] = useState('');
  const [kodePesantren, setKodePesantren] = useState('');
  const [adminName, setAdminName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState('Aktif');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit({
      name: name.trim(),
      kodePesantren: kodePesantren.trim().toUpperCase(),
      adminName: adminName.trim(),
      username: username.trim(),
      password: password.trim() || 'admin123',
      status,
    });
    setName('');
    setKodePesantren('');
    setAdminName('');
    setUsername('');
    setPassword('');
    setStatus('Aktif');
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <>
          <i className="fa-solid fa-school text-blue-600 mr-2" /> Tambah
          Pesantren Baru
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
            placeholder="admin123"
            required
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
            Status
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm"
          >
            <option value="Aktif">Aktif</option>
            <option value="Review">Review</option>
          </select>
        </div>
        <button
          type="submit"
          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl shadow-lg shadow-blue-200 transition"
        >
          Simpan Pesantren Baru
        </button>
      </form>
    </Modal>
  );
}
