import QRCode from 'qrcode';

export function getBookDetailUrl(bookId: string): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://pustaka-aksara.komunitas';
  return `${origin}/?buku=${encodeURIComponent(bookId)}#katalog`;
}

export function extractBookIdFromQrPayload(rawValue: string): string | null {
  const trimmed = rawValue.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    const paramId = parsed.searchParams.get('buku');
    if (paramId && /^[a-zA-Z0-9_\-]{2,128}$/.test(paramId)) {
      return paramId;
    }
  } catch {
    // Not a full URL; check query-style or direct ID below
  }

  const queryMatch = trimmed.match(/[?&]buku=([a-zA-Z0-9_\-]{2,128})/);
  if (queryMatch) {
    return queryMatch[1];
  }

  if (/^(bk|book)-[a-zA-Z0-9_\-]+$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

export async function generateBookQrDataUrl(targetUrl: string): Promise<string> {
  return QRCode.toDataURL(targetUrl, {
    width: 512,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#1C1A17',
      light: '#FFFFFF',
    },
  });
}
