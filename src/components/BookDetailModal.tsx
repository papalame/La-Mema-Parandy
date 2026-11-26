import { useState } from 'react';
import { QrCode, X } from 'lucide-react';
import { FORMAT_RUPIAH } from '../data/pustakaData';
import { BookItem } from '../types';
import { BookCover } from './BookCover';

interface BookDetailModalProps {
  book: BookItem | null;
  onClose: () => void;
  onAddToCart: (book: BookItem) => void;
  onOpenQr: (book: BookItem) => void;
  onSubmitCirculation: (payload: {
    book: BookItem;
    mode: 'tukar' | 'pinjam';
    requesterName: string;
    city: string;
    offeredBookTitle?: string;
    note: string;
  }) => Promise<void>;
  currentUserDisplayName?: string;
  isSignedIn: boolean;
  onRequestSignIn: () => void;
}

export function BookDetailModal({
  book,
  onClose,
  onAddToCart,
  onOpenQr,
  onSubmitCirculation,
  currentUserDisplayName,
  isSignedIn,
  onRequestSignIn,
}: BookDetailModalProps) {
  const [requesterName, setRequesterName] = useState(currentUserDisplayName || '');
  const [city, setCity] = useState(book?.city || 'Yogyakarta');
  const [offeredBookTitle, setOfferedBookTitle] = useState('');
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedMessage, setSubmittedMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  if (!book) return null;

  const isAvailable = book.stockStatus === 'Tersedia' && book.stock > 0;
  const effectiveName = requesterName || currentUserDisplayName || '';

  const handleCirculationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    if (!isSignedIn) {
      onRequestSignIn();
      return;
    }
    if (!effectiveName.trim()) {
      setErrorMessage('Mohon isi nama lengkap pemohon.');
      return;
    }
    if (book.mode === 'tukar' && !offeredBookTitle.trim()) {
      setErrorMessage('Tuliskan judul buku yang Anda tawarkan untuk ditukar.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmitCirculation({
        book,
        mode: book.mode === 'pinjam' ? 'pinjam' : 'tukar',
        requesterName: effectiveName.trim(),
        city: city.trim() || book.city,
        offeredBookTitle: offeredBookTitle.trim() || undefined,
        note: note.trim() || 'Pengajuan melalui katalog Pustaka Aksara.',
      });
      setSubmittedMessage(
        book.mode === 'tukar'
          ? 'Penawaran tukar baca telah dicatat ke basis data dan diteruskan ke pemilik buku.'
          : 'Permintaan pinjam 14 hari telah dicatat dan menunggu konfirmasi simpul komunitas.',
      );
      setOfferedBookTitle('');
      setNote('');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal mengirim pengajuan sirkulasi.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-book-title"
    >
      <div className="bg-[#F8F6F1] border border-[#E2DDD2] rounded-xl max-w-4xl w-full overflow-hidden my-8">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2DDD2] bg-white">
          <p className="text-xs font-medium text-[#5C564E]">
            {book.category} · ISBN <span className="font-mono-tabular">{book.isbn}</span>
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail buku"
            className="p-2 rounded-lg text-[#5C564E] hover:text-[#1C1A17] hover:bg-[#EFECE4] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* Sticky gallery left */}
          <div className="md:col-span-5 bg-[#EFECE4] p-6 flex flex-col justify-between border-b md:border-b-0 md:border-r border-[#E2DDD2]">
            <div className="aspect-[3/4] rounded-lg overflow-hidden border border-[#E2DDD2] bg-white">
              <BookCover
                src={book.coverImage}
                alt={`Sampul ${book.title}`}
                title={book.title}
              />
            </div>

            <div className="mt-5 pt-4 border-t border-[#E2DDD2] text-xs text-[#5C564E] space-y-1.5">
              <div className="flex justify-between">
                <span>Pemilik / Penitip</span>
                <span className="font-medium text-[#1C1A17]">{book.ownerName}</span>
              </div>
              <div className="flex justify-between">
                <span>Simpul Komunitas</span>
                <span className="font-medium text-[#1C1A17]">{book.communityName}</span>
              </div>
              <div className="flex justify-between">
                <span>Status Ketersediaan</span>
                <span className="font-medium text-[#1B4332]">
                  {book.stockStatus} ({book.stock} eks.)
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenQr(book)}
              className="mt-4 w-full py-2.5 px-4 text-xs font-medium border border-[#CFC8B8] bg-white text-[#1C1A17] rounded-lg hover:bg-[#F8F6F1] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <QrCode className="w-4 h-4 text-[#1B4332]" />
              <span>Buat &amp; Cetak QR Tukar Baca</span>
            </button>
          </div>

          {/* Contiguous purchase & circulation module right */}
          <div className="md:col-span-7 p-6 lg:p-8 space-y-6 bg-white">
            <div className="space-y-2">
              <h2
                id="detail-book-title"
                className="font-display text-2xl font-semibold text-[#1C1A17] leading-snug"
              >
                {book.title}
              </h2>
              <p className="text-sm text-[#5C564E]">
                Ditulis oleh <span className="text-[#1C1A17] font-medium">{book.author}</span>
              </p>
            </div>

            <div className="py-4 border-y border-[#EFECE4] flex flex-wrap items-baseline justify-between gap-4">
              <div>
                {book.mode === 'beli' ? (
                  <>
                    <span className="text-xs text-[#5C564E] block">Harga Komunitas</span>
                    <span className="font-mono-tabular text-2xl font-semibold text-[#1C1A17]">
                      {FORMAT_RUPIAH(book.priceIdr)}
                    </span>
                  </>
                ) : book.mode === 'tukar' ? (
                  <>
                    <span className="text-xs text-[#5C564E] block">Skema Sirkulasi</span>
                    <span className="text-xl font-semibold text-[#1B4332]">
                      Tukar Baca Antaranggota
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-xs text-[#5C564E] block">Skema Sirkulasi</span>
                    <span className="text-xl font-semibold text-[#9A6B2F]">
                      Pinjam Komunitas (Maks. 14 Hari)
                    </span>
                  </>
                )}
              </div>

              <div className="text-right">
                <span className="text-xs text-[#5C564E] block">Patokan Harga Wajar Pasar</span>
                <span className="font-mono-tabular text-sm text-[#5C564E]">
                  {FORMAT_RUPIAH(book.fairMarketBenchmarkIdr)}
                </span>
              </div>
            </div>

            {/* Bibliographic Specs Table */}
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-xs">
              <div>
                <dt className="text-[#5C564E]">Penerbit</dt>
                <dd className="font-medium text-[#1C1A17] mt-0.5">{book.publisher}</dd>
              </div>
              <div>
                <dt className="text-[#5C564E]">Tahun &amp; Tebal</dt>
                <dd className="font-mono-tabular font-medium text-[#1C1A17] mt-0.5">
                  {book.year} · {book.pages} hlm
                </dd>
              </div>
              <div>
                <dt className="text-[#5C564E]">Kondisi Fisik</dt>
                <dd className="font-medium text-[#1C1A17] mt-0.5">{book.condition}</dd>
              </div>
              <div>
                <dt className="text-[#5C564E]">Bahasa &amp; Lokasi</dt>
                <dd className="font-medium text-[#1C1A17] mt-0.5">
                  {book.language} · {book.city}
                </dd>
              </div>
            </dl>

            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold text-[#1C1A17]">Ringkasan Pustaka</h3>
              <p className="text-sm text-[#5C564E] leading-relaxed">{book.synopsis}</p>
              {book.exchangePreference && (
                <p className="text-xs text-[#1B4332] pt-1">
                  Preferensi tukar pemilik: {book.exchangePreference}
                </p>
              )}
            </div>

            {book.mode === 'beli' ? (
              <div className="pt-2 space-y-3">
                <button
                  type="button"
                  disabled={!isAvailable}
                  onClick={() => {
                    onAddToCart(book);
                    onClose();
                  }}
                  className="w-full py-3 px-5 text-sm font-medium bg-[#1B4332] text-[#F8F6F1] rounded-lg hover:bg-[#143326] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  {isAvailable
                    ? `Masukkan ke Tas Buku — ${FORMAT_RUPIAH(book.priceIdr)}`
                    : `Stok Sedang ${book.stockStatus}`}
                </button>
              </div>
            ) : submittedMessage ? (
              <div className="p-4 rounded-lg bg-[#F8F6F1] border border-[#1B4332]/30 text-sm text-[#1B4332]">
                {submittedMessage}
              </div>
            ) : (
              <form onSubmit={handleCirculationSubmit} className="pt-2 space-y-3 border-t border-[#EFECE4]">
                <h3 className="text-xs font-semibold text-[#1C1A17]">
                  {book.mode === 'tukar'
                    ? 'Ajukan Penawaran Tukar Baca'
                    : 'Formulir Peminjaman Komunitas'}
                </h3>

                {!isSignedIn && (
                  <div className="p-3 rounded-lg bg-[#F8F6F1] border border-[#E2DDD2] flex items-center justify-between gap-3">
                    <span className="text-xs text-[#5C564E]">
                      Masuk dengan akun Google agar pengajuan tersimpan di basis data komunitas.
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={effectiveName}
                    onChange={(e) => setRequesterName(e.target.value)}
                    placeholder="Nama lengkap pemohon"
                    className="h-10 px-3 text-sm border border-[#E2DDD2] rounded-lg text-[#1C1A17] focus:outline-none focus:border-[#1B4332]"
                  />
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Kota simpul pengambilan"
                    className="h-10 px-3 text-sm border border-[#E2DDD2] rounded-lg text-[#1C1A17] focus:outline-none focus:border-[#1B4332]"
                  />
                </div>

                {book.mode === 'tukar' && (
                  <input
                    type="text"
                    value={offeredBookTitle}
                    onChange={(e) => setOfferedBookTitle(e.target.value)}
                    placeholder="Judul buku milik Anda yang ditawarkan untuk tukar"
                    className="w-full h-10 px-3 text-sm border border-[#E2DDD2] rounded-lg text-[#1C1A17] focus:outline-none focus:border-[#1B4332]"
                  />
                )}

                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Catatan jadwal temu di simpul atau kondisi buku..."
                  className="w-full p-3 text-sm border border-[#E2DDD2] rounded-lg text-[#1C1A17] focus:outline-none focus:border-[#1B4332]"
                />

                {errorMessage && (
                  <p className="text-xs text-red-700">{errorMessage}</p>
                )}

                <button
                  type="submit"
                  disabled={!isAvailable || isSubmitting}
                  className="w-full py-3 px-5 text-sm font-medium bg-[#1B4332] text-[#F8F6F1] rounded-lg hover:bg-[#143326] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {isSubmitting
                    ? 'Menyimpan pengajuan...'
                    : !isAvailable
                      ? `Saat Ini ${book.stockStatus}`
                      : book.mode === 'tukar'
                        ? 'Kirim Penawaran Tukar Baca'
                        : 'Ajukan Pinjam 14 Hari'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
