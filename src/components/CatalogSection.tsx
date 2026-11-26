import { Search } from 'lucide-react';
import { ALL_CATEGORIES, FORMAT_RUPIAH } from '../data/pustakaData';
import { BookItem, IsbnLookupResult, StockStatus, TransactionMode } from '../types';
import { BookCover } from './BookCover';
import { OpenLibraryExplorer } from './OpenLibraryExplorer';

interface CatalogSectionProps {
  books: BookItem[];
  catalogSource: 'komunitas' | 'openlibrary';
  onCatalogSourceChange: (source: 'komunitas' | 'openlibrary') => void;
  onImportOpenLibraryBook: (book: IsbnLookupResult) => void;
  modeFilter: 'semua' | TransactionMode;
  onModeFilterChange: (mode: 'semua' | TransactionMode) => void;
  categoryFilter: string;
  onCategoryFilterChange: (cat: string) => void;
  cityFilter: string;
  onCityFilterChange: (city: string) => void;
  statusFilter: 'semua' | StockStatus;
  onStatusFilterChange: (status: 'semua' | StockStatus) => void;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  cities: string[];
  onSelectBook: (book: BookItem) => void;
  onQuickAddToCart: (book: BookItem) => void;
}

const MODE_LABELS: Record<'semua' | TransactionMode, string> = {
  semua: 'Semua Layanan',
  beli: 'Beli Buku',
  tukar: 'Tukar Baca',
  pinjam: 'Pinjam Pustaka',
};

