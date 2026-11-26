import { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Globe, Loader2, RotateCcw, Send, Zap } from 'lucide-react';
import { FORMAT_RUPIAH } from '../data/pustakaData';
import { AssistantMessage, AssistantMode, BookItem } from '../types';
import { AudioTranscribeControl } from './AudioTranscribeControl';

interface LibrarianAssistantSectionProps {
  books: BookItem[];
}

const STARTER_PROMPTS = [
  'Rekomendasikan bacaan sejarah maritim & sastra Nusantara dari katalog aktif',
  'Cek informasi terbaru tentang buku What Could Possibly Go Right? oleh Danny Meyer',
  'Bagaimana patokan harga wajar dan etika tukar baca buku bekas di komunitas?',
];

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function createInitialMessages(): AssistantMessage[] {
  return [
    {
      id: 'welcome-msg',
      role: 'model',
      text: 'Halo, saya Pustakawan Aksara. Tanyakan rekomendasi bacaan, verifikasi edisi dan ISBN terkini lewat penelusuran Google Search, atau rekam pertanyaan Anda langsung dengan mikrofon.',
      modelUsed: 'gemini-4-hydrogen',
      timestampLabel: nowTimeLabel(),
    },
  ];
}

export function LibrarianAssistantSection({ books }: LibrarianAssistantSectionProps) {
  const [messages, setMessages] = useState<AssistantMessage[]>(createInitialMessages);
  const [inputText, setInputText] = useState('');
  const [mode, setMode] = useState<AssistantMode>('riset');
  const [useSearchGrounding, setUseSearchGrounding] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [wasVoiceInput, setWasVoiceInput] = useState(false);

  const threadEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, isSending]);

  const catalogSummary = useMemo(() => {
    return books
      .slice(0, 12)
      .map(
        (b) =>
          `- ${b.title} (${b.author}, ${b.year}) | ${b.category} | Mode: ${b.mode} | Kota: ${b.city} | Harga: ${
            b.mode === 'beli' ? FORMAT_RUPIAH(b.priceIdr) : FORMAT_RUPIAH(b.fairMarketBenchmarkIdr)
          } | Stok: ${b.stock} (${b.stockStatus})`,
      )
      .join('\n');
  }, [books]);

  const sendMessage = async (overrideText?: string) => {
    const textToSend = (overrideText ?? inputText).trim();
    if (!textToSend || isSending) return;

    setErrorMsg('');
    const userMessage: AssistantMessage = {
      id: `usr-${Date.now()}`,
      role: 'user',
      text: textToSend,
      timestampLabel: nowTimeLabel(),
      isTranscribedVoice: !overrideText && wasVoiceInput,
    };

    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    if (!overrideText) {
      setInputText('');
      setWasVoiceInput(false);
    }
    setIsSending(true);

    try {
      const apiMessages = nextMessages
        .filter((m) => m.id !== 'welcome-msg')
        .map((m) => ({ role: m.role, text: m.text }));

      const res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: apiMessages,
          mode,
          useSearchGrounding: mode === 'riset' ? useSearchGrounding : false,
          catalogSummary,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Gagal mendapatkan tanggapan dari Pustakawan AI.');
        return;
      }

      const modelMessage: AssistantMessage = {
        id: `mdl-${Date.now()}`,
        role: 'model',
        text: String(data.reply || ''),
        modelUsed: String(data.modelUsed || 'gemini-3.1-flash-lite'),
        sources: Array.isArray(data.sources) ? data.sources : [],
        searchFallbackNotice:
          typeof data.searchFallbackNotice === 'string' ? data.searchFallbackNotice : undefined,
        timestampLabel: nowTimeLabel(),
      };
      setMessages((prev) => [...prev, modelMessage]);
    } catch {
      setErrorMsg('Gagal menghubungi server Pustakawan AI. Periksa koneksi Anda.');
    } finally {
      setIsSending(false);
    }
  };

  const handleReset = () => {
    setMessages(createInitialMessages());
    setErrorMsg('');
    setInputText('');
    setWasVoiceInput(false);
  };

  return (
    <section id="pustakawan-ai" className="border-t border-[#E2DDD2] bg-[#F8F6F1]">
      <div className="max-w-[1200px] mx-auto px-6 py-16 space-y-8">
        {/* Section Heading */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium tracking-wide text-[#9A6B2F]">
              Kurator Literasi &amp; Riset Bibliografi
            </p>
            <h2 className="font-display text-3xl font-semibold text-[#1C1A17]">
              Tanya Pustakawan Aksara dengan penelusuran &amp; suara
            </h2>
            <p className="text-sm text-[#5C564E] leading-relaxed">
              Diskusikan rekomendasi buku lintas genre, verifikasi informasi terbitan terbaru lewat
              Google Search Grounding, atau diktekan pertanyaan Anda langsung menggunakan mikrofon.
            </p>
          </div>

          {/* Mode & Grounding Segmented Controls */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div
              role="group"
              aria-label="Mode respons asisten"
              className="inline-flex p-1 rounded-lg bg-[#EFECE4] border border-[#E2DDD2]"
            >
              <button
                type="button"
                onClick={() => setMode('riset')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  mode === 'riset'
                    ? 'bg-white text-[#1C1A17] shadow-xs'
                    : 'text-[#5C564E] hover:text-[#1C1A17]'
                }`}
              >
                <Globe className="w-3.5 h-3.5 text-[#1B4332]" />
                <span>Riset &amp; Search</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('cepat')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  mode === 'cepat'
                    ? 'bg-white text-[#1C1A17] shadow-xs'
                    : 'text-[#5C564E] hover:text-[#1C1A17]'
                }`}
              >
                <Zap className="w-3.5 h-3.5 text-[#9A6B2F]" />
                <span>Respon Cepat</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="px-3 py-2 text-xs font-medium border border-[#CFC8B8] bg-white text-[#1C1A17] rounded-lg hover:bg-[#EFECE4] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Percakapan Baru</span>
            </button>
          </div>
        </div>

        {/* Main Chat Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Context, Quick Prompts & Grounding Controls */}
          <div className="lg:col-span-4 space-y-5 p-6 rounded-xl border border-[#E2DDD2] bg-white">
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-[#1C1A17]">
                Topik &amp; Sumber Penelusuran
              </h3>
              <p className="text-xs text-[#5C564E] leading-relaxed">
                Asisten membaca konteks katalog komunitas aktif ({books.length} judul terindeks)
                dan dapat memadukan data Google Search secara langsung.
              </p>
            </div>

            {mode === 'riset' && (
              <label className="flex items-start gap-3 p-3.5 rounded-lg border border-[#E2DDD2] bg-[#F8F6F1] cursor-pointer">
                <input
                  type="checkbox"
                  checked={useSearchGrounding}
                  onChange={(e) => setUseSearchGrounding(e.target.checked)}
                  className="mt-0.5 accent-[#1B4332]"
                />
                <span className="text-xs leading-relaxed text-[#1C1A17]">
                  <strong className="block font-semibold">Aktifkan Google Search Grounding</strong>
                  <span className="text-[#5C564E]">
                    Menyertakan tautan sumber web terverifikasi untuk informasi buku dan edisi terbaru.
                  </span>
                </span>
              </label>
            )}

            <div className="space-y-2 pt-2 border-t border-[#E2DDD2]">
              <p className="text-xs font-medium text-[#5C564E]">Contoh Pertanyaan:</p>
              <div className="space-y-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={isSending}
                    onClick={() => sendMessage(prompt)}
                    className="w-full text-left p-3 rounded-lg border border-[#E2DDD2] bg-[#F8F6F1] text-xs text-[#1C1A17] hover:bg-[#EFECE4] disabled:opacity-50 transition-colors leading-relaxed cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Multi-Turn Scrollable Thread + Voice & Text Composer */}
          <div className="lg:col-span-8 rounded-xl border border-[#E2DDD2] bg-white flex flex-col overflow-hidden">
            {/* Scrollable Thread */}
            <div
              aria-live="polite"
              className="h-[420px] overflow-y-auto p-6 space-y-5 bg-white"
            >
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center gap-2 text-xs text-[#5C564E] mb-1.5">
                    <span className="font-medium text-[#1C1A17]">
                      {msg.role === 'user' ? 'Anda' : 'Pustakawan Aksara'}
                    </span>
                    {msg.isTranscribedVoice && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Transkripsi Suara</span>
                      </>
                    )}
                    {msg.modelUsed && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">{msg.modelUsed}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{msg.timestampLabel}</span>
                  </div>

                  <div
                    className={`max-w-[88%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-[#1B4332] text-[#F8F6F1]'
                        : 'bg-[#F8F6F1] border border-[#E2DDD2] text-[#1C1A17]'
                    }`}
                  >
                    {msg.text}
                  </div>

                  {msg.searchFallbackNotice && (
                    <p className="mt-1.5 max-w-[88%] text-xs text-[#9A6B2F]">
                      {msg.searchFallbackNotice}
                    </p>
                  )}

                  {msg.sources && msg.sources.length > 0 && (
                    <div className="mt-2.5 max-w-[88%] space-y-1.5">
                      <p className="text-xs font-medium text-[#5C564E]">
                        Sumber Penelusuran Google:
                      </p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1">
                        {msg.sources.map((src) => (
                          <a
                            key={src.uri}
                            href={src.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-[#1B4332] hover:underline underline-offset-4"
                          >
                            <span className="truncate max-w-[240px]">{src.title}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {isSending && (
                <div className="flex items-center gap-2 text-xs text-[#5C564E]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#1B4332]" />
                  <span>
                    {mode === 'riset' && useSearchGrounding
                      ? 'Menelusuri referensi & menyusun jawaban...'
                      : 'Menyusun tanggapan...'}
                  </span>
                </div>
              )}

              <div ref={threadEndRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className="p-4 sm:p-5 border-t border-[#E2DDD2] bg-[#F8F6F1] space-y-3"
            >
              {errorMsg && <p className="text-xs text-red-700">{errorMsg}</p>}

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => {
                    setInputText(e.target.value);
                    if (wasVoiceInput && e.target.value === '') setWasVoiceInput(false);
                  }}
                  placeholder="Tulis pertanyaan tentang buku, ISBN, harga wajar, atau gunakan suara..."
                  aria-label="Pertanyaan untuk Pustakawan Aksara"
                  className="flex-1 h-11 px-3.5 text-sm bg-white border border-[#E2DDD2] rounded-lg text-[#1C1A17] focus:outline-none focus:border-[#1B4332]"
                />
                <button
                  type="submit"
                  disabled={isSending || !inputText.trim()}
                  className="px-5 h-11 text-xs font-medium bg-[#1B4332] text-[#F8F6F1] rounded-lg hover:bg-[#143326] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Kirim</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <AudioTranscribeControl
                  allowFileUpload
                  contextHint="pertanyaan katalog buku atau nomor ISBN"
                  onTranscript={(transcript) => {
                    setInputText((prev) => (prev ? `${prev} ${transcript}` : transcript));
                    setWasVoiceInput(true);
                  }}
                />
                <span className="text-xs text-[#5C564E] font-mono-tabular">
                  {mode === 'cepat' && !useSearchGrounding
                    ? 'gemini-3.1-flash-lite'
                    : 'gemini-4-hydrogen'}
                  {' · '}
                  gemini-3.5-transcribe
                </span>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
