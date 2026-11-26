import { useState } from 'react';
import { Download } from 'lucide-react';
import { FORMAT_RUPIAH } from '../data/pustakaData';
import { BookItem } from '../types';

interface DatabaseSchemaSectionProps {
  books: BookItem[];
}

interface SchemaCollectionDoc {
  path: string;
  entityName: string;
  purpose: string;
  securityRule: string;
  fields: Array<{
    name: string;
    type: string;
    constraint: string;
    description: string;
  }>;
}

const FIRESTORE_SCHEMA_DOCS: SchemaCollectionDoc[] = [
  {
    path: '/books/{bookId}',
    entityName: 'BookInventory',
    purpose: 'Menyimpan katalog buku komunitas, hasil pindai ISBN, kategori genre, dan ketersediaan stok milik anggota.',
    securityRule: 'Baca publik terstruktur · Tulis hanya pemilik (ownerUid == auth.uid & email_verified)',
    fields: [
      { name: 'isbn', type: 'string', constraint: '10–20 char · ^[0-9X\\-]+$', description: 'Identitas ISBN-13 / ISBN-10 terstandar' },
      { name: 'title', type: 'string', constraint: '1–180 char · required', description: 'Judul lengkap buku' },
      { name: 'category', type: 'enum', constraint: '6 genre resmi', description: 'Sastra, Sejarah, Filsafat, Arsitektur, Bisnis, Sains' },
      { name: 'mode', type: 'enum', constraint: 'beli | tukar | pinjam', description: 'Skema layanan komunitas' },
      { name: 'stockStatus', type: 'enum', constraint: 'Tersedia | Dipesan | Dipinjam | Habis', description: 'Status ketersediaan fisik' },
      { name: 'stock', type: 'integer', constraint: '0–1000', description: 'Jumlah eksemplar aktif milik anggota' },
      { name: 'priceIdr', type: 'number', constraint: '0–50.000.000', description: 'Harga komunitas dalam Rupiah' },
      { name: 'ownerUid', type: 'string', constraint: 'Immutable · == auth.uid', description: 'ID pemilik buku terverifikasi' },
    ],
  },
  {
    path: '/books/{bookId}/stockLogs/{logId}',
    entityName: 'InventoryStockLog',
    purpose: 'Log audit permanen (append-only) setiap penambahan, pengurangan, atau perubahan status stok buku.',
    securityRule: 'Master Gate via get(/books/{bookId}) · hanya pemilik buku yang dapat menulis log',
    fields: [
      { name: 'bookId', type: 'string', constraint: 'Cocok dengan parent {bookId}', description: 'Referensi dokumen buku induk' },
      { name: 'previousStock', type: 'integer', constraint: '0–1000', description: 'Jumlah stok sebelum mutasi' },
      { name: 'newStock', type: 'integer', constraint: '0–1000', description: 'Jumlah stok setelah mutasi' },
      { name: 'previousStatus', type: 'enum', constraint: 'StockStatus', description: 'Status ketersediaan sebelumnya' },
      { name: 'newStatus', type: 'enum', constraint: 'StockStatus', description: 'Status ketersediaan terbaru' },
      { name: 'reason', type: 'string', constraint: '2–160 char', description: 'Alasan perubahan (pindai baru, terjual, dipinjam)' },
      { name: 'createdAt', type: 'timestamp', constraint: '== request.time', description: 'Waktu server mutasi' },
    ],
  },
  {
    path: '/circulationRequests/{requestId}',
    entityName: 'CirculationRequest',
    purpose: 'Mencatat pengajuan Tukar Baca dan Peminjaman 14 hari antaranggota dengan kunci status terminal.',
    securityRule: 'Baca/List hanya requesterUid atau bookOwnerUid · Kunci status Selesai/Ditolak',
    fields: [
      { name: 'bookId', type: 'string', constraint: 'exists(/books/{bookId})', description: 'ID buku yang diajukan' },
      { name: 'mode', type: 'enum', constraint: 'tukar | pinjam', description: 'Jenis sirkulasi non-tunai' },
      { name: 'offeredBookTitle', type: 'string', constraint: 'Opsional · <= 180 char', description: 'Judul buku penukar dari pemohon' },
      { name: 'status', type: 'enum', constraint: 'Menunggu | Disetujui | Selesai | Ditolak', description: 'Tahapan persetujuan pemilik' },
      { name: 'requesterUid', type: 'string', constraint: 'Immutable · == auth.uid', description: 'ID anggota pemohon' },
    ],
  },
  {
    path: '/orders/{orderId}',
    entityName: 'CommunityOrder',
    purpose: 'Mencatat transaksi pembelian buku komunitas dengan metode ambil di simpul, kurir, atau ekspedisi.',
    securityRule: 'Baca/List ketat hanya buyerUid == auth.uid · array itemTitles dibatasi <= 20',
    fields: [
      { name: 'orderNumber', type: 'string', constraint: '4–40 char · ^[a-zA-Z0-9\\-]+$', description: 'Nomor resi internal komunitas' },
      { name: 'deliveryMethod', type: 'enum', constraint: 'simpul | kurir | ekspedisi', description: 'Pilihan logistik' },
      { name: 'paymentMethod', type: 'enum', constraint: 'qris | transfer | cod', description: 'Metode pembayaran' },
      { name: 'totalIdr', type: 'number', constraint: '>= 0', description: 'Total nilai pesanan termasuk ongkir' },
      { name: 'itemTitles', type: 'array<string>', constraint: '1–20 item', description: 'Ringkasan judul yang dibeli' },
    ],
  },
  {
    path: '/users/{userId}/private/{docId}',
    entityName: 'UserPrivateProfile',
    purpose: 'Isolasi data PII anggota (email, nomor WhatsApp, alamat pengiriman) terpisah dari profil publik.',
    securityRule: 'Split-Collection PII · hanya pemilik (isOwner) atau admin terverifikasi',
    fields: [
      { name: 'uid', type: 'string', constraint: '== {userId}', description: 'ID pengguna Firebase Auth' },
      { name: 'email', type: 'string', constraint: '3–160 char', description: 'Surel terverifikasi' },
      { name: 'phone', type: 'string', constraint: 'Opsional · <= 30 char', description: 'Nomor kontak WhatsApp' },
      { name: 'address', type: 'string', constraint: 'Opsional · <= 300 char', description: 'Alamat pengiriman kurir' },
    ],
  },
];

