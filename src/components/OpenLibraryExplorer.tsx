import { useCallback, useEffect, useState } from 'react';
import { BookOpen, ExternalLink, Loader2, Plus, Search, X } from 'lucide-react';
import { CATEGORY_COVER_MAP, FORMAT_RUPIAH } from '../data/pustakaData';
import { IsbnLookupResult, OpenLibraryBook } from '../types';
import { BookCover } from './BookCover';

interface OpenLibraryExplorerProps {
  onImportToInventory: (book: IsbnLookupResult) => void;
}

const SUBJECT_PRESETS = [
  { id: 'all', label: 'Semua Subjek (Nusantara & Umum)' },
  { id: 'Indonesia', label: 'Indonesia & Nusantara' },
  { id: 'Fiction', label: 'Sastra & Fiksi Dunia' },
  { id: 'History', label: 'Sejarah & Peradaban' },
  { id: 'Philosophy', label: 'Filsafat & Ilmu Sosial' },
  { id: 'Architecture', label: 'Arsitektur, Seni & Desain' },
  { id: 'Economics', label: 'Ekonomi & Bisnis' },
  { id: 'Science', label: 'Sains & Teknologi' },
];

export function OpenLibraryExplorer({ onImportToInventory }: OpenLibraryExplorerProps) {
  const [query, setQuery] = useState('indonesia');
  const [submittedQuery, setSubmittedQuery] = useState('indonesia');
  const [subject, setSubject] = useState('all');
  const [language, setLanguage] = useState<'all' | 'ind' | 'eng'>('all');
  const [digitalOnly, setDigitalOnly] = useState(false);
  const [page, setPage] = useState(1);

  const [books, setBooks] = useState<OpenLibraryBook[]>([]);
  const [numFound, setNumFound] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Detail modal state
  const [selectedWork, setSelectedWork] = useState<OpenLibraryBook | null>(null);
  const [workDescription, setWorkDescription] = useState('');
  const [isLoadingWork, setIsLoadingWork] = useState(false);

  const limit = 12;

  const fetchOpenLibrary = useCallback(
    async (
      qVal: string,
      subjVal: string,
      langVal: string,
      digVal: boolean,
      pageVal: number,
    ) => {
      setIsLoading(true);
      setErrorMsg('');
      try {
        const params = new URLSearchParams({
          q: qVal,
          subject: subjVal,
          language: langVal,
          digital: String(digVal),
          page: String(pageVal),
          limit: String(limit),
        });
        const res = await fetch(`/api/openlibrary/search?${params.toString()}`);
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.error || 'Gagal memuat katalog dari Open Library.');
          setBooks([]);
          setNumFound(0);
          return;
        }
        setBooks(Array.isArray(data.books) ? data.books : []);
        setNumFound(Number(data.numFound) || 0);
      } catch {
        setErrorMsg('Koneksi ke Open Library API terganggu. Silakan coba lagi.');
      } finally {
        setIsLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    fetchOpenLibrary(submittedQuery, subject, language, digitalOnly, page);
  }, [submittedQuery, subject, language, digitalOnly, page, fetchOpenLibrary]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSubmittedQuery(query.trim());
  };

  const handleOpenDetail = async (book: OpenLibraryBook) => {
    setSelectedWork(book);
    setWorkDescription('');
    if (!book.key) return;
    setIsLoadingWork(true);
    try {
      const res = await fetch(`/api/openlibrary/work?key=${encodeURIComponent(book.key)}`);
      if (res.ok) {
        const data = await res.json();
        setWorkDescription(data.description || '');
      }
    } catch {
      // Keep empty fallback
    } finally {
      setIsLoadingWork(false);
    }
  };

  const handleImportBook = (book: OpenLibraryBook, descriptionOverride?: string) => {
    const cleanIsbn = book.rawIsbn || '9780000000000';
    onImportToInventory({
      isbn: book.isbn || cleanIsbn,
      isbn10: cleanIsbn.length === 10 ? cleanIsbn : '',
      isbn13: cleanIsbn.length === 13 ? cleanIsbn : '',
      title: book.title,
      author: book.author,
      publisher: book.publisher,
      year: book.year,
      pages: book.pages,
      language: book.language,
      category: book.category,
      synopsis:
        descriptionOverride ||
        `Referensi terindeks Open Library (${book.key}) — ${book.title} oleh ${book.author}, terbitan ${book.publisher} (${book.year}).`,
      fairMarketBenchmarkIdr: book.fairMarketBenchmarkIdr,
      sourceProvider: 'Open Library',
      sourceUrl: book.openLibraryUrl,
    });
    setSelectedWork(null);
  };

  const totalPages = Math.max(1, Math.ceil(numFound / limit));

  return (
    <div className="space-y-6">
      {/* Search & Filter Bar */}
      <form
        onSubmit={handleSearchSubmit}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 pb-6 border-b border-[#E2DDD2]"
      >
        <div className="lg:col-span-5 relative flex gap-2">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#5C564E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari jutaan buku Open Library (judul, penulis, ISBN)..."
              aria-label="Cari buku di Open Library"
              className="w-full h-11 pl-10 pr-4 text-sm bg-white border border-[#E2DDD2] rounded-lg text-[#1C1A17] placeholder:text-[#8A8277] focus:outline-none focus:border-[#1B4332]"
            />
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="px-4 h-11 text-xs font-medium bg-[#1B4332] text-[#F8F6F1] rounded-lg hover:bg-[#143326] disabled:opacity-60 transition-colors shrink-0 cursor-pointer"
          >
            Cari
          </button>
        </div>

        <div className="lg:col-span-3">
          <select
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value);
              setPage(1);
            }}
            aria-label="Filter subjek Open Library"
            className="w-full h-11 px-3.5 text-sm bg-white border border-[#E2DDD2] rounded-lg text-[#1C1A17] focus:outline-none focus:border-[#1B4332]"
          >
            {SUBJECT_PRESETS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <select
            value={language}
            onChange={(e) => {
              setLanguage(e.target.value as 'all' | 'ind' | 'eng');
              setPage(1);
            }}
            aria-label="Filter bahasa Open Library"
            className="w-full h-11 px-3.5 text-sm bg-white border border-[#E2DDD2] rounded-lg text-[#1C1A17] focus:outline-none focus:border-[#1B4332]"
          >
            <option value="all">Semua Bahasa</option>
            <option value="ind">Bahasa Indonesia</option>
            <option value="eng">Bahasa Inggris</option>
          </select>
        </div>

        <label className="lg:col-span-2 h-11 px-3.5 bg-white border border-[#E2DDD2] rounded-lg flex items-center gap-2 text-xs text-[#1C1A17] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={digitalOnly}
            onChange={(e) => {
              setDigitalOnly(e.target.checked);
              setPage(1);
            }}
            className="accent-[#1B4332] w-4 h-4"
          />
          <span className="truncate">Baca Digital</span>
        </label>
      </form>

      {/* Results Header & Pagination Top */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#5C564E]">
        <span>
          Ditemukan{' '}
          <strong className="font-mono-tabular text-[#1C1A17]">
            {numFound.toLocaleString('id-ID')}
          </strong>{' '}
          rekaman bibliografi dari Open Library
        </span>
        <span className="font-mono-tabular">
          Halaman {page} dari {Math.min(100, totalPages).toLocaleString('id-ID')}
        </span>
      </div>

      {errorMsg && (
        <div className="p-5 rounded-xl border border-red-200 bg-white text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {isLoading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-sm text-[#5C564E]">
          <Loader2 className="w-6 h-6 animate-spin text-[#1B4332]" />
          <span>Mengambil katalog buku dari Open Library...</span>
        </div>
      ) : books.length === 0 ? (
        <div className="py-16 text-center bg-white border border-[#E2DDD2] rounded-xl space-y-2">
          <p className="font-display text-xl text-[#1C1A17]">
            Tidak ada hasil di Open Library untuk kata kunci tersebut
          </p>
          <p className="text-sm text-[#5C564E]">
            Coba gunakan kata kunci judul, nama pengarang, atau ubah filter bahasa menjadi Semua Bahasa.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {books.map((book) => (
              <article
                key={book.key || `${book.title}-${book.year}`}
                className="group bg-white border border-[#E2DDD2] rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
              >
                <button
                  type="button"
                  onClick={() => handleOpenDetail(book)}
                  className="aspect-[3/4] w-full bg-[#EFECE4] overflow-hidden text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B4332]"
                >
                  <BookCover
                    src={book.coverUrl || CATEGORY_COVER_MAP[book.category]}
                    fallbackSrc={CATEGORY_COVER_MAP[book.category]}
                    alt={`Sampul ${book.title}`}
                    title={book.title}
                    className="transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </button>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <p className="text-xs text-[#5C564E] truncate">
                      <span>{book.category}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{book.language}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono-tabular">{book.year}</span>
                    </p>

                    <button
                      type="button"
                      onClick={() => handleOpenDetail(book)}
                      className="text-left block w-full cursor-pointer"
                    >
                      <h3 className="text-base font-semibold text-[#1C1A17] leading-snug line-clamp-2 group-hover:text-[#1B4332] transition-colors">
                        {book.title}
                      </h3>
                    </button>

                    <p className="text-xs text-[#5C564E] truncate">
                      {book.author} · {book.isbn ? `ISBN ${book.isbn}` : book.publisher}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#EFECE4] flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#1B4332]">
                      {book.hasDigitalCopy ? 'Tersedia Baca Digital' : 'Arsip Bibliografi'}
                    </span>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenDetail(book)}
                        className="px-3 py-2 text-xs font-medium border border-[#CFC8B8] text-[#1C1A17] rounded-lg hover:bg-[#EFECE4] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Detail
                      </button>
                      <button
                        type="button"
                        onClick={() => handleImportBook(book)}
                        className="px-3 py-2 text-xs font-medium bg-[#1B4332] text-[#F8F6F1] rounded-lg hover:bg-[#143326] transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Inventaris</span>
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* Pagination */}
          <div className="pt-6 border-t border-[#E2DDD2] flex items-center justify-between gap-4">
            <button
              type="button"
              disabled={page <= 1 || isLoading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-4 py-2 text-xs font-medium border border-[#CFC8B8] bg-white text-[#1C1A17] rounded-lg hover:bg-[#EFECE4] disabled:opacity-40 transition-colors cursor-pointer"
            >
              Halaman Sebelumnya
            </button>
            <span className="font-mono-tabular text-xs text-[#5C564E]">
              Halaman {page} / {Math.min(100, totalPages).toLocaleString('id-ID')}
            </span>
            <button
              type="button"
              disabled={page >= Math.min(100, totalPages) || isLoading}
              onClick={() => setPage((p) => p + 1)}
              className="px-4 py-2 text-xs font-medium border border-[#CFC8B8] bg-white text-[#1C1A17] rounded-lg hover:bg-[#EFECE4] disabled:opacity-40 transition-colors cursor-pointer"
            >
              Halaman Berikutnya
            </button>
          </div>
        </>
      )}

      {/* Open Library Work Detail Modal */}
      {selectedWork && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ol-work-title"
        >
          <div className="bg-[#F8F6F1] border border-[#E2DDD2] rounded-xl max-w-3xl w-full overflow-hidden my-8">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2DDD2] bg-white">
              <p className="text-xs font-medium text-[#5C564E]">
                Arsip Open Library ·{' '}
                <span className="font-mono-tabular">
                  {selectedWork.isbn || selectedWork.key}
                </span>
              </p>
              <button
                type="button"
                onClick={() => setSelectedWork(null)}
                aria-label="Tutup detail Open Library"
                className="p-2 rounded-lg text-[#5C564E] hover:text-[#1C1A17] hover:bg-[#EFECE4] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 bg-white">
              <div className="md:col-span-5 bg-[#EFECE4] p-6 border-b md:border-b-0 md:border-r border-[#E2DDD2]">
                <div className="aspect-[3/4] rounded-lg overflow-hidden border border-[#E2DDD2] bg-white">
                  <BookCover
                    src={selectedWork.coverUrl || CATEGORY_COVER_MAP[selectedWork.category]}
                    fallbackSrc={CATEGORY_COVER_MAP[selectedWork.category]}
                    alt={`Sampul ${selectedWork.title}`}
                    title={selectedWork.title}
                  />
                </div>
              </div>

              <div className="md:col-span-7 p-6 lg:p-8 space-y-5">
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-[#9A6B2F]">
                    {selectedWork.category}
                  </p>
                  <h3
                    id="ol-work-title"
                    className="font-display text-2xl font-semibold text-[#1C1A17] leading-snug"
                  >
                    {selectedWork.title}
                  </h3>
                  <p className="text-sm text-[#5C564E]">
                    Oleh <strong className="text-[#1C1A17]">{selectedWork.author}</strong>
                  </p>
                </div>

                <dl className="grid grid-cols-2 gap-4 py-4 border-y border-[#EFECE4] text-xs">
                  <div>
                    <dt className="text-[#5C564E]">Penerbit</dt>
                    <dd className="font-medium text-[#1C1A17] mt-0.5">
                      {selectedWork.publisher}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5C564E]">Tahun &amp; Tebal</dt>
                    <dd className="font-mono-tabular font-medium text-[#1C1A17] mt-0.5">
                      {selectedWork.year} · {selectedWork.pages} hlm
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5C564E]">Bahasa</dt>
                    <dd className="font-medium text-[#1C1A17] mt-0.5">
                      {selectedWork.language}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5C564E]">Patokan Nilai Wajar</dt>
                    <dd className="font-mono-tabular font-medium text-[#1C1A17] mt-0.5">
                      {FORMAT_RUPIAH(selectedWork.fairMarketBenchmarkIdr)}
                    </dd>
                  </div>
                </dl>

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[#1C1A17]">Deskripsi Karya</p>
                  {isLoadingWork ? (
                    <p className="text-xs text-[#5C564E]">Memuat sinopsis dari Open Library...</p>
                  ) : (
                    <p className="text-sm text-[#5C564E] leading-relaxed">
                      {workDescription ||
                        `Tercatat pada basis data terbuka Open Library (${selectedWork.key}). Anda dapat membaca edisi digital di Open Library jika tersedia, atau mendaftarkan eksemplar fisik milik Anda ke inventaris Pustaka Aksara.`}
                    </p>
                  )}
                </div>

                <div className="pt-2 flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={() => handleImportBook(selectedWork, workDescription)}
                    className="flex-1 py-3 px-4 text-xs font-medium bg-[#1B4332] text-[#F8F6F1] rounded-lg hover:bg-[#143326] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Daftarkan ke Inventaris Komunitas</span>
                  </button>

                  <a
                    href={selectedWork.openLibraryUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-3 px-4 text-xs font-medium border border-[#CFC8B8] text-[#1C1A17] rounded-lg hover:bg-[#EFECE4] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>Buka di Open Library</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
