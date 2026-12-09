import React, { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { AddSantriPayload } from '@/types';

interface AddSantriModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: AddSantriPayload) => Promise<void>;
}

export function AddSantriModal({
  isOpen,
  onClose,
  onSubmit,
}: AddSantriModalProps) {
  const [name, setName] = useState('');
  const [nis, setNis] = useState('');
  const [kelas, setKelas] = useState('');
  const [rfid, setRfid] = useState('');
  const [waliName, setWaliName] = useState('');
  const [waliUser, setWaliUser] = useState('');
  const [waliPass, setWaliPass] = useState('');
  const [phone, setPhone] = useState('');
  const [saldo, setSaldo] = useState('50000');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedSaldo =
      parseInt(String(saldo).replace(/[^0-9]/g, ''), 10) || 0;
    await onSubmit({
      name: name.trim(),
      nis: nis.trim(),
      kelas: kelas.trim(),
      rfid: rfid.trim(),
      parent_name: waliName.trim(),
      parent_phone: phone.trim(),
      parent_password: waliPass.trim() || '123456',
      saldo: parsedSaldo,
      school_id: 8,
    });
    setName('');
    setNis('');
    setKelas('');
    setRfid('');
    setWaliName('');
    setWaliUser('');
    setWaliPass('');
    setPhone('');
    setSaldo('50000');
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-lg"
      title={
        <>
          <i className="fa-solid fa-user-plus text-blue-600 mr-2" /> Tambah
          Santri Baru
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
              Nama Santri
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama Lengkap"
              required
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
              NIS (Nomor Induk)
            </label>
            <input
              type="text"
              value={nis}
              onChange={(e) => setNis(e.target.value)}
              placeholder="202600X"
              required
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm"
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
              placeholder="Misal: 7-A"
              required
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
              UID Kartu RFID
            </label>
            <input
              type="text"
              value={rfid}
              onChange={(e) => setRfid(e.target.value)}
              placeholder="984728X"
              required
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-mono"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100">
          <h4 className="text-xs font-bold text-slate-800 uppercase mb-2">
            Akun Wali Santri (Orang Tua)
          </h4>
          <div className="space-y-3">
            <div>
              <label className="block text-xs text-slate-500 mb-1">
                Nama Wali Santri
              </label>
              <input
                type="text"
                value={waliName}
                onChange={(e) => setWaliName(e.target.value)}
                placeholder="Bpk/Ibu..."
                required
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-500 mb-1">
                  Username Login Wali
                </label>
                <input
                  type="text"
                  value={waliUser}
                  onChange={(e) => setWaliUser(e.target.value)}
                  placeholder="wali.nama"
                  required
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">
                  Password Login Wali
                </label>
                <input
                  type="password"
                  value={waliPass}
                  onChange={(e) => setWaliPass(e.target.value)}
                  placeholder="******"
                  required
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                No. HP Wali (Akun Login Wali)
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Contoh: 081234567890"
                required
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
            Saldo Awal (Rp)
          </label>
          <input
            type="number"
            value={saldo}
            onChange={(e) => setSaldo(e.target.value)}
            min={0}
            placeholder="Masukkan saldo awal (contoh: 50000)"
            required
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm"
          />
        </div>

        <button
          type="submit"
          className="w-full bg-[#16325B] hover:bg-[#0D1E36] text-white font-bold py-3 rounded-xl shadow-lg shadow-blue-200 transition"
        >
          Simpan & Daftarkan Santri
        </button>
      </form>
    </Modal>
  );
}
