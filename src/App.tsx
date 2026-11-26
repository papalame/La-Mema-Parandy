import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { BookDetailModal } from './components/BookDetailModal';
import { BookQrModal } from './components/BookQrModal';
import { CartDrawer } from './components/CartDrawer';
import { CatalogSection } from './components/CatalogSection';
import { CirculationHistorySection } from './components/CirculationHistorySection';
import { CommunityNodesSection } from './components/CommunityNodesSection';
import { DatabaseSchemaSection } from './components/DatabaseSchemaSection';
import { HeroSection } from './components/HeroSection';
import { InventoryManagerSection } from './components/InventoryManagerSection';
import { LibrarianAssistantSection } from './components/LibrarianAssistantSection';
import { Navbar } from './components/Navbar';
import { COMMUNITY_NODES, INITIAL_BOOKS } from './data/pustakaData';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './firebase';
import {
  BookItem,
  CartItem,
  CirculationRequest,
  IsbnLookupResult,
  OrderReceipt,
  ReturnStatus,
  StockStatus,
  TransactionMode,
} from './types';

function makeSafeId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${random}`;
}

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [firestoreBooks, setFirestoreBooks] = useState<BookItem[]>([]);
  const [requesterReqs, setRequesterReqs] = useState<CirculationRequest[]>([]);
  const [ownerReqs, setOwnerReqs] = useState<CirculationRequest[]>([]);
  const [sessionReqs, setSessionReqs] = useState<CirculationRequest[]>([]);

  // Catalog filter states
  const [catalogSource, setCatalogSource] = useState<'komunitas' | 'openlibrary'>('komunitas');
  const [prefillBook, setPrefillBook] = useState<{ data: IsbnLookupResult; nonce: number } | null>(null);
  const [modeFilter, setModeFilter] = useState<'semua' | TransactionMode>('semua');
  const [categoryFilter, setCategoryFilter] = useState<string>('Semua');
  const [cityFilter, setCityFilter] = useState<string>('Semua');
  const [statusFilter, setStatusFilter] = useState<'semua' | StockStatus>('semua');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modal & Drawer states
  const [selectedBook, setSelectedBook] = useState<BookItem | null>(null);
  const [qrModalBook, setQrModalBook] = useState<BookItem | null>(null);
  const [pendingDeepLinkBookId, setPendingDeepLinkBookId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('buku');
  });
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [toastMessage, setToastMessage] = useState<string>('');

  useEffect(() => {
    testConnection();
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user && user.emailVerified) {
        const userRef = doc(db, 'users', user.uid);
        try {
          const snap = await getDoc(userRef);
          if (!snap.exists()) {
            await setDoc(userRef, {
              uid: user.uid,
              displayName: (user.displayName || user.email?.split('@')[0] || 'Anggota').slice(0, 80),
              city: 'Yogyakarta',
              communityName: 'Taman Baca Kaliurang',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
        }
      }
    });
    return () => unsubAuth();
  }, []);

  // Live subscription to public books inventory
  useEffect(() => {
    const booksQuery = query(collection(db, 'books'), orderBy('createdAt', 'desc'));
    const unsubBooks = onSnapshot(
      booksQuery,
      (snapshot) => {
        const loaded: BookItem[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            isbn: String(data.isbn || ''),
            title: String(data.title || ''),
            author: String(data.author || ''),
            publisher: String(data.publisher || ''),
            year: Number(data.year || 2024),
            pages: Number(data.pages || 200),
            language: String(data.language || 'Indonesia'),
            category: data.category,
            condition: data.condition,
            mode: data.mode,
            stockStatus: data.stockStatus,
            stock: Number(data.stock ?? 1),
            priceIdr: Number(data.priceIdr ?? 0),
            fairMarketBenchmarkIdr: Number(data.fairMarketBenchmarkIdr ?? 85000),
            city: String(data.city || 'Yogyakarta'),
            communityName: String(data.communityName || 'Taman Baca Kaliurang'),
            ownerUid: String(data.ownerUid || ''),
            ownerName: String(data.ownerName || 'Anggota'),
            coverImage: String(data.coverImage || ''),
            synopsis: String(data.synopsis || ''),
            exchangePreference: data.exchangePreference,
            sourceUrl: data.sourceUrl,
            isFromFirestore: true,
          };
        });
        setFirestoreBooks(loaded);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'books');
      },
    );
    return () => unsubBooks();
  }, []);

  // Live subscription to user's circulation requests (as requester & as book owner)
  useEffect(() => {
    if (!currentUser) {
      setRequesterReqs([]);
      setOwnerReqs([]);
      return;
    }

    const mapDoc = (d: { id: string; data: () => Record<string, any> }): CirculationRequest => {
      const data = d.data();
      const rawCreated = data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : new Date().toISOString();
      return {
        id: d.id,
        bookId: String(data.bookId || ''),
        bookTitle: String(data.bookTitle || ''),
        bookOwnerUid: String(data.bookOwnerUid || ''),
        requesterUid: String(data.requesterUid || ''),
        requesterName: String(data.requesterName || ''),
        mode: data.mode === 'pinjam' ? 'pinjam' : 'tukar',
        city: String(data.city || ''),
        note: String(data.note || ''),
        offeredBookTitle: data.offeredBookTitle,
        status: data.status || 'Menunggu',
        returnStatus:
          data.returnStatus ||
          (data.status === 'Selesai'
            ? 'Sudah Dikembalikan'
            : data.status === 'Ditolak'
              ? 'Tidak Berlaku'
              : 'Belum Diambil'),
        dueDateLabel: data.dueDateLabel,
        returnedAtLabel: data.returnedAtLabel,
        createdAt: rawCreated,
        isFromFirestore: true,
      };
    };

    const reqByRequester = query(
      collection(db, 'circulationRequests'),
      where('requesterUid', '==', currentUser.uid),
    );
    const reqByOwner = query(
      collection(db, 'circulationRequests'),
      where('bookOwnerUid', '==', currentUser.uid),
    );

    const unsubRequester = onSnapshot(
      reqByRequester,
      (snapshot) => {
        setRequesterReqs(snapshot.docs.map(mapDoc));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'circulationRequests');
      },
    );

    const unsubOwner = onSnapshot(
      reqByOwner,
      (snapshot) => {
        setOwnerReqs(snapshot.docs.map(mapDoc));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'circulationRequests');
      },
    );

    return () => {
      unsubRequester();
      unsubOwner();
    };
  }, [currentUser]);

  const circulationRequests = useMemo(() => {
    const merged = new Map<string, CirculationRequest>();
    for (const r of [...requesterReqs, ...ownerReqs, ...sessionReqs]) {
      merged.set(r.id, r);
    }
    return Array.from(merged.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }, [requesterReqs, ownerReqs, sessionReqs]);

  const allBooks = useMemo(() => {
    const firestoreIsbns = new Set(firestoreBooks.map((b) => b.id));
    return [...firestoreBooks, ...INITIAL_BOOKS.filter((b) => !firestoreIsbns.has(b.id))];
  }, [firestoreBooks]);

  const openBookDetail = (book: BookItem) => {
    setSelectedBook(book);
    if (typeof window !== 'undefined') {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set('buku', book.id);
      window.history.replaceState(null, '', nextUrl.toString());
    }
  };

  const closeBookDetail = () => {
    setSelectedBook(null);
    if (typeof window !== 'undefined') {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.delete('buku');
      window.history.replaceState(null, '', nextUrl.pathname + nextUrl.search + nextUrl.hash);
    }
  };

  const openBookById = async (bookId: string) => {
    const found = allBooks.find((b) => b.id === bookId);
    if (found) {
      openBookDetail(found);
      setPendingDeepLinkBookId(null);
      return;
    }

    if (/^[a-zA-Z0-9_\-]+$/.test(bookId)) {
      try {
        const snap = await getDoc(doc(db, 'books', bookId));
        if (snap.exists()) {
          const data = snap.data();
          const loadedBook: BookItem = {
            id: snap.id,
            isbn: String(data.isbn || ''),
            title: String(data.title || ''),
            author: String(data.author || ''),
            publisher: String(data.publisher || ''),
            year: Number(data.year || 2024),
            pages: Number(data.pages || 200),
            language: String(data.language || 'Indonesia'),
            category: data.category,
            condition: data.condition,
            mode: data.mode,
            stockStatus: data.stockStatus,
            stock: Number(data.stock ?? 1),
            priceIdr: Number(data.priceIdr ?? 0),
            fairMarketBenchmarkIdr: Number(data.fairMarketBenchmarkIdr ?? 85000),
            city: String(data.city || 'Yogyakarta'),
            communityName: String(data.communityName || 'Taman Baca Kaliurang'),
            ownerUid: String(data.ownerUid || ''),
            ownerName: String(data.ownerName || 'Anggota'),
            coverImage: String(data.coverImage || ''),
            synopsis: String(data.synopsis || ''),
            exchangePreference: data.exchangePreference,
            sourceUrl: data.sourceUrl,
            isFromFirestore: true,
          };
          openBookDetail(loadedBook);
          setPendingDeepLinkBookId(null);
          return;
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `books/${bookId}`);
      }
    }

    showToast(`Buku dengan kode QR "${bookId}" tidak ditemukan di inventaris.`);
    setPendingDeepLinkBookId(null);
  };

  useEffect(() => {
    if (!pendingDeepLinkBookId) return;
    const match = allBooks.find((b) => b.id === pendingDeepLinkBookId);
    if (match) {
      setSelectedBook(match);
      setPendingDeepLinkBookId(null);
    }
  }, [pendingDeepLinkBookId, allBooks]);

  const memberBooks = useMemo(() => {
    if (!currentUser) return firestoreBooks;
    return firestoreBooks.filter((b) => b.ownerUid === currentUser.uid);
  }, [firestoreBooks, currentUser]);

  const cities = useMemo(
    () => Array.from(new Set(COMMUNITY_NODES.map((n) => n.city))),
    [],
  );

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allBooks.filter((book) => {
      if (modeFilter !== 'semua' && book.mode !== modeFilter) return false;
      if (categoryFilter !== 'Semua' && book.category !== categoryFilter) return false;
      if (cityFilter !== 'Semua' && book.city !== cityFilter) return false;
      if (statusFilter !== 'semua' && book.stockStatus !== statusFilter) return false;
      if (q) {
        const matches =
          book.title.toLowerCase().includes(q) ||
          book.author.toLowerCase().includes(q) ||
          book.isbn.toLowerCase().includes(q) ||
          book.publisher.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [allBooks, modeFilter, categoryFilter, cityFilter, statusFilter, searchQuery]);

  const totalStockUnits = useMemo(
    () =>
      allBooks.reduce((sum, b) => sum + b.stock, 0) +
      COMMUNITY_NODES.reduce((sum, n) => sum + n.catalogCount, 0),
    [allBooks],
  );

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? '' : prev));
    }, 3200);
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      showToast('Berhasil masuk dengan akun Google.');
    } catch {
      showToast('Proses masuk dibatalkan atau terhalang popup.');
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    showToast('Sesi akun telah keluar.');
  };

  const handleCreateBook = async (
    bookInput: Omit<BookItem, 'id' | 'ownerUid' | 'isFromFirestore'>,
  ): Promise<BookItem | void> => {
    if (!currentUser) {
      throw new Error('Anda harus masuk terlebih dahulu.');
    }
    const bookId = makeSafeId('bk');
    const logId = makeSafeId('log');
    const bookRef = doc(db, 'books', bookId);
    const logRef = doc(db, 'books', bookId, 'stockLogs', logId);

    const payload: Record<string, unknown> = {
      isbn: bookInput.isbn,
      title: bookInput.title.slice(0, 180),
      author: bookInput.author.slice(0, 120),
      publisher: bookInput.publisher.slice(0, 120),
      year: bookInput.year,
      pages: bookInput.pages,
      language: bookInput.language.slice(0, 50),
      category: bookInput.category,
      condition: bookInput.condition,
      mode: bookInput.mode,
      stockStatus: bookInput.stockStatus,
      stock: bookInput.stock,
      priceIdr: bookInput.priceIdr,
      fairMarketBenchmarkIdr: bookInput.fairMarketBenchmarkIdr,
      city: bookInput.city,
      communityName: bookInput.communityName,
      ownerUid: currentUser.uid,
      ownerName: bookInput.ownerName.slice(0, 80),
      synopsis: bookInput.synopsis.slice(0, 1200),
      coverImage: bookInput.coverImage.slice(0, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (bookInput.exchangePreference) {
      payload.exchangePreference = bookInput.exchangePreference.slice(0, 300);
    }
    if (bookInput.sourceUrl) {
      payload.sourceUrl = bookInput.sourceUrl.slice(0, 500);
    }

    try {
      const batch = writeBatch(db);
      batch.set(bookRef, payload);
      batch.set(logRef, {
        bookId,
        ownerUid: currentUser.uid,
        previousStock: 0,
        newStock: bookInput.stock,
        previousStatus: 'Tersedia',
        newStatus: bookInput.stockStatus,
        reason: 'Pencatatan inventaris awal via pindai ISBN',
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      showToast(`"${bookInput.title}" tersimpan ke inventaris Firestore.`);
      return {
        ...bookInput,
        id: bookId,
        ownerUid: currentUser.uid,
        isFromFirestore: true,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `books/${bookId}`);
    }
  };

  const handleUpdateBookStock = async (
    book: BookItem,
    newStock: number,
    newStatus: StockStatus,
    reason: string,
  ) => {
    if (!currentUser) return;
    const bookRef = doc(db, 'books', book.id);
    const logId = makeSafeId('log');
    const logRef = doc(db, 'books', book.id, 'stockLogs', logId);

    try {
      const batch = writeBatch(db);
      batch.update(bookRef, {
        stock: newStock,
        stockStatus: newStatus,
        updatedAt: serverTimestamp(),
      });
      batch.set(logRef, {
        bookId: book.id,
        ownerUid: currentUser.uid,
        previousStock: book.stock,
        newStock,
        previousStatus: book.stockStatus,
        newStatus,
        reason: reason.slice(0, 160),
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      showToast(`Stok "${book.title}" diperbarui (${newStock} eks · ${newStatus}).`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `books/${book.id}`);
    }
  };

  const handleAddToCart = (book: BookItem) => {
    setCartItems((prev) => {
      const existing = prev.find((item) => item.book.id === book.id);
      if (existing) {
        if (existing.quantity >= book.stock) return prev;
        return prev.map((item) =>
          item.book.id === book.id
            ? { ...item, quantity: item.quantity + 1 }
            : item,
        );
      }
      return [...prev, { book, quantity: 1 }];
    });
    showToast(`"${book.title}" ditambahkan ke Tas Buku.`);
  };

  const handleUpdateCartQty = (bookId: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) => {
          if (item.book.id !== bookId) return item;
          const next = item.quantity + delta;
          if (next <= 0) return null;
          return { ...item, quantity: Math.min(next, item.book.stock) };
        })
        .filter((x): x is CartItem => x !== null),
    );
  };

  const handleRemoveCartItem = (bookId: string) => {
    setCartItems((prev) => prev.filter((item) => item.book.id !== bookId));
  };

  const handleSubmitCirculation = async (payload: {
    book: BookItem;
    mode: 'tukar' | 'pinjam';
    requesterName: string;
    city: string;
    offeredBookTitle?: string;
    note: string;
  }) => {
    if (!currentUser) {
      throw new Error('Silakan masuk dengan akun Google terlebih dahulu.');
    }

    const requestId = makeSafeId('req');
    const reqRef = doc(db, 'circulationRequests', requestId);
    const data: Record<string, unknown> = {
      bookId: payload.book.id,
      bookTitle: payload.book.title.slice(0, 180),
      bookOwnerUid: payload.book.ownerUid || 'community-node',
      requesterUid: currentUser.uid,
      requesterName: payload.requesterName.slice(0, 80),
      mode: payload.mode,
      city: payload.city.slice(0, 60),
      note: payload.note.slice(0, 400),
      status: 'Menunggu',
      returnStatus: 'Belum Diambil',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (payload.offeredBookTitle) {
      data.offeredBookTitle = payload.offeredBookTitle.slice(0, 180);
    }

    if (!payload.book.isFromFirestore) {
      // Seed catalog item: keep request in local session list seamlessly
      setSessionReqs((prev) => [
        {
          id: requestId,
          bookId: payload.book.id,
          bookTitle: payload.book.title,
          bookOwnerUid: payload.book.ownerUid,
          requesterUid: currentUser.uid,
          requesterName: payload.requesterName,
          mode: payload.mode,
          city: payload.city,
          note: payload.note,
          offeredBookTitle: payload.offeredBookTitle,
          status: 'Menunggu',
          returnStatus: 'Belum Diambil',
          createdAt: new Date().toISOString(),
          isFromFirestore: false,
        },
        ...prev,
      ]);
      showToast('Pengajuan sirkulasi telah dicatat ke riwayat.');
      return;
    }

    try {
      await setDoc(reqRef, data);
      showToast('Pengajuan sirkulasi tersimpan di Firestore.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `circulationRequests/${requestId}`);
    }
  };

  const handleUpdateCirculationStatus = async (
    req: CirculationRequest,
    updates: {
      status: CirculationRequest['status'];
      returnStatus: ReturnStatus;
      dueDateLabel?: string;
      returnedAtLabel?: string;
    },
  ) => {
    if (!req.isFromFirestore) {
      setSessionReqs((prev) =>
        prev.map((item) =>
          item.id === req.id
            ? {
                ...item,
                status: updates.status,
                returnStatus: updates.returnStatus,
                dueDateLabel: updates.dueDateLabel ?? item.dueDateLabel,
                returnedAtLabel: updates.returnedAtLabel ?? item.returnedAtLabel,
              }
            : item,
        ),
      );
      showToast(`Status sirkulasi "${req.bookTitle}" diperbarui.`);
      return;
    }

    const reqRef = doc(db, 'circulationRequests', req.id);
    const payload: Record<string, unknown> = {
      status: updates.status,
      returnStatus: updates.returnStatus,
      updatedAt: serverTimestamp(),
    };
    if (updates.dueDateLabel) {
      payload.dueDateLabel = updates.dueDateLabel.slice(0, 40);
    }
    if (updates.returnedAtLabel) {
      payload.returnedAtLabel = updates.returnedAtLabel.slice(0, 40);
    }

    try {
      await updateDoc(reqRef, payload);
      showToast(`Status sirkulasi "${req.bookTitle}" diperbarui.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `circulationRequests/${req.id}`);
    }
  };

  const handleCheckout = async (payload: {
    buyerName: string;
    phone: string;
    deliveryMethod: 'simpul' | 'kurir' | 'ekspedisi';
    paymentMethod: 'qris' | 'transfer' | 'cod';
    totalIdr: number;
  }): Promise<OrderReceipt> => {
    if (!currentUser) {
      throw new Error('Silakan masuk dengan akun Google terlebih dahulu.');
    }

    const orderId = makeSafeId('ord');
    const orderNumber = `PA-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const itemCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
    const itemTitles = cartItems.slice(0, 20).map((item) => item.book.title.slice(0, 180));

    try {
      const batch = writeBatch(db);
      const orderRef = doc(db, 'orders', orderId);
      batch.set(orderRef, {
        orderNumber,
        buyerUid: currentUser.uid,
        buyerName: payload.buyerName.slice(0, 80),
        deliveryMethod: payload.deliveryMethod,
        paymentMethod: payload.paymentMethod,
        totalIdr: payload.totalIdr,
        itemCount,
        itemTitles,
        status: 'Menunggu',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Store buyer phone safely in PII-isolated subcollection
      if (currentUser.email) {
        const privateRef = doc(db, 'users', currentUser.uid, 'private', 'info');
        batch.set(
          privateRef,
          {
            uid: currentUser.uid,
            email: currentUser.email,
            phone: payload.phone.slice(0, 30),
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
      }

      await batch.commit();
      setCartItems([]);
      return {
        orderNumber,
        buyerName: payload.buyerName,
        phone: payload.phone,
        deliveryMethod: payload.deliveryMethod,
        paymentMethod: payload.paymentMethod,
        totalIdr: payload.totalIdr,
        itemCount,
        itemTitles,
        createdAt: new Date().toISOString(),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
    }
  };

  const cartTotalCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F6F1] text-[#1C1A17]">
      <Navbar
        cartCount={cartTotalCount}
        onOpenCart={() => setIsCartOpen(true)}
      />

      <main className="flex-1">
        <HeroSection
          totalTitles={allBooks.length + 1471}
          totalStockUnits={totalStockUnits}
          activeNodeCount={COMMUNITY_NODES.length}
        />

        <CatalogSection
          books={filteredBooks}
          catalogSource={catalogSource}
          onCatalogSourceChange={setCatalogSource}
          onImportOpenLibraryBook={(book) => {
            setPrefillBook({ data: book, nonce: Date.now() });
            showToast(`"${book.title}" disiapkan di formulir Inventaris.`);
            document.getElementById('inventaris')?.scrollIntoView({ behavior: 'smooth' });
          }}
          modeFilter={modeFilter}
          onModeFilterChange={setModeFilter}
          categoryFilter={categoryFilter}
          onCategoryFilterChange={setCategoryFilter}
          cityFilter={cityFilter}
          onCityFilterChange={setCityFilter}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
          cities={cities}
          onSelectBook={(book) => openBookDetail(book)}
          onQuickAddToCart={handleAddToCart}
        />

        <InventoryManagerSection
          currentUser={currentUser}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          memberBooks={memberBooks}
          allInventoryBooks={allBooks}
          onCreateBook={handleCreateBook}
          onUpdateBookStock={handleUpdateBookStock}
          onOpenQr={(book) => setQrModalBook(book)}
          onScanBookQr={(bookId) => {
            openBookById(bookId);
          }}
          prefillBook={prefillBook}
        />

        <CirculationHistorySection
          currentUser={currentUser}
          onSignIn={handleSignIn}
          requests={circulationRequests}
          onUpdateStatus={handleUpdateCirculationStatus}
        />

        <LibrarianAssistantSection books={allBooks} />

        <DatabaseSchemaSection books={allBooks} />

        <CommunityNodesSection
          nodes={COMMUNITY_NODES}
          selectedCity={cityFilter}
          onSelectCity={setCityFilter}
        />
      </main>

      <footer className="border-t border-[#E2DDD2] bg-[#F8F6F1]">
        <div className="max-w-[1200px] mx-auto px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#5C564E]">
          <p>© {new Date().getFullYear()} Pustaka Aksara · Ekosistem Pustaka Data Komunitas Indonesia</p>
          <div className="flex flex-wrap items-center gap-6">
            <a href="#katalog" className="hover:text-[#1C1A17]">
              Katalog
            </a>
            <a href="#inventaris" className="hover:text-[#1C1A17]">
              Pindai ISBN
            </a>
            <a href="#sirkulasi" className="hover:text-[#1C1A17]">
              Sirkulasi
            </a>
            <a href="#pustakawan-ai" className="hover:text-[#1C1A17]">
              Pustakawan AI
            </a>
            <a href="#basis-data" className="hover:text-[#1C1A17]">
              Basis Data
            </a>
            <a href="#simpul" className="hover:text-[#1C1A17]">
              Simpul Kota
            </a>
          </div>
        </div>
      </footer>

      <BookDetailModal
        book={selectedBook}
        onClose={closeBookDetail}
        onAddToCart={handleAddToCart}
        onOpenQr={(book) => {
          closeBookDetail();
          setQrModalBook(book);
        }}
        onSubmitCirculation={handleSubmitCirculation}
        currentUserDisplayName={currentUser?.displayName || undefined}
        isSignedIn={Boolean(currentUser)}
        onRequestSignIn={handleSignIn}
      />

      <BookQrModal
        book={qrModalBook}
        onClose={() => setQrModalBook(null)}
        onOpenDetail={(book) => openBookDetail(book)}
      />

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cartItems={cartItems}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onCheckout={handleCheckout}
        circulationRequests={circulationRequests}
        isSignedIn={Boolean(currentUser)}
        defaultBuyerName={currentUser?.displayName || undefined}
        onRequestSignIn={handleSignIn}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-40 px-4 py-3 rounded-lg bg-[#1C1A17] text-[#F8F6F1] text-xs font-medium shadow-md max-w-sm"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
