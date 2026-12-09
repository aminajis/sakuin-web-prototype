import { useEffect } from 'react';
import { CartItem, PaymentMethod } from '@/types';
import { formatRupiah, formatTanggal } from '@/utils/format';

export interface ReceiptData {
  createdAt: string;
  buyerName: string;
  buyerNis?: string;
  paymentMethod: PaymentMethod;
  items: CartItem[];
  totalCost: number;
  remainingBalance?: number;
  cashReceived?: number;
  change?: number;
}

interface ReceiptModalProps {
  receipt: ReceiptData | null;
  onClose: () => void;
}

export function ReceiptModal({ receipt, onClose }: ReceiptModalProps) {
  useEffect(() => {
    if (!receipt) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [receipt, onClose]);

  if (!receipt) return null;

  const isRfid = receipt.paymentMethod === 'rfid';

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-5 max-h-[90vh] overflow-y-auto"
      >
        {/* Header Nota */}
        <div className="text-center border-b border-dashed border-slate-200 pb-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-2.5 text-xl">
            <i className="fa-solid fa-circle-check" />
          </div>
          <div className="text-xs font-extrabold tracking-widest uppercase text-[#0F2647]">
            SAKUIN PAY &bull; Kantin Pesantren
          </div>
          <h3 className="text-lg font-black text-slate-900 mt-0.5">
            Nota Transaksi Digital
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            {formatTanggal(receipt.createdAt, true)}
          </p>
        </div>

        {/* Info Pembeli & Metode */}
        <div className="divide-y divide-slate-100 text-xs">
          <div className="flex justify-between py-2">
            <span className="text-slate-500 font-medium">Pembeli</span>
            <span className="font-bold text-slate-900 text-right">
              {receipt.buyerName}
              {receipt.buyerNis ? ` (NIS: ${receipt.buyerNis})` : ''}
            </span>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-slate-500 font-medium">Metode Bayar</span>
            <span
              className={`font-extrabold ${
                isRfid ? 'text-blue-600' : 'text-emerald-600'
              }`}
            >
              {isRfid ? 'RFID / Tap Kartu' : 'Cash / Tunai'}
            </span>
          </div>
        </div>

        {/* Daftar Item */}
        <div className="border-t border-b border-dashed border-slate-200 py-3 space-y-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Rincian Pembelian
          </div>
          <div className="divide-y divide-slate-100">
            {receipt.items.map((item) => {
              const subtotal = Number(item.price || 0) * Number(item.qty || 1);
              return (
                <div
                  key={item.id}
                  className="py-1.5 flex items-center justify-between text-xs"
                >
                  <div className="pr-3">
                    <div className="font-semibold text-slate-800">
                      {item.name}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {item.qty} x {formatRupiah(item.price)}
                    </div>
                  </div>
                  <div className="font-bold text-slate-900 shrink-0">
                    {formatRupiah(subtotal)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Ringkasan Bayar */}
        <div className="space-y-2 text-sm">
          <div className="flex justify-between items-center font-extrabold text-slate-900 text-base">
            <span>Total Bayar</span>
            <span className="text-blue-600">
              {formatRupiah(receipt.totalCost)}
            </span>
          </div>

          {isRfid ? (
            <div className="flex justify-between items-center text-xs pt-1 text-slate-600">
              <span>Sisa Saldo Santri</span>
              <span className="font-bold text-emerald-700">
                {formatRupiah(receipt.remainingBalance ?? 0)}
              </span>
            </div>
          ) : (
            <>
              <div className="flex justify-between items-center text-xs pt-1 text-slate-600">
                <span>Uang Tunai Diterima</span>
                <span className="font-bold text-slate-800">
                  {formatRupiah(receipt.cashReceived ?? 0)}
                </span>
              </div>
              <div className="flex justify-between items-center text-xs text-slate-600">
                <span>Kembalian</span>
                <span className="font-bold text-emerald-700">
                  {formatRupiah(receipt.change ?? 0)}
                </span>
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full bg-[#0F2647] hover:bg-[#16325B] text-white font-bold py-3 rounded-xl shadow-md transition"
        >
          Selesai &amp; Tutup Nota
        </button>
      </div>
    </div>
  );
}