export function DatabaseSchemaSection({ books }: DatabaseSchemaSectionProps) {
  const [activeTab, setActiveTab] = useState<'schema' | 'indeks'>('schema');
  const [selectedCollectionIdx, setSelectedCollectionIdx] = useState(0);

  const selectedCollection = FIRESTORE_SCHEMA_DOCS[selectedCollectionIdx];

  const handleExportCsv = () => {
    const header = [
      'ISBN',
      'Judul',
      'Penulis',
      'Penerbit',
      'Tahun',
      'Kategori',
      'Kondisi',
      'Mode',
      'Status Stok',
      'Jumlah Stok',
      'Harga Komunitas (IDR)',
      'Patokan Harga Pasar (IDR)',
      'Kota',
      'Simpul',
    ];
    const rows = books.map((b) => [
      b.isbn,
      `"${b.title.replace(/"/g, '""')}"`,
      `"${b.author.replace(/"/g, '""')}"`,
      `"${b.publisher.replace(/"/g, '""')}"`,
      String(b.year),
      `"${b.category}"`,
      `"${b.condition}"`,
      b.mode,
      b.stockStatus,
      String(b.stock),
      String(b.priceIdr),
      String(b.fairMarketBenchmarkIdr),
      `"${b.city}"`,
      `"${b.communityName}"`,
    ]);
    const csvContent = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'pustaka-aksara-inventaris.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section id="basis-data" className="border-t border-[#E2DDD2] bg-[#F8F6F1]">
      <div className="max-w-[1200px] mx-auto px-6 py-16 space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium tracking-wide text-[#9A6B2F]">
              Arsitektur Basis Data &amp; Indeks Terbuka
            </p>
            <h2 className="font-display text-3xl font-semibold text-[#1C1A17]">
              Struktur koleksi inventaris, audit stok, dan patokan harga komunitas
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="tablist"
              aria-label="Mode tampilan basis data"
              className="inline-flex items-center gap-1 p-1 bg-[#EFECE4] rounded-lg"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'schema'}
                onClick={() => setActiveTab('schema')}
                className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'schema'
                    ? 'bg-white text-[#1C1A17] shadow-xs'
                    : 'text-[#5C564E] hover:text-[#1C1A17]'
                }`}
              >
                Struktur Koleksi Firestore
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'indeks'}
                onClick={() => setActiveTab('indeks')}
                className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'indeks'
                    ? 'bg-white text-[#1C1A17] shadow-xs'
                    : 'text-[#5C564E] hover:text-[#1C1A17]'
                }`}
              >
                Indeks Data ISBN ({books.length})
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="px-4 py-2 text-xs font-medium border border-[#CFC8B8] bg-white text-[#1C1A17] rounded-lg hover:bg-[#EFECE4] transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh CSV Pustaka</span>
            </button>
          </div>
        </div>

        {activeTab === 'schema' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Collection Selector */}
            <div className="lg:col-span-4 space-y-2">
              {FIRESTORE_SCHEMA_DOCS.map((col, idx) => {
                const isActive = idx === selectedCollectionIdx;
                return (
                  <button
                    key={col.path}
                    type="button"
                    onClick={() => setSelectedCollectionIdx(idx)}
                    className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-white border-[#1B4332]'
                        : 'bg-white/60 border-[#E2DDD2] hover:bg-white'
                    }`}
                  >
                    <p className="font-mono-tabular text-xs font-medium text-[#1B4332]">
                      {col.path}
                    </p>
                    <p className="text-sm font-semibold text-[#1C1A17] mt-1">
                      {col.entityName}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Right Schema Details */}
            <div className="lg:col-span-8 bg-white border border-[#E2DDD2] rounded-xl overflow-hidden">
              <div className="p-6 border-b border-[#EFECE4] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-mono-tabular text-base font-semibold text-[#1C1A17]">
                    {selectedCollection.path}
                  </h3>
                  <span className="text-xs font-medium text-[#9A6B2F]">
                    Entitas: {selectedCollection.entityName}
                  </span>
                </div>
                <p className="text-sm text-[#5C564E]">{selectedCollection.purpose}</p>
                <p className="text-xs text-[#1B4332] pt-1">
                  Aturan Akses: {selectedCollection.securityRule}
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F8F6F1] border-b border-[#E2DDD2] text-[#5C564E]">
                      <th className="py-3 px-4 font-medium">Atribut</th>
                      <th className="py-3 px-4 font-medium">Tipe</th>
                      <th className="py-3 px-4 font-medium">Validasi Skema</th>
                      <th className="py-3 px-4 font-medium">Fungsi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE4]">
                    {selectedCollection.fields.map((f) => (
                      <tr key={f.name}>
                        <td className="py-3 px-4 font-mono-tabular font-medium text-[#1C1A17]">
                          {f.name}
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-[#9A6B2F]">
                          {f.type}
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-[#5C564E]">
                          {f.constraint}
                        </td>
                        <td className="py-3 px-4 text-[#5C564E]">{f.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto bg-white border border-[#E2DDD2] rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#EFECE4]/60 border-b border-[#E2DDD2] text-[#5C564E]">
                  <th className="py-3.5 px-4 font-medium">ISBN</th>
                  <th className="py-3.5 px-4 font-medium">Judul &amp; Penulis</th>
                  <th className="py-3.5 px-4 font-medium">Genre</th>
                  <th className="py-3.5 px-4 font-medium">Simpul</th>
                  <th className="py-3.5 px-4 font-medium">Status Stok</th>
                  <th className="py-3.5 px-4 font-medium text-right">Stok</th>
                  <th className="py-3.5 px-4 font-medium text-right">Harga Komunitas</th>
                  <th className="py-3.5 px-4 font-medium text-right">Patokan Wajar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4]">
                {books.map((book) => (
                  <tr key={book.id} className="hover:bg-[#F8F6F1]/50">
                    <td className="py-3 px-4 font-mono-tabular text-[#5C564E] whitespace-nowrap">
                      {book.isbn}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-medium text-[#1C1A17] block">{book.title}</span>
                      <span className="text-[#5C564E]">{book.author}</span>
                    </td>
                    <td className="py-3 px-4 text-[#5C564E] whitespace-nowrap">
                      {book.category}
                    </td>
                    <td className="py-3 px-4 text-[#5C564E] whitespace-nowrap">
                      {book.city}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={
                          book.stockStatus === 'Tersedia'
                            ? 'text-[#1B4332] font-medium'
                            : 'text-[#9A6B2F] font-medium'
                        }
                      >
                        {book.stockStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-right text-[#1C1A17]">
                      {book.stock}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-right text-[#1C1A17]">
                      {book.mode === 'beli' ? FORMAT_RUPIAH(book.priceIdr) : book.mode.toUpperCase()}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-right text-[#5C564E]">
                      {FORMAT_RUPIAH(book.fairMarketBenchmarkIdr)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
