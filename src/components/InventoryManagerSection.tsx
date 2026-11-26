import { useEffect, useRef, useState } from 'react';
import { Camera, Loader2, Minus, Plus, QrCode, ScanBarcode, SearchCheck } from 'lucide-react';
import { User } from 'firebase/auth';
import { AudioTranscribeControl } from './AudioTranscribeControl';
import { ALL_CATEGORIES, CATEGORY_COVER_MAP, COMMUNITY_NODES, FORMAT_RUPIAH } from '../data/pustakaData';
import {
  BookCategory,
  BookCondition,
  BookItem,
  IsbnLookupResult,
  StockStatus,
  TransactionMode,
} from '../types';
import { extractBookIdFromQrPayload } from '../utils/bookQr';

interface InventoryManagerSectionProps {
  currentUser: User | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  memberBooks: BookItem[];
  allInventoryBooks: BookItem[];
  onCreateBook: (
    book: Omit<BookItem, 'id' | 'ownerUid' | 'isFromFirestore'>,
  ) => Promise<BookItem | void>;
  onUpdateBookStock: (
    book: BookItem,
    newStock: number,
    newStatus: StockStatus,
    reason: string,
  ) => Promise<void>;
  onOpenQr: (book: BookItem) => void;
  onScanBookQr: (bookId: string) => void;
  prefillBook?: { data: IsbnLookupResult; nonce: number } | null;
}

const SAMPLE_AMAZON_URL =
  'https://www.amazon.com/dp/0593731778?lv=shuf&psc=1&linkId=da01af92b96b89dead4a5c66b0622753';
const SAMPLE_ISBN_ID = '9789799731234';

