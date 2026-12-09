import React, { useEffect, useMemo, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { MIN_TOPUP_AMOUNT } from '@/constants';
import { Santri } from '@/types';
import { formatRupiah } from '@/utils/format';

interface TopUpModalProps {
  isOpen: boolean;
  santriList: Santri[];
  initialSantri: Santri | null;
  onClose: () => void;
  onSubmit: (santri: Santri, amount: number, method: string) => Promise<void>;
}

export function TopUpModal({
  isOpen,
  santriList,
  initialSantri,
  onClose,
  onSubmit,
}: TopUpModalProps) {
  const [selectedSantri, setSelectedSantri] = useState<Santri | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('Tunai / Cash');

  useEffect(() => {
    if (!isOpen) return;
    if (initialSantri) {
      setSelectedSantri(initialSantri);
      setSearchQuery(
        initialSantri.nama || initialSantri.name || initialSantri.full_name || ''
      );
    } else {
      setSelectedSantri(null);
      setSearchQuery('');
    }
    setAmount('');
    setMethod('Tunai / Cash');
    setShowDropdown(false);
  }, [isOpen, initialSantri]);

  const searchResults = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return [];
    return santriList
      .filter((s) => {
        const nama = (s.nama || s.name || s.full_name || '').toLowerCase();
        const nis = (s.nis || '').toLowerCase();
        const rfid = (s.rfid_tag || s.rfid_code || '').toLowerCase();
        return nama.includes(q) || nis.includes(q) || rfid.includes(q);
      })
      .slice(0, 5);
  }, [santriList, searchQuery]);

  const currentBalance = selectedSantri
    ? Number(selectedSantri.balance ?? selectedSantri.saldo ?? 0)
    : 0;
  const parsedAmount = parseInt(amount, 10) || 0;
  const finalBalance = currentBalance + parsedAmount;
  const isBelowMinimum = amount !== '' && parsedAmount < MIN_TOPUP_AMOUNT;

  const handleSelect = (santri: Santri) => {
    setSelectedSantri(santri);
    setSearchQuery(santri.nama || santri.name || santri.full_name || 'Santri');
    setShowDropdown(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSantri || parsedAmount < MIN_TOPUP_AMOUNT) return;
    await onSubmit(selectedSantri, parsedAmount, method);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <>
          <i className="fa-solid fa-circle-plus text-emerald-600 mr-2" /> Top-Up
          Saldo Santri
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="relative">
          <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
            Cari Nama / NIS / Scan RFID
          </label>
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setShowDropdown(true);
              }}
              placeholder="Ketik NIS, Nama, atau Tap Kartu..."
              autoComplete="off"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600 font-medium"
            />
            <i className="fa-solid fa-qrcode absolute right-3 top-3 text-slate-400" />
          </div>

          {showDropdown && searchQuery.trim() && (
            <div className="max-h-40 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-lg mt-1 text-xs divide-y divide-slate-100 absolute w-full z-10">
              {searchResults.length === 0 ? (
                <div className="p-3 text-slate-400 text-center">
                  Santri tidak ditemukan
                </div>
              ) : (
                searchResults.map((s) => (
                  <div
                    key={s.id}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelect(s);
                    }}
                    className="p-2.5 hover:bg-emerald-50 cursor-pointer flex justify-between items-center transition"
                  >
                    <div>
                      <div className="font-bold text-slate-800">
                        {s.nama || s.name || s.full_name}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        NIS: {s.nis || '-'} | RFID:{' '}
                        {s.rfid_tag || s.rfid_code || '-'}
                      </div>
                    </div>
                    <span className="font-bold text-emerald-600 text-[11px]">
                      {formatRupiah(s.balance ?? s.saldo ?? 0)}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {selectedSantri && (
          <div className="bg-emerald-50/60 border border-emerald-200 p-3 rounded-2xl flex items-center justify-between">
            <div>
              <div className="font-bold text-slate-900 text-sm">
                {selectedSantri.nama ||
                  selectedSantri.name ||
                  selectedSantri.full_name}
              </div>
              <div className="text-xs text-slate-500">
                NIS: {selectedSantri.nis || '-'} | RFID:{' '}
                {selectedSantri.rfid_tag || selectedSantri.rfid_code || '-'}
              </div>
            </div>
            <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-2 py-1 rounded-lg">
              Terpilih
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
              Nominal Top-Up (Rp)
            </label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              min={MIN_TOPUP_AMOUNT}
              placeholder="Minimal Rp 10.000"
              required
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-bold text-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            {isBelowMinimum && (
              <p className="text-[11px] font-semibold text-rose-600 mt-1">
                Minimal top-up {formatRupiah(MIN_TOPUP_AMOUNT)}
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
              Metode Bayar
            </label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none"
            >
              <option value="Tunai / Cash">Tunai / Cash</option>
              <option value="Transfer Bank">Transfer Bank</option>
            </select>
          </div>
        </div>

        <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 space-y-1 text-xs">
          <div className="flex justify-between text-slate-500">
            <span>Saldo Saat Ini:</span>
            <span className="font-semibold text-slate-700">
              {formatRupiah(currentBalance)}
            </span>
          </div>
          <div className="flex justify-between text-slate-500">
            <span>Nominal Top-Up:</span>
            <span className="font-semibold text-emerald-600">
              + {formatRupiah(parsedAmount)}
            </span>
          </div>
          <div className="border-t border-slate-200 pt-1 flex justify-between font-bold text-slate-900">
            <span>Total Saldo Akhir:</span>
            <span className="text-emerald-700">
              {formatRupiah(finalBalance)}
            </span>
          </div>
        </div>

        <button
          type="submit"
          disabled={!selectedSantri || parsedAmount < MIN_TOPUP_AMOUNT}
          className="w-full bg-[#F3A81D] hover:bg-[#e09712] disabled:opacity-50 disabled:cursor-not-allowed text-[#0D1E36] font-bold py-3 rounded-xl shadow-lg shadow-yellow-200 transition"
        >
          Konfirmasi Top-Up Saldo
        </button>
      </form>
    </Modal>
  );
}