export function CatalogSection({
  books,
  catalogSource,
  onCatalogSourceChange,
  onImportOpenLibraryBook,
  modeFilter,
  onModeFilterChange,
  categoryFilter,
  onCategoryFilterChange,
  cityFilter,
  onCityFilterChange,
  statusFilter,
  onStatusFilterChange,
  searchQuery,
  onSearchQueryChange,
  cities,
  onSelectBook,
  onQuickAddToCart,
}: CatalogSectionProps) {
  return (
    <section id="katalog" className="max-w-[1200px] mx-auto px-6 py-16">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium tracking-wide text-[#9A6B2F]">
            {catalogSource === 'komunitas'
              ? 'Katalog Terbuka Komunitas'
              : 'Katalog Global Open Library'}
          </p>
          <h2 className="font-display text-3xl font-semibold text-[#1C1A17]">
            {catalogSource === 'komunitas'
              ? 'Koleksi siap beli, tukar baca, dan pinjam antaranggota'
              : 'Akses jutaan buku dari basis data terbuka Open Library'}
          </h2>
        </div>

        {/* Source Switcher: Local Community vs Open Library */}
        <div
          role="tablist"
          aria-label="Pilih sumber katalog buku"
          className="inline-flex items-center gap-1 p-1 bg-[#EFECE4] rounded-lg self-start overflow-x-auto max-w-full"
        >
          <button
            type="button"
            role="tab"
            aria-selected={catalogSource === 'komunitas'}
            onClick={() => onCatalogSourceChange('komunitas')}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              catalogSource === 'komunitas'
                ? 'bg-white text-[#1C1A17] shadow-xs'
                : 'text-[#5C564E] hover:text-[#1C1A17]'
            }`}
          >
            Katalog Komunitas
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={catalogSource === 'openlibrary'}
            onClick={() => onCatalogSourceChange('openlibrary')}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              catalogSource === 'openlibrary'
                ? 'bg-white text-[#1C1A17] shadow-xs'
                : 'text-[#5C564E] hover:text-[#1C1A17]'
            }`}
          >
            Indeks Open Library
          </button>
        </div>
      </div>

      {catalogSource === 'openlibrary' ? (
        <OpenLibraryExplorer onImportToInventory={onImportOpenLibraryBook} />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <p className="text-xs text-[#5C564E]">
              Saring buku milik anggota dan simpul taman baca berdasarkan layanan transaksi:
            </p>
            {/* Segmented Mode Control */}
            <div
              role="tablist"
              aria-label="Filter mode transaksi buku"
              className="inline-flex items-center gap-1 p-1 bg-[#EFECE4] rounded-lg self-start overflow-x-auto max-w-full"
            >
              {(['semua', 'beli', 'tukar', 'pinjam'] as const).map((mode) => {
                const active = modeFilter === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onModeFilterChange(mode)}
                    className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white text-[#1C1A17] shadow-xs'
                        : 'text-[#5C564E] hover:text-[#1C1A17]'
                    }`}
                  >
                    {MODE_LABELS[mode]}
                  </button>
                );
              })}
            </div>
          </div>

      {/* Filter & Search Toolbar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 pb-8 border-b border-[#E2DDD2]">
        <div className="lg:col-span-5 relative">
          <Search
            className="w-4 h-4 text-[#5C564E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Cari judul buku, penulis, atau nomor ISBN..."
            aria-label="Cari judul buku, penulis, atau ISBN"
            className="w-full h-11 pl-10 pr-4 text-sm bg-white border border-[#E2DDD2] rounded-lg text-[#1C1A17] placeholder:text-[#8A8277] focus:outline-none focus:border-[#1B4332]"
          />
        </div>

        <div className="lg:col-span-3">
          <select
            value={categoryFilter}
            onChange={(e) => onCategoryFilterChange(e.target.value)}
            aria-label="Filter kategori genre"
            className="w-full h-11 px-3.5 text-sm bg-white border border-[#E2DDD2] rounded-lg text-[#1C1A17] focus:outline-none focus:border-[#1B4332]"
          >
            <option value="Semua">Semua Kategori Genre</option>
            {ALL_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <select
            value={cityFilter}
            onChange={(e) => onCityFilterChange(e.target.value)}
            aria-label="Filter kota komunitas"
            className="w-full h-11 px-3.5 text-sm bg-white border border-[#E2DDD2] rounded-lg text-[#1C1A17] focus:outline-none focus:border-[#1B4332]"
          >
            <option value="Semua">Semua Kota</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <select
            value={statusFilter}
            onChange={(e) =>
              onStatusFilterChange(e.target.value as 'semua' | StockStatus)
            }
            aria-label="Filter status stok"
            className="w-full h-11 px-3.5 text-sm bg-white border border-[#E2DDD2] rounded-lg text-[#1C1A17] focus:outline-none focus:border-[#1B4332]"
          >
            <option value="semua">Semua Status Stok</option>
            <option value="Tersedia">Tersedia</option>
            <option value="Dipesan">Dipesan</option>
            <option value="Dipinjam">Dipinjam</option>
            <option value="Habis">Habis</option>
          </select>
        </div>
      </div>

      {/* Results Count */}
      <div className="py-4 flex items-center justify-between text-xs text-[#5C564E]">
        <span>
          Menampilkan <strong className="font-mono-tabular text-[#1C1A17]">{books.length}</strong>{' '}
          judul dari katalog komunitas
        </span>
        {(modeFilter !== 'semua' ||
          categoryFilter !== 'Semua' ||
          cityFilter !== 'Semua' ||
          statusFilter !== 'semua' ||
          searchQuery.trim() !== '') && (
          <button
            type="button"
            onClick={() => {
              onModeFilterChange('semua');
              onCategoryFilterChange('Semua');
              onCityFilterChange('Semua');
              onStatusFilterChange('semua');
              onSearchQueryChange('');
            }}
            className="text-[#1B4332] font-medium hover:underline cursor-pointer"
          >
            Atur ulang filter
          </button>
        )}
      </div>

      {/* Product Grid */}
      {books.length === 0 ? (
        <div className="py-16 text-center bg-white border border-[#E2DDD2] rounded-xl space-y-3">
          <p className="font-display text-xl text-[#1C1A17]">
            Belum ada buku yang sesuai dengan kriteria saringan
          </p>
          <p className="text-sm text-[#5C564E]">
            Coba perluas kota atau tambahkan buku ini lewat fitur Pindai ISBN di bagian Inventaris.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 pt-2">
          {books.map((book) => {
            const isAvailable = book.stockStatus === 'Tersedia' && book.stock > 0;
            return (
              <article
                key={book.id}
                className="group bg-white border border-[#E2DDD2] rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
              >
                <button
                  type="button"
                  onClick={() => onSelectBook(book)}
                  className="aspect-[3/4] w-full bg-[#EFECE4] overflow-hidden text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B4332]"
                >
                  <BookCover
                    src={book.coverImage}
                    alt={`Sampul buku ${book.title}`}
                    title={book.title}
                    className="transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </button>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    {/* Unboxed clean inline metadata */}
                    <p className="text-xs text-[#5C564E] truncate">
                      <span>{book.category}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{book.city}</span>
                      <span aria-hidden="true"> · </span>
                      <span
                        className={
                          isAvailable ? 'text-[#1B4332] font-medium' : 'text-[#9A6B2F] font-medium'
                        }
                      >
                        {book.stockStatus} ({book.stock})
                      </span>
                    </p>

                    <button
                      type="button"
                      onClick={() => onSelectBook(book)}
                      className="text-left block w-full cursor-pointer"
                    >
                      <h3 className="text-base font-semibold text-[#1C1A17] leading-snug line-clamp-2 group-hover:text-[#1B4332] transition-colors">
                        {book.title}
                      </h3>
                    </button>

                    <p className="text-xs text-[#5C564E] truncate">
                      {book.author} · {book.condition}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#EFECE4] flex items-center justify-between gap-3">
                    <div>
                      {book.mode === 'beli' ? (
                        <span className="font-mono-tabular text-[15px] font-medium text-[#1C1A17]">
                          {FORMAT_RUPIAH(book.priceIdr)}
                        </span>
                      ) : book.mode === 'tukar' ? (
                        <span className="text-sm font-medium text-[#1B4332]">
                          Tukar Baca
                        </span>
                      ) : (
                        <span className="text-sm font-medium text-[#9A6B2F]">
                          Pinjam 14 Hari
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {book.mode === 'beli' && isAvailable ? (
                        <button
                          type="button"
                          onClick={() => onQuickAddToCart(book)}
                          className="px-3.5 py-2 text-xs font-medium bg-[#1B4332] text-[#F8F6F1] rounded-lg hover:bg-[#143326] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          + Tas Buku
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSelectBook(book)}
                          className="px-3.5 py-2 text-xs font-medium border border-[#CFC8B8] text-[#1C1A17] rounded-lg hover:bg-[#EFECE4] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Lihat Detail
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
        </>
      )}
    </section>
  );
}
