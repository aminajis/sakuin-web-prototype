import { Modal } from '@/components/ui/Modal';
import { normalizeWaliItems } from '@/services';
import { Transaction } from '@/types';
import { formatRupiah, formatTanggal } from '@/utils/format';

interface TransactionDetailModalProps {
  transaction: Transaction | null;
  onClose: () => void;
}

export function TransactionDetailModal({
  transaction,
  onClose,
}: TransactionDetailModalProps) {
  if (!transaction) return null;

  const isTopUp = transaction.type === 'Top-Up';
  const items = normalizeWaliItems(transaction.items);

  return (
    <Modal
      isOpen={Boolean(transaction)}
      onClose={onClose}
      maxWidthClass="max-w-lg"
      title={
        <div>
          <div className="text-[10px] uppercase tracking-wider font-bold text-blue-600">
            Detail Struk
          </div>
          <div className="font-bold text-slate-900 text-lg">
            {isTopUp ? 'Detail Top-Up Saldo' : 'Detail Pembelian Kantin'}
          </div>
        </div>
      }
    >
      <div className="divide-y divide-slate-100 text-sm">
        <div className="flex items-center justify-between py-2.5">
          <span className="text-xs text-slate-500 uppercase font-semibold">
            Jenis
          </span>
          <span className="font-bold text-slate-900">
            {isTopUp ? 'Top-Up Saldo' : 'Pengeluaran Kantin'}
          </span>
        </div>
        <div className="flex items-center justify-between py-2.5">
          <span className="text-xs text-slate-500 uppercase font-semibold">
            Kasir
          </span>
          <span className="font-semibold text-slate-800">
            {transaction.kasir_name || 'Kantin'}
          </span>
        </div>
        <div className="flex items-center justify-between py-2.5">
          <span className="text-xs text-slate-500 uppercase font-semibold">
            Waktu
          </span>
          <span className="font-medium text-slate-700">
            {formatTanggal(transaction.created_at, true)}
          </span>
        </div>
        <div className="flex items-center justify-between py-3">
          <span className="text-xs text-slate-500 uppercase font-bold">
            Total
          </span>
          <span
            className={`text-xl font-black ${isTopUp ? 'text-emerald-600' : 'text-rose-600'}`}
          >
            {isTopUp ? '+' : '-'} {formatRupiah(transaction.total_amount || 0)}
          </span>
        </div>
      </div>

      <div className="pt-2 border-t border-slate-200/80 space-y-2">
        <div className="text-[11px] uppercase tracking-wider text-slate-500 font-bold">
          Rincian Item
        </div>
        <div className="divide-y divide-slate-100">
          {items.length === 0 ? (
            <div className="text-center text-slate-400 text-xs py-4">
              Rincian item tidak tersedia
            </div>
          ) : (
            items.map((item, idx) => {
              const itemName =
                item.name || item.product_name || item.item_name || 'Item';
              const qty = Number(item.qty ?? item.quantity ?? 1);
              const validQty = Number.isFinite(qty) && qty > 0 ? qty : 1;
              const price = Number(
                item.price ?? item.subtotal ?? item.total ?? 0
              );
              const subtotal = price * validQty;

              return (
                <div
                  key={idx}
                  className="flex items-center justify-between py-2 text-sm"
                >
                  <div className="flex items-center space-x-2 min-w-0 pr-3">
                    <span className="text-xs font-bold text-blue-600">
                      x{validQty}
                    </span>
                    <span className="font-medium text-slate-800 truncate">
                      {itemName}
                    </span>
                  </div>
                  <span className="font-bold text-slate-900 shrink-0">
                    {formatRupiah(subtotal)}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
}
