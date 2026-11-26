import { useState } from 'react';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import { FORMAT_RUPIAH } from '../data/pustakaData';
import { CartItem, CirculationRequest, OrderReceipt } from '../types';
import { BookCover } from './BookCover';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cartItems: CartItem[];
  onUpdateQty: (bookId: string, delta: number) => void;
  onRemoveItem: (bookId: string) => void;
  onCheckout: (payload: {
    buyerName: string;
    phone: string;
    deliveryMethod: 'simpul' | 'kurir' | 'ekspedisi';
    paymentMethod: 'qris' | 'transfer' | 'cod';
    totalIdr: number;
  }) => Promise<OrderReceipt>;
  circulationRequests: CirculationRequest[];
  isSignedIn: boolean;
  defaultBuyerName?: string;
  onRequestSignIn: () => void;
}

const DELIVERY_FEES: Record<'simpul' | 'kurir' | 'ekspedisi', number> = {
  simpul: 0,
  kurir: 12000,
  ekspedisi: 22000,
};

export function CartDrawer({
  isOpen,
  onClose,
  cartItems,
  onUpdateQty,
  onRemoveItem,
  onCheckout,
  circulationRequests,
  isSignedIn,
  defaultBuyerName,
  onRequestSignIn,
}: CartDrawerProps) {
  const [buyerName, setBuyerName] = useState(defaultBuyerName || '');
  const [phone, setPhone] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState<'simpul' | 'kurir' | 'ekspedisi'>('simpul');
  const [paymentMethod, setPaymentMethod] = useState<'qris' | 'transfer' | 'cod'>('qris');
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const subtotal = cartItems.reduce(
    (sum, item) => sum + item.book.priceIdr * item.quantity,
    0,
  );
  const shippingFee = cartItems.length > 0 ? DELIVERY_FEES[deliveryMethod] : 0;
  const totalIdr = subtotal + shippingFee;

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!isSignedIn) {
      onRequestSignIn();
      return;
    }
    const nameValue = (buyerName || defaultBuyerName || '').trim();
    if (nameValue.length < 2 || phone.trim().length < 8) {
      setErrorMsg('Mohon lengkapi nama penerima dan nomor WhatsApp aktif.');
      return;
    }
    setIsSubmitting(true);
    try {
      const order = await onCheckout({
        buyerName: nameValue,
        phone: phone.trim(),
        deliveryMethod,
        paymentMethod,
        totalIdr,
      });
      setReceipt(order);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memproses pesanan komunitas.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Tas Buku dan Pengajuan Sirkulasi"
    >
      <div className="bg-[#F8F6F1] w-full max-w-lg h-full flex flex-col border-l border-[#E2DDD2]">
        <div className="px-6 py-4 bg-white border-b border-[#E2DDD2] flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1C1A17]">
              Tas Buku &amp; Sirkulasi
            </h2>
            <p className="text-xs text-[#5C564E]">
              Pembelian langsung dan daftar pengajuan tukar/pinjam Anda
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setReceipt(null);
              onClose();
            }}
            aria-label="Tutup tas buku"
            className="p-2 rounded-lg text-[#5C564E] hover:text-[#1C1A17] hover:bg-[#EFECE4] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          {receipt ? (
            <div className="bg-white border border-[#1B4332]/40 rounded-xl p-6 space-y-4">
              <p className="text-xs font-medium text-[#1B4332]">
                Pesanan Tercatat di Basis Data Komunitas
              </p>
              <h3 className="font-display text-2xl font-semibold text-[#1C1A17]">
                Pesanan #{receipt.orderNumber} Dikonfirmasi
              </h3>
              <p className="text-sm text-[#5C564E]">
                Terima kasih, {receipt.buyerName}. Koordinator simpul komunitas telah menerima
                rincian pesanan Anda dan akan menghubungi nomor{' '}
                <span className="font-mono-tabular text-[#1C1A17]">{receipt.phone}</span>.
              </p>
              <dl className="pt-4 border-t border-[#EFECE4] space-y-2 text-xs">
                <div className="flex justify-between">
                  <dt className="text-[#5C564E]">Jumlah Buku</dt>
                  <dd className="font-mono-tabular text-[#1C1A17]">{receipt.itemCount} eks.</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#5C564E]">Pengiriman</dt>
                  <dd className="text-[#1C1A17] uppercase">{receipt.deliveryMethod}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#5C564E]">Pembayaran</dt>
                  <dd className="text-[#1C1A17] uppercase">{receipt.paymentMethod}</dd>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#EFECE4] text-sm font-semibold">
                  <dt className="text-[#1C1A17]">Total Transaksi</dt>
                  <dd className="font-mono-tabular text-[#1B4332]">
                    {FORMAT_RUPIAH(receipt.totalIdr)}
                  </dd>
                </div>
              </dl>
              <button
                type="button"
                onClick={() => {
                  setReceipt(null);
                  onClose();
                }}
                className="w-full py-2.5 px-4 text-sm font-medium bg-[#1B4332] text-[#F8F6F1] rounded-lg cursor-pointer"
              >
                Kembali ke Katalog
              </button>
            </div>
          ) : (
            <>
              {/* Buy Cart Items */}
              <div className="space-y-4">
                <h3 className="text-xs font-semibold tracking-wide text-[#5C564E]">
                  Daftar Pembelian ({cartItems.reduce((a, b) => a + b.quantity, 0)} buku)
                </h3>

                {cartItems.length === 0 ? (
                  <div className="p-6 bg-white border border-[#E2DDD2] rounded-xl text-center text-sm text-[#5C564E]">
                    Tas pembelian masih kosong. Pilih buku bertanda harga di katalog untuk membeli.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {cartItems.map(({ book, quantity }) => (
                      <div
                        key={book.id}
                        className="p-4 bg-white border border-[#E2DDD2] rounded-xl flex gap-4 items-center"
                      >
                        <div className="w-14 aspect-[3/4] rounded-md overflow-hidden bg-[#EFECE4] shrink-0">
                          <BookCover
                            src={book.coverImage}
                            alt={book.title}
                            title={book.title}
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-[#1C1A17] truncate">
                            {book.title}
                          </p>
                          <p className="text-xs text-[#5C564E] truncate">
                            {book.city} · {book.condition}
                          </p>
                          <p className="font-mono-tabular text-sm font-medium text-[#1B4332] mt-1">
                            {FORMAT_RUPIAH(book.priceIdr * quantity)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(book.id, -1)}
                            aria-label="Kurangi jumlah"
                            className="w-8 h-8 flex items-center justify-center rounded-md border border-[#E2DDD2] text-[#1C1A17] hover:bg-[#EFECE4] cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="font-mono-tabular text-xs w-6 text-center">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            disabled={quantity >= book.stock}
                            onClick={() => onUpdateQty(book.id, 1)}
                            aria-label="Tambah jumlah"
                            className="w-8 h-8 flex items-center justify-center rounded-md border border-[#E2DDD2] text-[#1C1A17] hover:bg-[#EFECE4] disabled:opacity-40 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(book.id)}
                            aria-label="Hapus buku"
                            className="w-8 h-8 flex items-center justify-center rounded-md text-[#5C564E] hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Checkout Form */}
              {cartItems.length > 0 && (
                <form
                  onSubmit={handleCheckoutSubmit}
                  className="p-5 bg-white border border-[#E2DDD2] rounded-xl space-y-4"
                >
                  <h3 className="text-sm font-semibold text-[#1C1A17]">
                    Pengiriman &amp; Verifikasi Pembeli
                  </h3>

                  {!isSignedIn && (
                    <div className="p-3 rounded-lg bg-[#F8F6F1] border border-[#E2DDD2] flex items-center justify-between gap-3">
                      <span className="text-xs text-[#5C564E]">
                        Masuk akun Google agar pesanan tersimpan ke riwayat transaksi Anda.
                      </span>
                      <button
                        type="button"
                        onClick={onRequestSignIn}
                        className="px-3 py-1.5 text-xs font-medium bg-[#1B4332] text-[#F8F6F1] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Masuk Google
                      </button>
                    </div>
                  )}

                  <div className="space-y-3">
                    <input
                      type="text"
                      value={buyerName || defaultBuyerName || ''}
                      onChange={(e) => setBuyerName(e.target.value)}
                      placeholder="Nama lengkap penerima"
                      className="w-full h-10 px-3 text-sm border border-[#E2DDD2] rounded-lg focus:outline-none focus:border-[#1B4332]"
                    />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Nomor WhatsApp aktif (mis. 08123456789)"
                      className="w-full h-10 px-3 text-sm border border-[#E2DDD2] rounded-lg focus:outline-none focus:border-[#1B4332]"
                    />

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-[#5C564E] mb-1">
                          Metode Pengambilan
                        </label>
                        <select
                          value={deliveryMethod}
                          onChange={(e) =>
                            setDeliveryMethod(
                              e.target.value as 'simpul' | 'kurir' | 'ekspedisi',
                            )
                          }
                          className="w-full h-10 px-3 text-xs border border-[#E2DDD2] rounded-lg bg-white focus:outline-none focus:border-[#1B4332]"
                        >
                          <option value="simpul">Ambil di Simpul (Gratis)</option>
                          <option value="kurir">Kurir Kota (Rp 12.000)</option>
                          <option value="ekspedisi">Ekspedisi (Rp 22.000)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-[#5C564E] mb-1">
                          Metode Pembayaran
                        </label>
                        <select
                          value={paymentMethod}
                          onChange={(e) =>
                            setPaymentMethod(
                              e.target.value as 'qris' | 'transfer' | 'cod',
                            )
                          }
                          className="w-full h-10 px-3 text-xs border border-[#E2DDD2] rounded-lg bg-white focus:outline-none focus:border-[#1B4332]"
                        >
                          <option value="qris">QRIS Komunitas</option>
                          <option value="transfer">Transfer Bank</option>
                          <option value="cod">Bayar di Simpul (COD)</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#EFECE4] space-y-1.5 text-xs">
                    <div className="flex justify-between text-[#5C564E]">
                      <span>Subtotal Buku</span>
                      <span className="font-mono-tabular">{FORMAT_RUPIAH(subtotal)}</span>
                    </div>
                    <div className="flex justify-between text-[#5C564E]">
                      <span>Biaya Antar</span>
                      <span className="font-mono-tabular">{FORMAT_RUPIAH(shippingFee)}</span>
                    </div>
                    <div className="flex justify-between text-sm font-semibold text-[#1C1A17] pt-1">
                      <span>Total Bayar</span>
                      <span className="font-mono-tabular text-[#1B4332]">
                        {FORMAT_RUPIAH(totalIdr)}
                      </span>
                    </div>
                  </div>

                  {errorMsg && <p className="text-xs text-red-700">{errorMsg}</p>}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3 px-4 text-sm font-medium bg-[#1B4332] text-[#F8F6F1] rounded-lg hover:bg-[#143326] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {isSubmitting
                      ? 'Memproses pesanan...'
                      : `Buat Pesanan — ${FORMAT_RUPIAH(totalIdr)}`}
                  </button>
                </form>
              )}

              {/* Active Circulation Requests */}
              <div className="space-y-3">
                <h3 className="text-xs font-semibold tracking-wide text-[#5C564E]">
                  Pengajuan Tukar &amp; Pinjam Terbaru ({circulationRequests.length})
                </h3>
                {circulationRequests.length === 0 ? (
                  <p className="text-xs text-[#5C564E]">
                    Belum ada pengajuan tukar atau peminjaman di sesi ini.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {circulationRequests.map((req) => (
                      <div
                        key={req.id}
                        className="p-4 bg-white border border-[#E2DDD2] rounded-xl text-xs space-y-1"
                      >
                        <div className="flex justify-between items-center">
                          <span className="font-semibold text-[#1C1A17]">
                            {req.bookTitle}
                          </span>
                          <span className="text-[#1B4332] font-medium">
                            {req.status}
                          </span>
                        </div>
                        <p className="text-[#5C564E]">
                          {req.mode === 'tukar' ? 'Tukar Baca' : 'Pinjam 14 Hari'} ·{' '}
                          {req.city} · Pemohon: {req.requesterName}
                        </p>
                        {req.offeredBookTitle && (
                          <p className="text-[#5C564E]">
                            Tawaran buku: {req.offeredBookTitle}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
