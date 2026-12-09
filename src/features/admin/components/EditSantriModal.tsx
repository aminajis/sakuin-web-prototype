import React, { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Santri, UpdateSantriPayload } from '@/types';

interface EditSantriModalProps {
  santri: Santri | null;
  onClose: () => void;
  onSubmit: (payload: UpdateSantriPayload) => Promise<void>;
}

export function EditSantriModal({
  santri,
  onClose,
  onSubmit,
}: EditSantriModalProps) {
  const [name, setName] = useState('');
  const [nis, setNis] = useState('');
  const [kelas, setKelas] = useState('');
  const [rfid, setRfid] = useState('');
  const [wali, setWali] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    if (!santri) return;
    setName(santri.full_name || santri.name || '');
    setNis(santri.nis || '');
    setKelas(santri.kelas || santri.class_name || '');
    setRfid(santri.rfid_code || santri.rfid_tag || '');
    setWali(santri.parent_name || santri.wali || '');
    setPhone(santri.wali_phone || santri.parent_phone || santri.phone || '');
    setPassword(santri.parent_password || '');
  }, [santri]);

  if (!santri) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit({
      id: santri.id,
      nama: name,
      nis,
      kelas,
      rfid_tag: rfid,
      parent_name: wali,
      parent_phone: phone,
      parent_password: password.trim() || undefined,
    });
  };

  return (
    <Modal
      isOpen={Boolean(santri)}
      onClose={onClose}
      maxWidthClass="max-w-lg"
      title={
        <>
          <i className="fa-solid fa-user-pen text-blue-600 mr-2" /> Edit Data
          Santri
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
              Nama Lengkap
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
              NIS
            </label>
            <input
              type="text"
              value={nis}
              onChange={(e) => setNis(e.target.value)}
              required
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
              Kelas
            </label>
            <input
              type="text"
              value={kelas}
              onChange={(e) => setKelas(e.target.value)}
              required
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
              ID RFID Kartu
            </label>
            <input
              type="text"
              value={rfid}
              onChange={(e) => setRfid(e.target.value)}
              required
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-mono"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
            Wali Santri (Orang Tua)
          </label>
          <input
            type="text"
            value={wali}
            onChange={(e) => setWali(e.target.value)}
            required
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
            No. HP Wali (Akun Login Wali)
          </label>
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
            Password Login Wali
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
          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl shadow-lg shadow-blue-200 transition"
        >
          Simpan Perubahan Data
        </button>
      </form>
    </Modal>
  );
}
