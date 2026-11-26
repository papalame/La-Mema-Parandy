import { HERO_LIBRARY_IMAGE } from '../data/pustakaData';
import { BookCover } from './BookCover';

interface HeroSectionProps {
  totalTitles: number;
  totalStockUnits: number;
  activeNodeCount: number;
}

export function HeroSection({
  totalTitles,
  totalStockUnits,
  activeNodeCount,
}: HeroSectionProps) {
  return (
    <section id="beranda" className="border-b border-[#E2DDD2]">
      <div className="max-w-[1200px] mx-auto px-6 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between space-y-8">
            <div className="space-y-5">
              <p className="text-xs font-medium tracking-wide text-[#9A6B2F]">
                Ekosistem Pustaka Data &amp; Sirkulasi Buku Indonesia
              </p>
              <h1
                className="font-display font-semibold text-[#1C1A17] leading-[1.12] tracking-tight"
                style={{ fontSize: 'clamp(2.25rem, 3.8vw, 3.35rem)' }}
              >
                Pustaka terbuka untuk jual beli, tukar baca, dan inventaris buku komunitas
              </h1>
              <p className="text-base text-[#5C564E] leading-relaxed max-w-xl">
                Catat koleksi pribadi cukup dengan memindai ISBN atau menempel tautan buku,
                pantau ketersediaan stok lintas simpul kota, dan salurkan buku lewat transaksi
                jual beli yang adil maupun pinjam-tukar antaranggota.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <a
                href="#katalog"
                className="px-5 py-3 text-sm font-medium bg-[#1B4332] text-[#F8F6F1] rounded-lg hover:bg-[#143326] transition-colors whitespace-nowrap shrink-0"
              >
                Jelajahi Katalog Buku
              </a>
              <a
                href="#inventaris"
                className="px-5 py-3 text-sm font-medium border border-[#CFC8B8] text-[#1C1A17] rounded-lg hover:bg-[#EFECE4] transition-colors whitespace-nowrap shrink-0"
              >
                Pindai ISBN &amp; Kelola Stok
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-72 sm:h-96 lg:h-full min-h-[320px] rounded-xl overflow-hidden border border-[#E2DDD2] bg-[#EFECE4]">
              <BookCover
                src={HERO_LIBRARY_IMAGE}
                alt="Ruang baca komunitas Pustaka Aksara dengan rak buku kayu jati dan meja baca"
                title="Pustaka Aksara"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-6">
                <p className="text-xs text-[#F8F6F1]/85">
                  Taman Baca Kaliurang · Yogyakarta · Sirkulasi Terbuka Sejak 2018
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width 4-column quantitative proof strip */}
        <div className="mt-12 pt-8 border-t border-[#E2DDD2] grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
          <div>
            <p className="font-mono-tabular text-2xl font-medium text-[#1C1A17]">
              {totalTitles.toLocaleString('id-ID')} Judul
            </p>
            <p className="mt-1 text-xs text-[#5C564E]">
              Katalog aktif terverifikasi ISBN di basis data
            </p>
          </div>
          <div>
            <p className="font-mono-tabular text-2xl font-medium text-[#1C1A17]">
              {totalStockUnits.toLocaleString('id-ID')} Eksemplar
            </p>
            <p className="mt-1 text-xs text-[#5C564E]">
              Stok siap beli, tukar baca, dan pinjam komunitas
            </p>
          </div>
          <div>
            <p className="font-mono-tabular text-2xl font-medium text-[#1C1A17]">
              {activeNodeCount} Simpul Kota
            </p>
            <p className="mt-1 text-xs text-[#5C564E]">
              Taman baca &amp; lapak mandiri Jawa, Bali, dan Sulawesi
            </p>
          </div>
          <div>
            <p className="font-mono-tabular text-2xl font-medium text-[#1C1A17]">
              434 Sirkulasi/Bln
            </p>
            <p className="mt-1 text-xs text-[#5C564E]">
              Rata-rata perpindahan buku bulanan antaranggota
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
