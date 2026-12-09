import React, { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Product, ProductPayload } from '@/types';

interface EditProductModalProps {
  product: Product | null;
  onClose: () => void;
  onSubmit: (
    id: number | string,
    payload: Omit<ProductPayload, 'school_id'>
  ) => Promise<void>;
}

export function EditProductModal({
  product,
  onClose,
  onSubmit,
}: EditProductModalProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Makanan');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('0');
  const [icon, setIcon] = useState('fa-box');

  useEffect(() => {
    if (!product) return;
    setName(product.name);
    setCategory(product.category);
    setPrice(String(product.price));
    setStock(String(product.stock || 0));
    setIcon(product.icon || 'fa-box');
  }, [product]);

  if (!product) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit(product.id, {
      name: name.trim(),
      category,
      price: parseInt(price, 10) || 0,
      stock: parseInt(stock, 10) || 0,
      icon,
    });
  };

  return (
    <Modal
      isOpen={Boolean(product)}
      onClose={onClose}
      title={
        <>
          <i className="fa-solid fa-pen-to-square text-blue-600 mr-2" /> Edit
          Data Produk
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
            Nama Barang / Kitab
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
              Kategori
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="Makanan">Makanan</option>
              <option value="Minuman">Minuman</option>
              <option value="Kitab & Buku">Kitab & Buku</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
              Harga (Rp)
            </label>
            <input
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              required
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
              Stok Sisa
            </label>
            <input
              type="number"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              min={0}
              required
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
            Ikon Tampilan
          </label>
          <select
            value={icon}
            onChange={(e) => setIcon(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="fa-book">Kitab / Buku</option>
            <option value="fa-book-quran">Al-Qur&apos;an</option>
            <option value="fa-utensils">Makanan Utama</option>
            <option value="fa-bread-slice">Roti / Snack</option>
            <option value="fa-glass-water">Minuman Dingin</option>
            <option value="fa-mug-hot">Kopi / Minuman Hangat</option>
            <option value="fa-box">Umum / Barang Lain</option>
          </select>
        </div>

        <button
          type="submit"
          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl shadow-lg shadow-blue-100 transition"
        >
          Simpan Perubahan Produk
        </button>
      </form>
    </Modal>
  );
}