export function InventoryManagerSection({
  currentUser,
  onSignIn,
  onSignOut,
  memberBooks,
  allInventoryBooks,
  onCreateBook,
  onUpdateBookStock,
  onOpenQr,
  onScanBookQr,
  prefillBook,
}: InventoryManagerSectionProps) {
  const [scanInput, setScanInput] = useState('');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupFeedback, setLookupFeedback] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);

  // Camera barcode scanner state
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanRafRef = useRef<number | null>(null);

  // Form fields
  const [isbn, setIsbn] = useState('');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [publisher, setPublisher] = useState('');
  const [year, setYear] = useState<number>(2024);
  const [pages, setPages] = useState<number>(280);
  const [language, setLanguage] = useState('Indonesia');
  const [category, setCategory] = useState<BookCategory>('Sastra & Fiksi');
  const [condition, setCondition] = useState<BookCondition>('Bekas Terawat (95%)');
  const [mode, setMode] = useState<TransactionMode>('beli');
  const [stock, setStock] = useState<number>(1);
  const [stockStatus, setStockStatus] = useState<StockStatus>('Tersedia');
  const [priceIdr, setPriceIdr] = useState<number>(85000);
  const [fairMarketBenchmarkIdr, setFairMarketBenchmarkIdr] = useState<number>(95000);
  const [city, setCity] = useState(COMMUNITY_NODES[0].city);
  const [synopsis, setSynopsis] = useState('');
  const [exchangePreference, setExchangePreference] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');
  const [lastCreatedBook, setLastCreatedBook] = useState<BookItem | null>(null);
  const [inventoryScope, setInventoryScope] = useState<'milik' | 'semua'>(
    memberBooks.length > 0 ? 'milik' : 'semua',
  );

  const stopCamera = () => {
    if (scanRafRef.current !== null) {
      cancelAnimationFrame(scanRafRef.current);
      scanRafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const applyLookupResult = (result: IsbnLookupResult) => {
    setIsbn(result.isbn);
    setTitle(result.title);
    setAuthor(result.author);
    setPublisher(result.publisher);
    setYear(result.year);
    setPages(result.pages);
    setLanguage(result.language);
    setCategory(result.category);
    setSynopsis(result.synopsis);
    setFairMarketBenchmarkIdr(result.fairMarketBenchmarkIdr);
    setPriceIdr(Math.round((result.fairMarketBenchmarkIdr * 0.85) / 1000) * 1000);
    setSourceUrl(result.sourceUrl || '');
    setLookupFeedback({
      type: 'success',
      text: `Data buku otomatis terisi dari ${result.sourceProvider} (ISBN ${result.isbn}) dan diklasifikasikan ke genre ${result.category}.`,
    });
  };

  useEffect(() => {
    if (prefillBook) {
      setScanInput(prefillBook.data.isbn);
      applyLookupResult(prefillBook.data);
    }
  }, [prefillBook]);

  const runIsbnLookup = async (queryValue: string) => {
    const trimmed = queryValue.trim();
    if (!trimmed) {
      setLookupFeedback({
        type: 'error',
        text: 'Masukkan nomor ISBN-10, ISBN-13, atau tautan produk buku terlebih dahulu.',
      });
      return;
    }

    const qrBookId = extractBookIdFromQrPayload(trimmed);
    if (qrBookId) {
      stopCamera();
      onScanBookQr(qrBookId);
      setLookupFeedback({
        type: 'success',
        text: `QR Buku (${qrBookId}) terdeteksi dan langsung membuka detail buku.`,
      });
      return;
    }

    setIsLookingUp(true);
    setLookupFeedback(null);
    try {
      const res = await fetch('/api/isbn-lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: trimmed }),
      });
      const data = await res.json();

      if (res.ok && data.result) {
        applyLookupResult(data.result as IsbnLookupResult);
      } else {
        if (data.parsedIsbn?.isbn) {
          setIsbn(data.parsedIsbn.isbn);
          setSourceUrl(data.parsedIsbn.sourceUrl || '');
        }
        setLookupFeedback({
          type: 'info',
          text:
            data.error ||
            'ISBN terdeteksi, silakan lengkapi judul dan detail buku secara manual.',
        });
      }
    } catch {
      setLookupFeedback({
        type: 'error',
        text: 'Gagal menghubungi layanan pindai ISBN. Periksa koneksi server.',
      });
    } finally {
      setIsLookingUp(false);
    }
  };

  const startCameraScanner = async () => {
    setCameraError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Peramban ini tidak mendukung akses kamera. Gunakan kolom input ISBN atau tautan di samping.',
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setIsCameraOpen(true);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);

      const BarcodeDetectorCtor = (window as unknown as {
        BarcodeDetector?: new (opts: { formats: string[] }) => {
          detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
        };
      }).BarcodeDetector;

      if (!BarcodeDetectorCtor) {
        setCameraError(
          'Kamera aktif, namun deteksi barcode otomatis tidak tersedia di peramban ini. Ketik angka di bawah barcode ISBN ke kolom pindai.',
        );
        return;
      }

      const detector = new BarcodeDetectorCtor({
        formats: ['qr_code', 'ean_13', 'ean_8', 'upc_a'],
      });

      const tick = async () => {
        if (!videoRef.current || !streamRef.current) return;
        try {
          if (videoRef.current.readyState >= 2) {
            const barcodes = await detector.detect(videoRef.current);
            if (barcodes.length > 0 && barcodes[0].rawValue) {
              const code = barcodes[0].rawValue;
              const qrBookId = extractBookIdFromQrPayload(code);
              stopCamera();
              if (qrBookId) {
                onScanBookQr(qrBookId);
                setLookupFeedback({
                  type: 'success',
                  text: `QR Buku (${qrBookId}) dipindai. Membuka detail buku untuk tukar baca.`,
                });
                return;
              }
              setScanInput(code);
              runIsbnLookup(code);
              return;
            }
          }
        } catch {
          // Ignore single frame detection error
        }
        scanRafRef.current = requestAnimationFrame(tick);
      };

      scanRafRef.current = requestAnimationFrame(tick);
    } catch {
      setCameraError(
        'Izin kamera ditolak atau perangkat kamera tidak ditemukan. Gunakan kolom input ISBN atau tautan URL.',
      );
    }
  };

  const handleSaveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError('');
    setSaveMessage('');

    if (!currentUser) {
      setSaveError('Silakan masuk dengan akun Google terlebih dahulu untuk menyimpan ke inventaris Firestore.');
      return;
    }

    const cleanIsbn = isbn.replace(/[^0-9Xx\-]/g, '').trim();
    if (cleanIsbn.length < 10) {
      setSaveError('Nomor ISBN minimal 10 karakter (hanya angka, tanda hubung, atau X).');
      return;
    }
    if (!title.trim() || !author.trim() || !publisher.trim()) {
      setSaveError('Judul buku, penulis, dan penerbit wajib diisi.');
      return;
    }

    const matchedNode =
      COMMUNITY_NODES.find((n) => n.city === city) || COMMUNITY_NODES[0];

    setIsSaving(true);
    try {
      const createdBook = await onCreateBook({
        isbn: cleanIsbn,
        title: title.trim(),
        author: author.trim(),
        publisher: publisher.trim(),
        year: Number(year) || 2024,
        pages: Number(pages) || 200,
        language: language.trim() || 'Indonesia',
        category,
        condition,
        mode,
        stockStatus: Number(stock) === 0 ? 'Habis' : stockStatus,
        stock: Math.max(0, Number(stock) || 0),
        priceIdr: mode === 'beli' ? Math.max(0, Number(priceIdr) || 0) : 0,
        fairMarketBenchmarkIdr: Math.max(0, Number(fairMarketBenchmarkIdr) || 85000),
        city: matchedNode.city,
        communityName: matchedNode.name,
        ownerName: currentUser.displayName || currentUser.email?.split('@')[0] || 'Anggota Komunitas',
        coverImage: CATEGORY_COVER_MAP[category],
        synopsis:
          synopsis.trim() ||
          `Buku "${title.trim()}" karya ${author.trim()} terdaftar dalam inventaris komunitas ${matchedNode.name}.`,
        exchangePreference: mode === 'tukar' ? exchangePreference.trim() : undefined,
        sourceUrl: sourceUrl.trim() || undefined,
      });

      if (createdBook) {
        setLastCreatedBook(createdBook);
      }
      setSaveMessage(
        `"${title.trim()}" berhasil disimpan ke inventaris Firestore dan riwayat stok.`,
      );
      setScanInput('');
      setIsbn('');
      setTitle('');
      setAuthor('');
      setPublisher('');
      setSynopsis('');
      setExchangePreference('');
      setSourceUrl('');
      setStock(1);
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'Gagal menyimpan buku ke basis data.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section id="inventaris" className="border-t border-[#E2DDD2] bg-white">
      <div className="max-w-[1200px] mx-auto px-6 py-16 space-y-12">
        {/* Header & Member Auth Bar */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium tracking-wide text-[#9A6B2F]">
              Manajemen Inventaris &amp; Pindai ISBN
            </p>
            <h2 className="font-display text-3xl font-semibold text-[#1C1A17]">
              Otomatisasi pencatatan buku anggota via pindai ISBN &amp; tautan
            </h2>
            <p className="text-sm text-[#5C564E] leading-relaxed">
              Pindai barcode ISBN-13, ketik nomor ISBN, atau tempel tautan produk buku (termasuk
              tautan Amazon <span className="font-mono-tabular">/dp/...</span>) untuk mengisi
              detail bibliografi, kategori genre, serta patokan harga wajar secara otomatis.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-[#E2DDD2] bg-[#F8F6F1] flex items-center justify-between gap-4 shrink-0">
            {currentUser ? (
              <>
                <div className="text-xs">
                  <p className="font-semibold text-[#1C1A17]">
                    {currentUser.displayName || 'Anggota Terverifikasi'}
                  </p>
                  <p className="text-[#5C564E]">{currentUser.email}</p>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="px-3.5 py-2 text-xs font-medium border border-[#CFC8B8] text-[#1C1A17] rounded-lg hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  Keluar
                </button>
              </>
            ) : (
              <>
                <div className="text-xs">
                  <p className="font-semibold text-[#1C1A17]">Mode Pratinjau Tamu</p>
                  <p className="text-[#5C564E]">Masuk untuk simpan stok ke Firestore</p>
                </div>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="px-4 py-2 text-xs font-medium bg-[#1B4332] text-[#F8F6F1] rounded-lg hover:bg-[#143326] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Masuk dengan Google
                </button>
              </>
            )}
          </div>
        </div>

        {/* Two-column Scanner + Inventory Entry Form */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: ISBN Scanner & Link Parser */}
          <div className="lg:col-span-5 space-y-5 p-6 rounded-xl border border-[#E2DDD2] bg-[#F8F6F1]">
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-[#1C1A17]">
                1. Pindai ISBN atau Tempel Tautan Buku
              </h3>
              <p className="text-xs text-[#5C564E]">
                Mendukung ISBN-10, ISBN-13, kamera barcode EAN-13, dan URL Amazon.
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={scanInput}
                  onChange={(e) => setScanInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      runIsbnLookup(scanInput);
                    }
                  }}
                  placeholder="Contoh: 9789799731234 atau https://amazon.com/dp/..."
                  aria-label="Input ISBN atau URL buku"
                  className="flex-1 h-11 px-3.5 text-sm bg-white border border-[#E2DDD2] rounded-lg text-[#1C1A17] focus:outline-none focus:border-[#1B4332]"
                />
                <button
                  type="button"
                  disabled={isLookingUp}
                  onClick={() => runIsbnLookup(scanInput)}
                  className="px-4 h-11 text-xs font-medium bg-[#1B4332] text-[#F8F6F1] rounded-lg hover:bg-[#143326] disabled:opacity-60 transition-colors flex items-center gap-2 shrink-0 cursor-pointer"
                >
                  {isLookingUp ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <SearchCheck className="w-4 h-4" />
                  )}
                  <span>{isLookingUp ? 'Memeriksa...' : 'Deteksi'}</span>
                </button>
              </div>

              {/* Quick Test Buttons */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[#5C564E]">Uji cepat:</span>
                <button
                  type="button"
                  onClick={() => {
                    setScanInput(SAMPLE_AMAZON_URL);
                    runIsbnLookup(SAMPLE_AMAZON_URL);
                  }}
                  className="px-2.5 py-1.5 rounded-md border border-[#CFC8B8] bg-white text-[#1C1A17] hover:bg-[#EFECE4] transition-colors cursor-pointer"
                >
                  Tautan Amazon (0593731778)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScanInput(SAMPLE_ISBN_ID);
                    runIsbnLookup(SAMPLE_ISBN_ID);
                  }}
                  className="px-2.5 py-1.5 rounded-md border border-[#CFC8B8] bg-white text-[#1C1A17] hover:bg-[#EFECE4] transition-colors cursor-pointer"
                >
                  ISBN Bumi Manusia
                </button>
              </div>
            </div>

            {/* Camera Barcode Scanner */}
            <div className="pt-4 border-t border-[#E2DDD2] space-y-3">
              {!isCameraOpen ? (
                <button
                  type="button"
                  onClick={startCameraScanner}
                  className="w-full py-2.5 px-4 text-xs font-medium border border-[#CFC8B8] bg-white text-[#1C1A17] rounded-lg hover:bg-[#EFECE4] transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ScanBarcode className="w-4 h-4" />
                  <span>Buka Kamera Pindai Barcode ISBN / QR Buku</span>
                </button>
              ) : (
                <div className="space-y-2">
                  <div className="relative rounded-lg overflow-hidden bg-black aspect-video border border-[#E2DDD2]">
                    <video
                      ref={videoRef}
                      muted
                      playsInline
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-8 top-1/2 -translate-y-1/2 h-0.5 bg-[#9A6B2F]/80" />
                  </div>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="w-full py-2 text-xs font-medium bg-[#1C1A17] text-white rounded-lg cursor-pointer"
                  >
                    Tutup Kamera
                  </button>
                </div>
              )}

              {cameraError && (
                <p className="text-xs text-[#9A6B2F] flex items-start gap-2">
                  <Camera className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{cameraError}</span>
                </p>
              )}

              {lookupFeedback && (
                <div
                  className={`p-3.5 rounded-lg border text-xs leading-relaxed ${
                    lookupFeedback.type === 'success'
                      ? 'bg-white border-[#1B4332]/40 text-[#1B4332]'
                      : lookupFeedback.type === 'error'
                        ? 'bg-white border-red-300 text-red-700'
                        : 'bg-white border-[#9A6B2F]/40 text-[#5C564E]'
                  }`}
                >
                  {lookupFeedback.text}
                </div>
              )}
            </div>
          </div>

          {/* Right: Structured Inventory Form */}
          <form
            onSubmit={handleSaveBook}
            className="lg:col-span-7 p-6 lg:p-8 rounded-xl border border-[#E2DDD2] bg-[#F8F6F1] space-y-5"
          >
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-[#1C1A17]">
                2. Verifikasi Detail, Genre &amp; Ketersediaan Stok Anggota
              </h3>
              <p className="text-xs text-[#5C564E]">
                Pastikan jumlah eksemplar dan status stok sesuai kondisi fisik buku Anda.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#5C564E] mb-1">
                  Nomor ISBN-13 / ISBN-10
                </label>
                <input
                  type="text"
                  required
                  value={isbn}
                  onChange={(e) => setIsbn(e.target.value)}
                  placeholder="978-602-03-8514-3"
                  className="w-full h-10 px-3 text-sm font-mono-tabular bg-white border border-[#E2DDD2] rounded-lg focus:outline-none focus:border-[#1B4332]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C564E] mb-1">
                  Kategori Genre Otomatis
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as BookCategory)}
                  className="w-full h-10 px-3 text-sm bg-white border border-[#E2DDD2] rounded-lg focus:outline-none focus:border-[#1B4332]"
                >
                  {ALL_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#5C564E] mb-1">
                  Judul Lengkap Buku
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Masukkan judul lengkap buku"
                  className="w-full h-10 px-3 text-sm bg-white border border-[#E2DDD2] rounded-lg focus:outline-none focus:border-[#1B4332]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C564E] mb-1">
                  Penulis
                </label>
                <input
                  type="text"
                  required
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="Nama pengarang"
                  className="w-full h-10 px-3 text-sm bg-white border border-[#E2DDD2] rounded-lg focus:outline-none focus:border-[#1B4332]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C564E] mb-1">
                  Penerbit
                </label>
                <input
                  type="text"
                  required
                  value={publisher}
                  onChange={(e) => setPublisher(e.target.value)}
                  placeholder="Nama penerbit"
                  className="w-full h-10 px-3 text-sm bg-white border border-[#E2DDD2] rounded-lg focus:outline-none focus:border-[#1B4332]"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#5C564E] mb-1">
                  Tahun Terbit
                </label>
                <input
                  type="number"
                  min={1900}
                  max={2030}
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  className="w-full h-10 px-3 text-sm font-mono-tabular bg-white border border-[#E2DDD2] rounded-lg focus:outline-none focus:border-[#1B4332]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C564E] mb-1">
                  Halaman
                </label>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={pages}
                  onChange={(e) => setPages(Number(e.target.value))}
                  className="w-full h-10 px-3 text-sm font-mono-tabular bg-white border border-[#E2DDD2] rounded-lg focus:outline-none focus:border-[#1B4332]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C564E] mb-1">
                  Bahasa
                </label>
                <input
                  type="text"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-[#E2DDD2] rounded-lg focus:outline-none focus:border-[#1B4332]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#E2DDD2]">
              <div>
                <label className="block text-xs font-medium text-[#5C564E] mb-1">
                  Mode Layanan
                </label>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as TransactionMode)}
                  className="w-full h-10 px-3 text-sm bg-white border border-[#E2DDD2] rounded-lg focus:outline-none focus:border-[#1B4332]"
                >
                  <option value="beli">Jual / Beli</option>
                  <option value="tukar">Tukar Baca</option>
                  <option value="pinjam">Pinjam Komunitas</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C564E] mb-1">
                  Status Ketersediaan
                </label>
                <select
                  value={stockStatus}
                  onChange={(e) => setStockStatus(e.target.value as StockStatus)}
                  className="w-full h-10 px-3 text-sm bg-white border border-[#E2DDD2] rounded-lg focus:outline-none focus:border-[#1B4332]"
                >
                  <option value="Tersedia">Tersedia</option>
                  <option value="Dipesan">Dipesan</option>
                  <option value="Dipinjam">Dipinjam</option>
                  <option value="Habis">Habis</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C564E] mb-1">
                  Jumlah Stok (Eks.)
                </label>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={stock}
                  onChange={(e) => setStock(Number(e.target.value))}
                  className="w-full h-10 px-3 text-sm font-mono-tabular bg-white border border-[#E2DDD2] rounded-lg focus:outline-none focus:border-[#1B4332]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#5C564E] mb-1">
                  Kondisi Fisik
                </label>
                <select
                  value={condition}
                  onChange={(e) => setCondition(e.target.value as BookCondition)}
                  className="w-full h-10 px-3 text-sm bg-white border border-[#E2DDD2] rounded-lg focus:outline-none focus:border-[#1B4332]"
                >
                  <option value="Baru Segel">Baru Segel</option>
                  <option value="Bekas Terawat (95%)">Bekas Terawat (95%)</option>
                  <option value="Bekas Layak Baca (85%)">Bekas Layak Baca (85%)</option>
                  <option value="Edisi Kolektor">Edisi Kolektor</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C564E] mb-1">
                  Kota Simpul Komunitas
                </label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-[#E2DDD2] rounded-lg focus:outline-none focus:border-[#1B4332]"
                >
                  {COMMUNITY_NODES.map((n) => (
                    <option key={n.id} value={n.city}>
                      {n.city} ({n.name})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C564E] mb-1">
                  {mode === 'beli' ? 'Harga Jual (IDR)' : 'Patokan Nilai (IDR)'}
                </label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  disabled={mode !== 'beli'}
                  value={mode === 'beli' ? priceIdr : fairMarketBenchmarkIdr}
                  onChange={(e) => setPriceIdr(Number(e.target.value))}
                  className="w-full h-10 px-3 text-sm font-mono-tabular bg-white border border-[#E2DDD2] rounded-lg disabled:bg-[#EFECE4] focus:outline-none focus:border-[#1B4332]"
                />
              </div>
            </div>

            {mode === 'tukar' && (
              <div>
                <label className="block text-xs font-medium text-[#5C564E] mb-1">
                  Preferensi Buku Tukar
                </label>
                <input
                  type="text"
                  value={exchangePreference}
                  onChange={(e) => setExchangePreference(e.target.value)}
                  placeholder="Contoh: Tertarik tukar dengan buku sejarah lokal atau sastra terjemahan"
                  className="w-full h-10 px-3 text-sm bg-white border border-[#E2DDD2] rounded-lg focus:outline-none focus:border-[#1B4332]"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-xs font-medium text-[#5C564E]">
                  Sinopsis &amp; Catatan Kondisi
                </label>
                <AudioTranscribeControl
                  compact
                  contextHint="catatan kondisi fisik buku atau sinopsis singkat"
                  onTranscript={(transcript) =>
                    setSynopsis((prev) => (prev ? `${prev} ${transcript}` : transcript))
                  }
                />
              </div>
              <textarea
                rows={2}
                value={synopsis}
                onChange={(e) => setSynopsis(e.target.value)}
                placeholder="Ringkasan singkat isi buku atau catatan kondisi sampul dan halaman..."
                className="w-full p-3 text-sm bg-white border border-[#E2DDD2] rounded-lg focus:outline-none focus:border-[#1B4332]"
              />
            </div>

            {saveError && <p className="text-xs text-red-700">{saveError}</p>}
            {saveMessage && (
              <div className="p-3.5 rounded-lg border border-[#1B4332]/30 bg-white flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#1B4332] font-medium">{saveMessage}</p>
                {lastCreatedBook && (
                  <button
                    type="button"
                    onClick={() => onOpenQr(lastCreatedBook)}
                    className="px-3 py-1.5 text-xs font-medium bg-[#1B4332] text-[#F8F6F1] rounded-md hover:bg-[#143326] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>Lihat &amp; Cetak QR Buku</span>
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <span className="text-xs text-[#5C564E]">
                Patokan pasar: <strong className="font-mono-tabular text-[#1C1A17]">{FORMAT_RUPIAH(fairMarketBenchmarkIdr)}</strong>
              </span>
              <button
                type="submit"
                disabled={isSaving}
                className="px-6 py-3 text-sm font-medium bg-[#1B4332] text-[#F8F6F1] rounded-lg hover:bg-[#143326] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {isSaving ? 'Menyimpan ke Firestore...' : 'Simpan ke Inventaris Pustaka'}
              </button>
            </div>
          </form>
        </div>

        {/* Member Stock Control Table */}
        <div className="pt-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-[#1C1A17]">
                Kontrol Stok &amp; Label QR Inventaris
              </h3>
              <p className="text-xs text-[#5C564E]">
                {currentUser
                  ? 'Kelola stok buku milik Anda atau buat label QR untuk mempermudah tukar baca di simpul komunitas.'
                  : 'Pilih buku inventaris untuk membuat label QR tukar baca, atau masuk dengan akun Google untuk mengelola stok milik Anda.'}
              </p>
            </div>

            <div className="inline-flex p-1 rounded-lg bg-[#EFECE4] border border-[#E2DDD2] shrink-0">
              <button
                type="button"
                onClick={() => setInventoryScope('milik')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  inventoryScope === 'milik'
                    ? 'bg-white text-[#1C1A17] shadow-xs'
                    : 'text-[#5C564E] hover:text-[#1C1A17]'
                }`}
              >
                Koleksi Saya (<span className="font-mono-tabular">{memberBooks.length}</span>)
              </button>
              <button
                type="button"
                onClick={() => setInventoryScope('semua')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  inventoryScope === 'semua'
                    ? 'bg-white text-[#1C1A17] shadow-xs'
                    : 'text-[#5C564E] hover:text-[#1C1A17]'
                }`}
              >
                Semua Inventaris (<span className="font-mono-tabular">{allInventoryBooks.length}</span>)
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-[#E2DDD2] rounded-xl bg-white">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E2DDD2] bg-[#F8F6F1] text-xs font-medium text-[#5C564E]">
                  <th className="py-3.5 px-4">Judul &amp; ISBN</th>
                  <th className="py-3.5 px-4">Genre</th>
                  <th className="py-3.5 px-4">Simpul</th>
                  <th className="py-3.5 px-4">Status Stok</th>
                  <th className="py-3.5 px-4 text-right">Eksemplar</th>
                  <th className="py-3.5 px-4 text-right">Label QR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4]">
                {(inventoryScope === 'milik' ? memberBooks : allInventoryBooks).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 px-4 text-center text-xs text-[#5C564E]">
                      Belum ada buku milik akun Anda di Firestore. Tambahkan buku lewat formulir di
                      atas atau beralih ke tab Semua Inventaris untuk membuat label QR.
                    </td>
                  </tr>
                ) : (
                  (inventoryScope === 'milik' ? memberBooks : allInventoryBooks).map((book) => {
                    const canEdit =
                      Boolean(currentUser) && book.ownerUid === currentUser?.uid;
                    return (
                      <tr key={book.id} className="hover:bg-[#F8F6F1]/60">
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-[#1C1A17]">{book.title}</p>
                          <p className="font-mono-tabular text-xs text-[#5C564E]">
                            {book.isbn} · {book.mode.toUpperCase()}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#5C564E]">
                          {book.category}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#5C564E]">
                          {book.city}
                        </td>
                        <td className="py-3.5 px-4">
                          <select
                            disabled={!canEdit}
                            value={book.stockStatus}
                            onChange={(e) =>
                              onUpdateBookStock(
                                book,
                                book.stock,
                                e.target.value as StockStatus,
                                'Pembaruan status ketersediaan oleh pemilik',
                              )
                            }
                            aria-label={`Ubah status ${book.title}`}
                            className="h-9 px-2.5 text-xs bg-[#F8F6F1] border border-[#E2DDD2] rounded-md text-[#1C1A17] disabled:opacity-60"
                          >
                            <option value="Tersedia">Tersedia</option>
                            <option value="Dipesan">Dipesan</option>
                            <option value="Dipinjam">Dipinjam</option>
                            <option value="Habis">Habis</option>
                          </select>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={!canEdit || book.stock <= 0}
                              onClick={() => {
                                const nextStock = Math.max(0, book.stock - 1);
                                onUpdateBookStock(
                                  book,
                                  nextStock,
                                  nextStock === 0 ? 'Habis' : book.stockStatus,
                                  'Pengurangan stok manual',
                                );
                              }}
                              aria-label="Kurangi stok"
                              className="w-8 h-8 flex items-center justify-center rounded-md border border-[#E2DDD2] text-[#1C1A17] hover:bg-[#EFECE4] disabled:opacity-40 cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="font-mono-tabular text-sm font-medium w-7 text-center">
                              {book.stock}
                            </span>
                            <button
                              type="button"
                              disabled={!canEdit}
                              onClick={() => {
                                const nextStock = book.stock + 1;
                                onUpdateBookStock(
                                  book,
                                  nextStock,
                                  book.stockStatus === 'Habis' ? 'Tersedia' : book.stockStatus,
                                  'Penambahan stok manual',
                                );
                              }}
                              aria-label="Tambah stok"
                              className="w-8 h-8 flex items-center justify-center rounded-md border border-[#E2DDD2] text-[#1C1A17] hover:bg-[#EFECE4] disabled:opacity-40 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onOpenQr(book)}
                            className="px-3 py-1.5 text-xs font-medium border border-[#CFC8B8] bg-[#F8F6F1] text-[#1C1A17] rounded-md hover:bg-[#EFECE4] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                          >
                            <QrCode className="w-3.5 h-3.5 text-[#1B4332]" />
                            <span>QR Label</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
