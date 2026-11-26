import { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { ArrowLeftRight, BookOpenCheck, CheckCircle2, Clock, RotateCcw, XCircle } from 'lucide-react';
import { CirculationRequest, ReturnStatus } from '../types';

interface CirculationHistorySectionProps {
  currentUser: User | null;
  onSignIn: () => Promise<void>;
  requests: CirculationRequest[];
  onUpdateStatus: (
    request: CirculationRequest,
    updates: {
      status: CirculationRequest['status'];
      returnStatus: ReturnStatus;
      dueDateLabel?: string;
      returnedAtLabel?: string;
    },
  ) => Promise<void>;
}

type HistoryTab = 'semua' | 'dipinjam' | 'tukar' | 'pengembalian';
type RoleFilter = 'semua' | 'pemohon' | 'pemilik';

function formatShortDate(isoOrDate: string): string {
  const parsed = new Date(isoOrDate);
  if (Number.isNaN(parsed.getTime())) return isoOrDate;
  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function CirculationHistorySection({
  currentUser,
  onSignIn,
  requests,
  onUpdateStatus,
}: CirculationHistorySectionProps) {
  const [activeTab, setActiveTab] = useState<HistoryTab>('semua');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('semua');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string>('');

  const metrics = useMemo(() => {
    const activeLoans = requests.filter(
      (r) =>
        r.mode === 'pinjam' &&
        (r.returnStatus === 'Sedang Dipinjam' ||
          r.returnStatus === 'Menunggu Verifikasi Kembali'),
    ).length;
    const pendingSwaps = requests.filter(
      (r) =>
        r.mode === 'tukar' &&
        (r.status === 'Menunggu' || r.status === 'Disetujui'),
    ).length;
    const awaitingReturn = requests.filter(
      (r) => r.returnStatus === 'Menunggu Verifikasi Kembali',
    ).length;
    const completedReturns = requests.filter(
      (r) => r.returnStatus === 'Sudah Dikembalikan' || r.status === 'Selesai',
    ).length;

    return { activeLoans, pendingSwaps, awaitingReturn, completedReturns };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    return requests.filter((req) => {
      if (roleFilter === 'pemohon' && currentUser && req.requesterUid !== currentUser.uid) {
        return false;
      }
      if (roleFilter === 'pemilik' && currentUser && req.bookOwnerUid !== currentUser.uid) {
        return false;
      }

      if (activeTab === 'dipinjam') {
        return (
          req.mode === 'pinjam' &&
          req.status !== 'Ditolak' &&
          req.returnStatus !== 'Sudah Dikembalikan'
        );
      }
      if (activeTab === 'tukar') {
        return req.mode === 'tukar';
      }
      if (activeTab === 'pengembalian') {
        return (
          req.mode === 'pinjam' ||
          req.returnStatus === 'Menunggu Verifikasi Kembali' ||
          req.returnStatus === 'Sudah Dikembalikan'
        );
      }
      return true;
    });
  }, [requests, activeTab, roleFilter, currentUser]);

  const runUpdate = async (
    req: CirculationRequest,
    updates: {
      status: CirculationRequest['status'];
      returnStatus: ReturnStatus;
      dueDateLabel?: string;
      returnedAtLabel?: string;
    },
  ) => {
    setActionError('');
    setUpdatingId(req.id);
    try {
      await onUpdateStatus(req, updates);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Gagal memperbarui status sirkulasi.',
      );
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <section id="sirkulasi" className="border-t border-[#E2DDD2] bg-white">
      <div className="max-w-[1200px] mx-auto px-6 py-16 space-y-8">
        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium tracking-wide text-[#9A6B2F]">
              Riwayat Transaksi Sirkulasi Anggota
            </p>
            <h2 className="font-display text-3xl font-semibold text-[#1C1A17]">
              Pantau pinjaman aktif, pengajuan tukar baca, dan status pengembalian
            </h2>
            <p className="text-sm text-[#5C564E] leading-relaxed">
              Kelola seluruh siklus sirkulasi buku non-tunai Anda—mulai dari tenggat
              peminjaman 14 hari, persetujuan tukar baca antaranggota, hingga verifikasi
              pengembalian buku di simpul komunitas.
            </p>
          </div>

          {!currentUser && (
            <div className="p-4 rounded-xl border border-[#E2DDD2] bg-[#F8F6F1] flex items-center justify-between gap-4 shrink-0">
              <div className="text-xs">
                <p className="font-semibold text-[#1C1A17]">Riwayat Tersinkronisasi Akun</p>
                <p className="text-[#5C564E]">Masuk untuk melihat pinjaman &amp; tukar Anda</p>
              </div>
              <button
                type="button"
                onClick={onSignIn}
                className="px-4 py-2 text-xs font-medium bg-[#1B4332] text-[#F8F6F1] rounded-lg hover:bg-[#143326] transition-colors cursor-pointer whitespace-nowrap"
              >
                Masuk dengan Google
              </button>
            </div>
          )}
        </div>

        {/* 4-column Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 p-6 rounded-xl border border-[#E2DDD2] bg-[#F8F6F1]">
          <div>
            <p className="text-xs text-[#5C564E]">Sedang Dipinjam</p>
            <p className="font-mono-tabular text-2xl font-medium text-[#1C1A17] mt-1">
              {metrics.activeLoans} Buku
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5C564E]">Proses Pengajuan Tukar</p>
            <p className="font-mono-tabular text-2xl font-medium text-[#1C1A17] mt-1">
              {metrics.pendingSwaps} Transaksi
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5C564E]">Verifikasi Pengembalian</p>
            <p className="font-mono-tabular text-2xl font-medium text-[#9A6B2F] mt-1">
              {metrics.awaitingReturn} Menunggu
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5C564E]">Selesai &amp; Dikembalikan</p>
            <p className="font-mono-tabular text-2xl font-medium text-[#1B4332] mt-1">
              {metrics.completedReturns} Selesai
            </p>
          </div>
        </div>

        {/* Controls Bar: Segmented View Tabs + Role Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="Filter riwayat sirkulasi"
            className="inline-flex items-center gap-1 p-1 bg-[#EFECE4] rounded-lg self-start overflow-x-auto max-w-full"
          >
            {(
              [
                { id: 'semua', label: 'Semua Sirkulasi' },
                { id: 'dipinjam', label: 'Buku Sedang Dipinjam' },
                { id: 'tukar', label: 'Pengajuan Tukar Baca' },
                { id: 'pengembalian', label: 'Status Pengembalian' },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-[#1C1A17] shadow-xs'
                      : 'text-[#5C564E] hover:text-[#1C1A17]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as RoleFilter)}
            aria-label="Filter peran anggota dalam transaksi"
            className="h-10 px-3.5 text-xs bg-white border border-[#E2DDD2] rounded-lg text-[#1C1A17] focus:outline-none focus:border-[#1B4332]"
          >
            <option value="semua">Semua Peran (Pemohon &amp; Pemilik)</option>
            <option value="pemohon">Sebagai Peminjam / Pemohon</option>
            <option value="pemilik">Sebagai Pemilik Buku</option>
          </select>
        </div>

        {actionError && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
            {actionError}
          </p>
        )}

        {/* Circulation Records List */}
        {filteredRequests.length === 0 ? (
          <div className="p-10 rounded-xl border border-[#E2DDD2] bg-[#F8F6F1] text-center space-y-3">
            <p className="font-display text-xl text-[#1C1A17]">
              Belum ada catatan sirkulasi pada kategori ini
            </p>
            <p className="text-xs text-[#5C564E] max-w-md mx-auto leading-relaxed">
              Pilih buku bertanda <strong>Tukar Baca</strong> atau{' '}
              <strong>Pinjam 14 Hari</strong> di Katalog untuk mengajukan sirkulasi baru dan
              melacak status pengembaliannya di sini.
            </p>
            <div className="pt-2">
              <a
                href="#katalog"
                className="inline-block px-4 py-2 text-xs font-medium bg-[#1B4332] text-[#F8F6F1] rounded-lg hover:bg-[#143326] transition-colors"
              >
                Lihat Buku Tukar &amp; Pinjam
              </a>
            </div>
          </div>
        ) : (
          <div className="border border-[#E2DDD2] rounded-xl overflow-hidden divide-y divide-[#EFECE4] bg-white">
            {filteredRequests.map((req) => {
              const isOwner = Boolean(currentUser) && req.bookOwnerUid === currentUser?.uid;
              const isRequester = Boolean(currentUser) && req.requesterUid === currentUser?.uid;
              const isBusy = updatingId === req.id;

              const statusIcon =
                req.status === 'Selesai' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1B4332]" aria-hidden="true" />
                ) : req.status === 'Ditolak' ? (
                  <XCircle className="w-3.5 h-3.5 text-red-700" aria-hidden="true" />
                ) : req.status === 'Disetujui' ? (
                  <BookOpenCheck className="w-3.5 h-3.5 text-[#1B4332]" aria-hidden="true" />
                ) : (
                  <Clock className="w-3.5 h-3.5 text-[#9A6B2F]" aria-hidden="true" />
                );

              return (
                <article
                  key={req.id}
                  className="p-5 lg:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 hover:bg-[#F8F6F1]/50 transition-colors"
                >
                  <div className="space-y-2 min-w-0 flex-1">
                    {/* Unboxed inline metadata */}
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C564E]">
                      <span className="font-medium text-[#1C1A17] inline-flex items-center gap-1.5">
                        {req.mode === 'tukar' ? (
                          <ArrowLeftRight className="w-3.5 h-3.5 text-[#1B4332]" aria-hidden="true" />
                        ) : (
                          <RotateCcw className="w-3.5 h-3.5 text-[#9A6B2F]" aria-hidden="true" />
                        )}
                        {req.mode === 'tukar' ? 'Pengajuan Tukar Baca' : 'Pinjam Komunitas'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Simpul {req.city}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {isOwner ? `Pemohon: ${req.requesterName}` : `Pemohon: ${req.requesterName}`}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        Diajukan {formatShortDate(req.createdAt)}
                      </span>
                    </div>

                    <h3 className="text-base font-semibold text-[#1C1A17] leading-snug">
                      {req.bookTitle}
                    </h3>

                    {req.offeredBookTitle && (
                      <p className="text-xs text-[#1B4332]">
                        Buku penukar ditawarkan: <strong>{req.offeredBookTitle}</strong>
                      </p>
                    )}

                    {req.note && (
                      <p className="text-xs text-[#5C564E] line-clamp-2">{req.note}</p>
                    )}
                  </div>

                  {/* Status & Return State Column */}
                  <div className="flex flex-col sm:flex-row lg:items-center gap-4 lg:gap-6 shrink-0">
                    <div className="grid grid-cols-2 sm:flex sm:items-center gap-4 sm:gap-6 text-xs">
                      <div>
                        <span className="text-[#5C564E] block">Status Pengajuan</span>
                        <span className="mt-0.5 inline-flex items-center gap-1.5 font-medium text-[#1C1A17]">
                          {statusIcon}
                          <span>{req.status}</span>
                        </span>
                      </div>

                      <div>
                        <span className="text-[#5C564E] block">Status Pengembalian</span>
                        <span
                          className={`mt-0.5 block font-medium ${
                            req.returnStatus === 'Sudah Dikembalikan'
                              ? 'text-[#1B4332]'
                              : req.returnStatus === 'Menunggu Verifikasi Kembali' ||
                                  req.returnStatus === 'Sedang Dipinjam'
                                ? 'text-[#9A6B2F]'
                                : 'text-[#5C564E]'
                          }`}
                        >
                          {req.returnStatus}
                        </span>
                      </div>

                      {req.dueDateLabel && (
                        <div>
                          <span className="text-[#5C564E] block">Batas Kembali</span>
                          <span className="mt-0.5 block font-mono-tabular font-medium text-[#1C1A17]">
                            {formatShortDate(req.dueDateLabel)}
                          </span>
                        </div>
                      )}

                      {req.returnedAtLabel && (
                        <div>
                          <span className="text-[#5C564E] block">Tgl Dikembalikan</span>
                          <span className="mt-0.5 block font-mono-tabular font-medium text-[#1B4332]">
                            {formatShortDate(req.returnedAtLabel)}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Role-based interactive transitions */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {isOwner && req.status === 'Menunggu' && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              runUpdate(req, {
                                status: 'Disetujui',
                                returnStatus:
                                  req.mode === 'pinjam'
                                    ? 'Sedang Dipinjam'
                                    : 'Belum Diambil',
                                dueDateLabel:
                                  req.mode === 'pinjam' ? addDaysIso(14) : undefined,
                              })
                            }
                            className="px-3.5 py-2 text-xs font-medium bg-[#1B4332] text-[#F8F6F1] rounded-lg hover:bg-[#143326] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Setujui
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              runUpdate(req, {
                                status: 'Ditolak',
                                returnStatus: 'Tidak Berlaku',
                              })
                            }
                            className="px-3.5 py-2 text-xs font-medium border border-[#CFC8B8] text-[#1C1A17] rounded-lg hover:bg-[#EFECE4] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Tolak
                          </button>
                        </>
                      )}

                      {isRequester &&
                        req.mode === 'pinjam' &&
                        req.status === 'Disetujui' &&
                        req.returnStatus === 'Sedang Dipinjam' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              runUpdate(req, {
                                status: 'Disetujui',
                                returnStatus: 'Menunggu Verifikasi Kembali',
                              })
                            }
                            className="px-3.5 py-2 text-xs font-medium bg-[#1B4332] text-[#F8F6F1] rounded-lg hover:bg-[#143326] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Ajukan Pengembalian
                          </button>
                        )}

                      {isOwner && req.status === 'Disetujui' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            runUpdate(req, {
                              status: 'Selesai',
                              returnStatus: 'Sudah Dikembalikan',
                              returnedAtLabel: todayIso(),
                            })
                          }
                          className="px-3.5 py-2 text-xs font-medium bg-[#1B4332] text-[#F8F6F1] rounded-lg hover:bg-[#143326] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {req.mode === 'pinjam'
                            ? 'Konfirmasi Kembali'
                            : 'Selesaikan Tukar'}
                        </button>
                      )}

                      {isRequester && req.status === 'Menunggu' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            runUpdate(req, {
                              status: 'Ditolak',
                              returnStatus: 'Tidak Berlaku',
                            })
                          }
                          className="px-3.5 py-2 text-xs font-medium border border-[#CFC8B8] text-[#1C1A17] rounded-lg hover:bg-[#EFECE4] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Batalkan
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
