export type TransactionMode = 'beli' | 'tukar' | 'pinjam';

export type BookCategory =
  | 'Sastra & Fiksi'
  | 'Sejarah & Nusantara'
  | 'Filsafat & Sosial'
  | 'Arsitektur & Seni'
  | 'Bisnis & Ekonomi'
  | 'Sains & Teknologi';

export type BookCondition =
  | 'Baru Segel'
  | 'Bekas Terawat (95%)'
  | 'Bekas Layak Baca (85%)'
  | 'Edisi Kolektor';

export type StockStatus = 'Tersedia' | 'Dipesan' | 'Dipinjam' | 'Habis';

export interface BookItem {
  id: string;
  isbn: string;
  title: string;
  author: string;
  publisher: string;
  year: number;
  pages: number;
  language: string;
  category: BookCategory;
  condition: BookCondition;
  mode: TransactionMode;
  stockStatus: StockStatus;
  stock: number;
  priceIdr: number;
  fairMarketBenchmarkIdr: number;
  city: string;
  communityName: string;
  ownerUid: string;
  ownerName: string;
  coverImage: string;
  synopsis: string;
  exchangePreference?: string;
  sourceUrl?: string;
  isFromFirestore?: boolean;
}

export interface StockLogEntry {
  id: string;
  bookId: string;
  ownerUid: string;
  previousStock: number;
  newStock: number;
  previousStatus: StockStatus;
  newStatus: StockStatus;
  reason: string;
  createdAtLabel: string;
}

export interface CommunityNode {
  id: string;
  name: string;
  city: string;
  district: string;
  establishedYear: number;
  catalogCount: number;
  monthlyCirculation: number;
  specialty: string;
  coordinator: string;
  openHours: string;
}

export interface CartItem {
  book: BookItem;
  quantity: number;
}

export type ReturnStatus =
  | 'Belum Diambil'
  | 'Sedang Dipinjam'
  | 'Menunggu Verifikasi Kembali'
  | 'Sudah Dikembalikan'
  | 'Tidak Berlaku';

export interface CirculationRequest {
  id: string;
  bookId: string;
  bookTitle: string;
  bookOwnerUid: string;
  requesterUid: string;
  requesterName: string;
  mode: 'tukar' | 'pinjam';
  city: string;
  note: string;
  offeredBookTitle?: string;
  status: 'Menunggu' | 'Disetujui' | 'Selesai' | 'Ditolak';
  returnStatus: ReturnStatus;
  dueDateLabel?: string;
  returnedAtLabel?: string;
  createdAt: string;
  isFromFirestore?: boolean;
}

export interface OrderReceipt {
  orderNumber: string;
  buyerName: string;
  phone: string;
  deliveryMethod: 'simpul' | 'kurir' | 'ekspedisi';
  paymentMethod: 'qris' | 'transfer' | 'cod';
  totalIdr: number;
  itemCount: number;
  itemTitles: string[];
  createdAt: string;
}

export interface IsbnLookupResult {
  isbn: string;
  isbn10: string;
  isbn13: string;
  title: string;
  author: string;
  publisher: string;
  year: number;
  pages: number;
  language: string;
  category: BookCategory;
  synopsis: string;
  fairMarketBenchmarkIdr: number;
  sourceProvider: string;
  sourceUrl: string;
}

export interface OpenLibraryBook {
  key: string;
  title: string;
  author: string;
  publisher: string;
  year: number;
  pages: number;
  isbn: string;
  rawIsbn: string;
  language: string;
  category: BookCategory;
  subjects: string[];
  coverUrl: string;
  openLibraryUrl: string;
  ebookAccess: string;
  hasDigitalCopy: boolean;
  fairMarketBenchmarkIdr: number;
}

export type AssistantMode = 'riset' | 'cepat';

export interface AssistantSource {
  title: string;
  uri: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  modelUsed?: string;
  sources?: AssistantSource[];
  searchFallbackNotice?: string;
  timestampLabel: string;
  isTranscribedVoice?: boolean;
}

