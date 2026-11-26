import { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Square, Upload } from 'lucide-react';

interface AudioTranscribeControlProps {
  onTranscript: (text: string) => void;
  contextHint?: string;
  allowFileUpload?: boolean;
  compact?: boolean;
}

function formatSeconds(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIndex = result.indexOf(',');
      if (commaIndex === -1) {
        reject(new Error('Gagal membaca berkas audio.'));
        return;
      }
      resolve(result.slice(commaIndex + 1));
    };
    reader.onerror = () => reject(new Error('Gagal memproses audio.'));
    reader.readAsDataURL(blob);
  });
}

export function AudioTranscribeControl({
  onTranscript,
  contextHint,
  allowFileUpload = false,
  compact = false,
}: AudioTranscribeControlProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const cleanupRecording = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
  };

  useEffect(() => {
    return () => {
      cleanupRecording();
    };
  }, []);

  const submitAudioBlob = async (blob: Blob, mimeType: string) => {
    setErrorMsg('');
    if (blob.size < 256) {
      setErrorMsg('Rekaman terlalu singkat. Coba ucapkan kalimat lebih jelas.');
      return;
    }
    if (blob.size > 9_500_000) {
      setErrorMsg('Ukuran berkas audio melebihi batas 9,5 MB.');
      return;
    }

    setIsTranscribing(true);
    try {
      const audioBase64 = await blobToBase64(blob);
      const res = await fetch('/api/transcribe-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64,
          mimeType,
          contextHint,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.transcript) {
        setErrorMsg(data.error || 'Gagal mentranskripsikan suara.');
        return;
      }
      onTranscript(String(data.transcript));
    } catch {
      setErrorMsg('Tidak dapat terhubung ke layanan transkripsi suara.');
    } finally {
      setIsTranscribing(false);
    }
  };

  const startRecording = async () => {
    setErrorMsg('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMsg('Peramban tidak mendukung perekaman mikrofon. Gunakan unggah berkas audio.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      const supportedType = preferredTypes.find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = supportedType
        ? new MediaRecorder(stream, { mimeType: supportedType })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const mime = recorder.mimeType || supportedType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mime });
        cleanupRecording();
        setIsRecording(false);
        setElapsedSec(0);
        submitAudioBlob(blob, mime);
      };

      recorder.start(250);
      setIsRecording(true);
      setElapsedSec(0);
      timerRef.current = window.setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);
    } catch {
      cleanupRecording();
      setErrorMsg('Izin mikrofon ditolak atau perangkat audio tidak tersedia.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      cleanupRecording();
      setIsRecording(false);
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const mime = file.type || 'audio/mp3';
    submitAudioBlob(file, mime);
  };

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        {!isRecording ? (
          <button
            type="button"
            disabled={isTranscribing}
            onClick={startRecording}
            className={`${
              compact ? 'px-3 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'
            } font-medium border border-[#CFC8B8] bg-white text-[#1C1A17] rounded-lg hover:bg-[#EFECE4] disabled:opacity-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer`}
          >
            {isTranscribing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1B4332]" />
            ) : (
              <Mic className="w-3.5 h-3.5 text-[#1B4332]" />
            )}
            <span>{isTranscribing ? 'Mentranskripsikan...' : compact ? 'Dikte Suara' : 'Rekam Suara'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={stopRecording}
            className={`${
              compact ? 'px-3 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'
            } font-medium bg-[#1C1A17] text-[#F8F6F1] rounded-lg hover:bg-[#332F2A] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer`}
          >
            <Square className="w-3 h-3 fill-current" />
            <span>Selesai Rekam</span>
            <span className="font-mono-tabular text-[#E2DDD2]">{formatSeconds(elapsedSec)}</span>
          </button>
        )}

        {allowFileUpload && !isRecording && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Unggah berkas audio untuk transkripsi"
            />
            <button
              type="button"
              disabled={isTranscribing}
              onClick={() => fileInputRef.current?.click()}
              className="px-3.5 py-2 text-xs font-medium border border-[#E2DDD2] bg-[#F8F6F1] text-[#5C564E] rounded-lg hover:text-[#1C1A17] hover:bg-[#EFECE4] disabled:opacity-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Unggah Audio</span>
            </button>
          </>
        )}
      </div>

      {errorMsg && <p className="text-xs text-red-700">{errorMsg}</p>}
    </div>
  );
}
