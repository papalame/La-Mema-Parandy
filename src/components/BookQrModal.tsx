import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, ExternalLink, Printer, QrCode, X } from 'lucide-react';
import { BookItem } from '../types';
import { generateBookQrDataUrl, getBookDetailUrl } from '../utils/bookQr';

interface BookQrModalProps {
  book: BookItem | null;
  onClose: () => void;
  onOpenDetail: (book: BookItem) => void;
}

function getModeLabel(mode: BookItem['mode']): string {
  if (mode === 'tukar') return 'Tukar Baca Komunitas';
  if (mode === 'pinjam') return 'Pinjam Komunitas (14 Hari)';
  return 'Jual Beli Komunitas';
}

export function BookQrModal({ book, onClose, onOpenDetail }: BookQrModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrError, setQrError] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const detailUrl = useMemo(() => (book ? getBookDetailUrl(book.id) : ''), [book]);

  useEffect(() => {
    if (!book || !detailUrl) {
      setQrDataUrl('');
      return;
    }

    let cancelled = false;
    setQrError('');
    generateBookQrDataUrl(detailUrl)
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrError('Gagal membuat gambar QR Code untuk buku ini.');
      });

    return () => {
      cancelled = true;
    };
  }, [book, detailUrl]);

  if (!book) return null;

  const handleDownloadPng = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `qr-pustaka-${book.id}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(detailUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setQrError('Tidak dapat menyalin tautan ke papan klip.');
    }
  };

  const handlePrint = () => {
    document.body.classList.add('print-qr-active');
    const cleanup = () => {
      document.body.classList.remove('print-qr-active');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    window.setTimeout(cleanup, 1200);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
    >
      <div className="bg-[#F8F6F1] border border-[#E2DDD2] rounded-xl max-w-lg w-full overflow-hidden my-8">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2DDD2] bg-white">
          <div className="flex items-center gap-2 text-xs font-medium text-[#1C1A17]">
            <QrCode className="w-4 h-4 text-[#1B4332]" />
            <span>Label QR Sirkulasi &amp; Tukar Baca</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal QR Code"
            className="p-2 rounded-lg text-[#5C564E] hover:text-[#1C1A17] hover:bg-[#EFECE4] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Printable Archival Bookplate Sticker */}
          <div
            id="qr-print-sheet"
            className="p-6 rounded-xl border border-[#CFC8B8] bg-white text-[#1C1A17] space-y-5"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E2DDD2] pb-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#9A6B2F]">
                  Pustaka Aksara · {book.communityName}
                </p>
                <h3
                  id="qr-modal-title"
                  className="font-display text-xl font-semibold text-[#1C1A17] leading-snug"
                >
                  {book.title}
                </h3>
                <p className="text-xs text-[#5C564E]">
                  {book.author} · {book.city}
                </p>
              </div>
              <span className="font-mono-tabular text-xs text-[#5C564E] shrink-0">
                {book.id}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-6">
              <div className="w-44 h-44 shrink-0 rounded-lg border border-[#E2DDD2] bg-white p-2 flex items-center justify-center">
                {qrError ? (
                  <p className="text-xs text-red-700 text-center px-2">{qrError}</p>
                ) : qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR Code untuk buku ${book.title}`}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <span className="text-xs text-[#5C564E]">Membuat QR...</span>
                )}
              </div>

              <div className="space-y-2.5 text-xs text-[#5C564E] flex-1">
                <div>
                  <span className="block text-[11px] text-[#5C564E]">Skema Layanan</span>
                  <span className="font-semibold text-[#1B4332]">{getModeLabel(book.mode)}</span>
                </div>
                <div>
                  <span className="block text-[11px] text-[#5C564E]">ISBN Terdaftar</span>
                  <span className="font-mono-tabular font-medium text-[#1C1A17]">{book.isbn}</span>
                </div>
                <div>
                  <span className="block text-[11px] text-[#5C564E]">Pemilik / Penitip</span>
                  <span className="font-medium text-[#1C1A17]">{book.ownerName}</span>
                </div>
                <p className="pt-1 text-[11px] leading-relaxed text-[#5C564E]">
                  Pindai QR ini di lokasi komunitas untuk membuka detail buku dan mengajukan tukar
                  baca secara langsung.
                </p>
              </div>
            </div>
          </div>

          {/* Copyable Direct URL */}
          <div className="flex items-center gap-2 p-2.5 rounded-lg border border-[#E2DDD2] bg-white">
            <input
              type="text"
              readOnly
              value={detailUrl}
              aria-label="Tautan langsung detail buku"
              className="flex-1 text-xs font-mono-tabular text-[#5C564E] bg-transparent px-1.5 focus:outline-none truncate"
            />
            <button
              type="button"
              onClick={handleCopyUrl}
              className="px-3 py-1.5 text-xs font-medium border border-[#CFC8B8] bg-[#F8F6F1] text-[#1C1A17] rounded-md hover:bg-[#EFECE4] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#1B4332]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Tersalin' : 'Salin Tautan'}</span>
            </button>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              disabled={!qrDataUrl}
              onClick={handleDownloadPng}
              className="py-2.5 px-4 text-xs font-medium bg-[#1B4332] text-[#F8F6F1] rounded-lg hover:bg-[#143326] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Unduh PNG</span>
            </button>

            <button
              type="button"
              disabled={!qrDataUrl}
              onClick={handlePrint}
              className="py-2.5 px-4 text-xs font-medium border border-[#CFC8B8] bg-white text-[#1C1A17] rounded-lg hover:bg-[#EFECE4] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Label</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenDetail(book);
              }}
              className="py-2.5 px-4 text-xs font-medium border border-[#CFC8B8] bg-white text-[#1C1A17] rounded-lg hover:bg-[#EFECE4] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Buka Detail</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
