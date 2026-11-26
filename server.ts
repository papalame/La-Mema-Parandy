import 'dotenv/config';
import express from 'express';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

function fetchJsonHttps<T>(url: string, timeoutMs = 15000): Promise<T | null> {
  return new Promise((resolve) => {
    const req = https.get(
      url,
      {
        family: 4,
        timeout: timeoutMs,
        headers: {
          'User-Agent': 'PustakaAksara/1.0',
          Accept: 'application/json',
        },
      },
      (res) => {
        if (!res.statusCode || res.statusCode < 200 || res.statusCode >= 300) {
          res.resume();
          resolve(null);
          return;
        }
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          try {
            resolve(JSON.parse(body) as T);
          } catch {
            resolve(null);
          }
        });
      },
    );
    req.on('timeout', () => {
      req.destroy();
      resolve(null);
    });
    req.on('error', () => {
      resolve(null);
    });
  });
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);

const GENRE_OPTIONS = [
  'Sastra & Fiksi',
  'Sejarah & Nusantara',
  'Filsafat & Sosial',
  'Arsitektur & Seni',
  'Bisnis & Ekonomi',
  'Sains & Teknologi',
] as const;

type GenreCategory = (typeof GENRE_OPTIONS)[number];

function extractIsbnAndSource(rawInput: string): {
  isbn10: string;
  isbn13: string;
  sourceUrl: string;
} {
  const trimmed = rawInput.trim();
  const isUrl = /^https?:\/\//i.test(trimmed);
  const sourceUrl = isUrl ? trimmed : '';

  // Try Amazon /dp/XXXXXXXXXX or /gp/product/XXXXXXXXXX
  const dpMatch = trimmed.match(/\/(?:dp|gp\/product)\/([0-9X]{10}|97[89][0-9]{10})/i);
  let candidate = dpMatch ? dpMatch[1] : trimmed;

  // Try query param isbn=...
  if (!dpMatch && isUrl) {
    const queryMatch = trimmed.match(/[?&]isbn=([0-9Xx\-]{10,17})/);
    if (queryMatch) {
      candidate = queryMatch[1];
    }
  }

  const cleaned = candidate.replace(/[^0-9Xx]/g, '').toUpperCase();

  if (cleaned.length === 13 && (cleaned.startsWith('978') || cleaned.startsWith('979'))) {
    const isbn10 = cleaned.startsWith('978') ? isbn13To10(cleaned) : cleaned;
    return { isbn10, isbn13: cleaned, sourceUrl };
  }

  if (cleaned.length === 10) {
    const isbn13 = isbn10To13(cleaned);
    return { isbn10: cleaned, isbn13, sourceUrl };
  }

  // Fallback extract any 13 or 10 digit sequence
  const any13 = trimmed.replace(/[^0-9]/g, '').match(/97[89]\d{10}/);
  if (any13) {
    return {
      isbn10: any13[0].startsWith('978') ? isbn13To10(any13[0]) : any13[0],
      isbn13: any13[0],
      sourceUrl,
    };
  }

  const any10 = trimmed.match(/\b(\d{9}[\dX])\b/i);
  if (any10) {
    const code10 = any10[1].toUpperCase();
    return { isbn10: code10, isbn13: isbn10To13(code10), sourceUrl };
  }

  return { isbn10: '', isbn13: '', sourceUrl };
}

function isbn10To13(isbn10: string): string {
  const core = '978' + isbn10.slice(0, 9);
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(core[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const check = (10 - (sum % 10)) % 10;
  return core + String(check);
}

function isbn13To10(isbn13: string): string {
  if (!isbn13.startsWith('978') || isbn13.length !== 13) return isbn13;
  const core = isbn13.slice(3, 12);
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += Number(core[i]) * (10 - i);
  }
  const rem = (11 - (sum % 11)) % 11;
  return core + (rem === 10 ? 'X' : String(rem));
}

function formatIsbn13(isbn13: string): string {
  if (isbn13.length !== 13) return isbn13;
  return `${isbn13.slice(0, 3)}-${isbn13.slice(3, 6)}-${isbn13.slice(6, 11)}-${isbn13.slice(11, 12)}-${isbn13.slice(12)}`;
}

function mapSubjectToGenre(textBlob: string): GenreCategory {
  const lower = textBlob.toLowerCase();
  if (
    /business|econom|finance|startup|management|marketing|invest|money|entrepreneur|leadership|organization|culture|scale|bisnis|ekonomi|koperasi/.test(
      lower,
    )
  ) {
    return 'Bisnis & Ekonomi';
  }
  if (
    /history|maritime|indonesia|nusantara|colonial|war|heritage|sejarah|politik|kerajaan|archipelago/.test(
      lower,
    )
  ) {
    return 'Sejarah & Nusantara';
  }
  if (
    /architect|design|art|typography|craft|urban|interior|photo|arsitektur|seni|desain|tipografi/.test(
      lower,
    )
  ) {
    return 'Arsitektur & Seni';
  }
  if (
    /science|tech|computer|ai|physics|biology|math|engineering|programming|data|sains|teknologi/.test(
      lower,
    )
  ) {
    return 'Sains & Teknologi';
  }
  if (
    /philosoph|sociolog|ethic|essay|psychology|self-help|culture|democra|filsafat|sosial|psikologi/.test(
      lower,
    )
  ) {
    return 'Filsafat & Sosial';
  }
  return 'Sastra & Fiksi';
}

function estimateFairPriceIdr(pages: number, language: string): number {
  const base = Math.max(55000, Math.min(320000, Math.round((pages * 260) / 1000) * 1000));
  const isImported = /english|inggris/i.test(language);
  return isImported ? Math.round((base * 1.45) / 1000) * 1000 : base;
}

interface LookupResult {
  isbn: string;
  isbn10: string;
  isbn13: string;
  title: string;
  author: string;
  publisher: string;
  year: number;
  pages: number;
  language: string;
  category: GenreCategory;
  synopsis: string;
  fairMarketBenchmarkIdr: number;
  sourceProvider: string;
  sourceUrl: string;
}

async function lookupFromOpenLibrary(
  isbn10: string,
  isbn13: string,
  sourceUrl: string,
): Promise<LookupResult | null> {
  try {
    const keys = [isbn13 ? `ISBN:${isbn13}` : '', isbn10 ? `ISBN:${isbn10}` : '']
      .filter(Boolean)
      .join(',');
    const data = await fetchJsonHttps<Record<string, any>>(
      `https://openlibrary.org/api/books?bibkeys=${encodeURIComponent(keys)}&format=json&jscmd=data`,
      12000,
    );
    if (!data) return null;
    const entry = data[`ISBN:${isbn13}`] || data[`ISBN:${isbn10}`];
    if (!entry || !entry.title) return null;

    const authors = Array.isArray(entry.authors)
      ? entry.authors.map((a: any) => a.name).filter(Boolean).join(', ')
      : 'Penulis Terdaftar';
    const publisher =
      Array.isArray(entry.publishers) && entry.publishers[0]?.name
        ? entry.publishers[0].name
        : 'Penerbit Independen';
    const yearMatch = String(entry.publish_date || '').match(/\b(19|20)\d{2}\b/);
    const year = yearMatch ? Number(yearMatch[0]) : 2023;
    const pages = Number(entry.number_of_pages) || 260;
    const subjectsText = Array.isArray(entry.subjects)
      ? entry.subjects.map((s: any) => s.name || '').join(' ')
      : '';
    const category = mapSubjectToGenre(`${entry.title} ${subjectsText}`);
    const language = 'Inggris / Terdaftar OpenLibrary';
    const synopsis =
      typeof entry.notes === 'string'
        ? entry.notes
        : typeof entry.subtitle === 'string'
          ? entry.subtitle
          : `Data bibliografi terverifikasi dari Open Library untuk judul "${entry.title}" terbitan ${publisher}.`;

    return {
      isbn: formatIsbn13(isbn13 || isbn10),
      isbn10,
      isbn13,
      title: String(entry.title).slice(0, 180),
      author: authors.slice(0, 120),
      publisher: String(publisher).slice(0, 120),
      year,
      pages,
      language,
      category,
      synopsis: synopsis.slice(0, 1000),
      fairMarketBenchmarkIdr: estimateFairPriceIdr(pages, language),
      sourceProvider: 'Open Library API',
      sourceUrl,
    };
  } catch {
    return null;
  }
}

async function lookupFromGoogleBooks(
  isbn10: string,
  isbn13: string,
  sourceUrl: string,
): Promise<LookupResult | null> {
  try {
    const queryIsbn = isbn13 || isbn10;
    const res = await fetch(
      `https://www.googleapis.com/books/v1/volumes?q=isbn:${encodeURIComponent(queryIsbn)}`,
      { signal: AbortSignal.timeout(4500) },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as any;
    const info = data?.items?.[0]?.volumeInfo;
    if (!info || !info.title) return null;

    const yearMatch = String(info.publishedDate || '').match(/\b(19|20)\d{2}\b/);
    const year = yearMatch ? Number(yearMatch[0]) : 2023;
    const pages = Number(info.pageCount) || 280;
    const language = info.language === 'id' ? 'Indonesia' : info.language === 'en' ? 'Inggris' : String(info.language || 'Indonesia');
    const categoriesText = Array.isArray(info.categories) ? info.categories.join(' ') : '';
    const category = mapSubjectToGenre(`${info.title} ${categoriesText} ${info.description || ''}`);

    return {
      isbn: formatIsbn13(isbn13 || isbn10),
      isbn10,
      isbn13,
      title: String(info.title).slice(0, 180),
      author: Array.isArray(info.authors) ? info.authors.join(', ').slice(0, 120) : 'Penulis Terdaftar',
      publisher: String(info.publisher || 'Penerbit Terdaftar').slice(0, 120),
      year,
      pages,
      language,
      category,
      synopsis: String(info.description || `Buku "${info.title}" terbitan ${info.publisher || 'resmi'}.`).slice(0, 1000),
      fairMarketBenchmarkIdr: estimateFairPriceIdr(pages, language),
      sourceProvider: 'Google Books API',
      sourceUrl,
    };
  } catch {
    return null;
  }
}

async function lookupWithGeminiSearch(
  rawQuery: string,
  isbn10: string,
  isbn13: string,
  sourceUrl: string,
): Promise<LookupResult | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const prompt = `Cari detail bibliografi nyata untuk buku dengan identitas berikut:
Input asli: ${rawQuery}
ISBN-10: ${isbn10 || '-'}
ISBN-13: ${isbn13 || '-'}
${sourceUrl ? `URL referensi: ${sourceUrl}` : ''}

Kembalikan HANYA JSON murni (tanpa markdown fence) dengan skema berikut:
{
  "found": true,
  "title": "Judul lengkap buku",
  "author": "Nama penulis",
  "publisher": "Nama penerbit",
  "year": 2024,
  "pages": 320,
  "language": "Indonesia atau Inggris",
  "category": "Pilih tepat satu dari: Sastra & Fiksi | Sejarah & Nusantara | Filsafat & Sosial | Arsitektur & Seni | Bisnis & Ekonomi | Sains & Teknologi",
  "synopsis": "Ringkasan isi buku dalam Bahasa Indonesia (2-3 kalimat informatif)."
}
Jika buku tidak dapat diverifikasi sama sekali, kembalikan {"found": false}.`;

    const attempts: Array<{ model: string; useSearch: boolean }> = [
      { model: 'gemini-4-hydrogen', useSearch: true },
      { model: 'gemini-3.1-flash-lite', useSearch: true },
      { model: 'gemini-3.1-flash-lite', useSearch: false },
    ];

    let response: any = null;
    for (const attempt of attempts) {
      try {
        response = await ai.models.generateContent({
          model: attempt.model,
          contents: prompt,
          ...(attempt.useSearch ? { config: { tools: [{ googleSearch: {} }] } } : {}),
        });
        if (response?.text) break;
      } catch {
        continue;
      }
    }
    if (!response) return null;

    const text = response.text || '';
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    const parsed = JSON.parse(jsonMatch[0]) as any;
    if (!parsed.found || !parsed.title) return null;

    const category: GenreCategory = GENRE_OPTIONS.includes(parsed.category)
      ? parsed.category
      : mapSubjectToGenre(`${parsed.title} ${parsed.synopsis || ''}`);
    const pages = Number(parsed.pages) > 0 ? Number(parsed.pages) : 280;
    const year = Number(parsed.year) >= 1900 && Number(parsed.year) <= 2030 ? Number(parsed.year) : 2024;
    const language = String(parsed.language || 'Indonesia').slice(0, 50);

    return {
      isbn: formatIsbn13(isbn13 || isbn10),
      isbn10,
      isbn13,
      title: String(parsed.title).slice(0, 180),
      author: String(parsed.author || 'Penulis Terdaftar').slice(0, 120),
      publisher: String(parsed.publisher || 'Penerbit Terdaftar').slice(0, 120),
      year,
      pages,
      language,
      category,
      synopsis: String(parsed.synopsis || '').slice(0, 1000),
      fairMarketBenchmarkIdr: estimateFairPriceIdr(pages, language),
      sourceProvider: 'Indeks Bibliografi Terverifikasi',
      sourceUrl,
    };
  } catch {
    return null;
  }
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

async function lookupFromIsbnSearchOrg(
  isbn10: string,
  isbn13: string,
  sourceUrl: string,
): Promise<LookupResult | null> {
  try {
    const queryIsbn = isbn13 || isbn10;
    const res = await fetch(`https://isbnsearch.org/isbn/${encodeURIComponent(queryIsbn)}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; PustakaAksaraBot/1.0)',
      },
      signal: AbortSignal.timeout(5500),
    });
    if (!res.ok) return null;
    const html = await res.text();
    const titleMatch = html.match(/<h1>([^<]+)<\/h1>/i);
    if (!titleMatch || !titleMatch[1]) return null;

    const title = decodeHtmlEntities(titleMatch[1]);
    if (/isbn search/i.test(title)) return null;

    const authorMatch = html.match(/<strong>Author:<\/strong>\s*([^<]+)/i);
    const publisherMatch = html.match(/<strong>Publisher:<\/strong>\s*([^<]+)/i);
    const publishedMatch = html.match(/<strong>Published:<\/strong>\s*([^<]+)/i);
    const bindingMatch = html.match(/<strong>Binding:<\/strong>\s*([^<]+)/i);

    const author = authorMatch ? decodeHtmlEntities(authorMatch[1]) : 'Penulis Terdaftar';
    const publisher = publisherMatch ? decodeHtmlEntities(publisherMatch[1]) : 'Penerbit Terdaftar';
    const yearMatch = publishedMatch ? publishedMatch[1].match(/\b(19|20)\d{2}\b/) : null;
    const year = yearMatch ? Number(yearMatch[0]) : 2024;
    const binding = bindingMatch ? decodeHtmlEntities(bindingMatch[1]) : 'Paperback';
    const language = /usa|uk|penguin|random house|harper|simon/i.test(publisher)
      ? 'Inggris'
      : 'Indonesia / Inggris';
    const pages = 288;
    const category = mapSubjectToGenre(`${title} ${publisher}`);

    return {
      isbn: formatIsbn13(isbn13 || isbn10),
      isbn10,
      isbn13,
      title: title.slice(0, 180),
      author: author.slice(0, 120),
      publisher: publisher.slice(0, 120),
      year,
      pages,
      language,
      category,
      synopsis: `Edisi ${binding} "${title}" oleh ${author}, diterbitkan oleh ${publisher} (${year}).`,
      fairMarketBenchmarkIdr: estimateFairPriceIdr(pages, language),
      sourceProvider: 'Indeks ISBN Global',
      sourceUrl,
    };
  } catch {
    return null;
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/openlibrary/search', async (req, res) => {
    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const subject = typeof req.query.subject === 'string' ? req.query.subject.trim() : '';
    const language = typeof req.query.language === 'string' ? req.query.language.trim() : 'all';
    const digitalOnly = req.query.digital === 'true';
    const page = Math.max(1, Math.min(100, Number(req.query.page) || 1));
    const limit = Math.max(6, Math.min(24, Number(req.query.limit) || 12));

    const queryParts: string[] = [];
    if (rawQ) {
      queryParts.push(rawQ);
    } else if (!subject || subject === 'all') {
      queryParts.push('indonesia');
    }
    if (subject && subject !== 'all') {
      queryParts.push(`subject:"${subject.replace(/"/g, '')}"`);
    }
    if (language === 'ind') {
      queryParts.push('language:ind');
    } else if (language === 'eng') {
      queryParts.push('language:eng');
    }
    if (digitalOnly) {
      queryParts.push('has_fulltext:true');
    }

    const finalQ = queryParts.join(' ');
    const fields =
      'key,title,author_name,first_publish_year,isbn,publisher,number_of_pages_median,language,subject,cover_i,ia,ebook_access';
    const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(finalQ)}&page=${page}&limit=${limit}&fields=${fields}`;

    try {
      const data = await fetchJsonHttps<{
        numFound?: number;
        docs?: Array<Record<string, any>>;
      }>(url, 18000);
      if (!data) {
        res.status(502).json({ error: 'Layanan Open Library sedang sibuk. Coba lagi sesaat.' });
        return;
      }

      const docs = Array.isArray(data.docs) ? data.docs : [];

      const books = docs.map((doc) => {
        const isbnList: string[] = Array.isArray(doc.isbn) ? doc.isbn : [];
        const preferredIsbn13 = isbnList.find(
          (code) => /^(978|979)\d{10}$/.test(String(code).replace(/[^0-9]/g, '')),
        );
        const preferredIsbn10 = isbnList.find((code) => /^\d{9}[\dX]$/i.test(String(code)));
        const rawIsbn = preferredIsbn13 || preferredIsbn10 || '';
        const cleanIsbn = rawIsbn.replace(/[^0-9Xx]/g, '').toUpperCase();
        const displayIsbn =
          cleanIsbn.length === 13
            ? formatIsbn13(cleanIsbn)
            : cleanIsbn.length === 10
              ? formatIsbn13(isbn10To13(cleanIsbn))
              : '';

        const title = String(doc.title || 'Judul Tanpa Keterangan').slice(0, 180);
        const author = Array.isArray(doc.author_name) && doc.author_name.length > 0
          ? doc.author_name.slice(0, 2).join(', ').slice(0, 120)
          : 'Penulis Tidak Tercatat';
        const publisher = Array.isArray(doc.publisher) && doc.publisher.length > 0
          ? String(doc.publisher[0]).slice(0, 120)
          : 'Arsip Open Library';
        const year = Number(doc.first_publish_year) || 2020;
        const pages = Number(doc.number_of_pages_median) || 240;
        const langs: string[] = Array.isArray(doc.language) ? doc.language : [];
        const languageLabel = langs.includes('ind')
          ? 'Indonesia'
          : langs.includes('eng')
            ? 'Inggris'
            : langs[0]
              ? langs[0].toUpperCase()
              : 'Multibahasa';
        const subjectsText = Array.isArray(doc.subject)
          ? doc.subject.slice(0, 8).join(' ')
          : '';
        const category = mapSubjectToGenre(`${title} ${subjectsText}`);
        const coverId = Number(doc.cover_i);
        const coverUrl =
          coverId > 0 ? `https://covers.openlibrary.org/b/id/${coverId}-M.jpg?default=false` : '';
        const key = String(doc.key || '');
        const hasDigitalCopy =
          doc.ebook_access === 'public' ||
          doc.ebook_access === 'borrowable' ||
          (Array.isArray(doc.ia) && doc.ia.length > 0);

        return {
          key,
          title,
          author,
          publisher,
          year: year >= 1900 && year <= 2030 ? year : 2020,
          pages: pages >= 1 && pages <= 10000 ? pages : 240,
          isbn: displayIsbn,
          rawIsbn: cleanIsbn,
          language: languageLabel,
          category,
          subjects: Array.isArray(doc.subject) ? doc.subject.slice(0, 5) : [],
          coverUrl,
          openLibraryUrl: key ? `https://openlibrary.org${key}` : 'https://openlibrary.org',
          ebookAccess: String(doc.ebook_access || 'no_ebook'),
          hasDigitalCopy,
          fairMarketBenchmarkIdr: estimateFairPriceIdr(pages, languageLabel),
        };
      });

      res.json({
        numFound: Number(data.numFound) || books.length,
        page,
        limit,
        books,
      });
    } catch {
      res.status(502).json({ error: 'Gagal terhubung ke Open Library API.' });
    }
  });

  app.get('/api/openlibrary/work', async (req, res) => {
    const key = typeof req.query.key === 'string' ? req.query.key.trim() : '';
    if (!/^\/works\/OL\d+W$/.test(key)) {
      res.status(400).json({ error: 'ID karya Open Library tidak valid.' });
      return;
    }

    try {
      const data = await fetchJsonHttps<{
        description?: string | { value?: string };
        subjects?: string[];
      }>(`https://openlibrary.org${key}.json`, 12000);
      if (!data) {
        res.status(404).json({ error: 'Detail karya tidak ditemukan.' });
        return;
      }
      const description =
        typeof data.description === 'string'
          ? data.description
          : typeof data.description?.value === 'string'
            ? data.description.value
            : '';

      res.json({
        description: description.slice(0, 1200),
        subjects: Array.isArray(data.subjects) ? data.subjects.slice(0, 8) : [],
      });
    } catch {
      res.status(502).json({ error: 'Gagal memuat detail karya dari Open Library.' });
    }
  });

  app.post('/api/isbn-lookup', async (req, res) => {
    const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    if (!query || query.length > 1000) {
      res.status(400).json({ error: 'Masukkan nomor ISBN-10, ISBN-13, atau tautan produk buku yang valid.' });
      return;
    }

    const { isbn10, isbn13, sourceUrl } = extractIsbnAndSource(query);
    if (!isbn10 && !isbn13) {
      res.status(400).json({
        error: 'Format ISBN tidak dikenali. Gunakan 10/13 digit ISBN atau tautan Amazon (/dp/...).',
      });
      return;
    }

    const fromOpenLib = await lookupFromOpenLibrary(isbn10, isbn13, sourceUrl);
    if (fromOpenLib) {
      res.json({ result: fromOpenLib });
      return;
    }

    const fromIsbnSearch = await lookupFromIsbnSearchOrg(isbn10, isbn13, sourceUrl);
    if (fromIsbnSearch) {
      res.json({ result: fromIsbnSearch });
      return;
    }

    const fromGoogle = await lookupFromGoogleBooks(isbn10, isbn13, sourceUrl);
    if (fromGoogle) {
      res.json({ result: fromGoogle });
      return;
    }

    const fromSearch = await lookupWithGeminiSearch(query, isbn10, isbn13, sourceUrl);
    if (fromSearch) {
      res.json({ result: fromSearch });
      return;
    }

    res.status(404).json({
      error: `Detail buku untuk ISBN ${formatIsbn13(isbn13 || isbn10)} belum ditemukan di indeks terbuka. Anda tetap dapat melengkapi formulir secara manual.`,
      parsedIsbn: {
        isbn: formatIsbn13(isbn13 || isbn10),
        isbn10,
        isbn13,
        sourceUrl,
      },
    });
  });

  app.post('/api/assistant/chat', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(500).json({
        error: 'Kunci Gemini API belum tersedia pada panel Settings > Secrets.',
      });
      return;
    }

    const rawMessages = Array.isArray(req.body?.messages) ? req.body.messages : [];
    const mode = req.body?.mode === 'cepat' ? 'cepat' : 'riset';
    const useSearchGrounding = req.body?.useSearchGrounding !== false;
    const catalogSummary =
      typeof req.body?.catalogSummary === 'string' ? req.body.catalogSummary.slice(0, 2500) : '';

    const cleanMessages: Array<{ role: 'user' | 'model'; text: string }> = rawMessages
      .filter(
        (m: unknown): m is { role: 'user' | 'model'; text: string } =>
          Boolean(m) &&
          typeof (m as { role?: unknown }).role === 'string' &&
          ((m as { role: string }).role === 'user' || (m as { role: string }).role === 'model') &&
          typeof (m as { text?: unknown }).text === 'string' &&
          (m as { text: string }).text.trim().length > 0,
      )
      .slice(-20);

    if (cleanMessages.length === 0 || cleanMessages[cleanMessages.length - 1].role !== 'user') {
      res.status(400).json({ error: 'Kirim pesan pertanyaan terlebih dahulu.' });
      return;
    }

    const lastMessage = cleanMessages[cleanMessages.length - 1].text.trim().slice(0, 2000);
    const priorHistory = cleanMessages.slice(0, -1).map((m) => ({
      role: m.role,
      parts: [{ text: m.text.slice(0, 2500) }],
    }));

    const attempts: Array<{ model: string; useSearch: boolean }> =
      mode === 'cepat'
        ? [{ model: 'gemini-3.1-flash-lite', useSearch: false }]
        : useSearchGrounding
          ? [
              { model: 'gemini-4-hydrogen', useSearch: true },
              { model: 'gemini-3.1-flash-lite', useSearch: true },
              { model: 'gemini-3.1-flash-lite', useSearch: false },
            ]
          : [
              { model: 'gemini-4-hydrogen', useSearch: false },
              { model: 'gemini-3.1-flash-lite', useSearch: false },
            ];

    const systemInstruction = [
      'Anda adalah Pustakawan Aksara, asisten kurator literasi dan bibliografi untuk komunitas buku Pustaka Aksara di Indonesia.',
      'Jawab dalam Bahasa Indonesia yang jernih, hangat, ringkas, dan faktual.',
      'Tugas utama Anda: merekomendasikan bacaan lintas genre (Sastra & Fiksi, Sejarah & Nusantara, Filsafat & Sosial, Arsitektur & Seni, Bisnis & Ekonomi, Sains & Teknologi), membantu verifikasi ISBN dan edisi terbitan, memberi patokan taksiran harga buku bekas yang wajar dalam Rupiah (IDR), serta memandu etika tukar baca dan peminjaman antaranggota.',
      'Jika Google Search Grounding aktif dan pengguna menanyakan informasi terbaru, edisi terkini, atau fakta penerbitan nyata, rujuk fakta yang terverifikasi secara jujur tanpa mengarang nomor ISBN.',
      catalogSummary
        ? `Ringkasan katalog aktif komunitas saat ini:\n${catalogSummary}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    let finalResponse: any = null;
    let modelUsed = attempts[0].model;
    let searchUsed = attempts[0].useSearch;
    let lastError: unknown = null;

    for (const attempt of attempts) {
      try {
        const chat = ai.chats.create({
          model: attempt.model,
          history: priorHistory,
          config: {
            systemInstruction,
            ...(attempt.useSearch ? { tools: [{ googleSearch: {} }] } : {}),
          },
        });
        finalResponse = await chat.sendMessage({ message: lastMessage });
        modelUsed = attempt.model;
        searchUsed = attempt.useSearch;
        break;
      } catch (err: unknown) {
        lastError = err;
        const status = Number((err as { status?: number })?.status || 500);
        const msg = err instanceof Error ? err.message : '';
        const isAuthFatal =
          status === 401 ||
          status === 403 ||
          /API_KEY_INVALID|PERMISSION_DENIED/i.test(msg);
        if (isAuthFatal) {
          break;
        }
        // Retry with next model/grounding fallback on 429 quota, 404, or transient 5xx
      }
    }

    if (!finalResponse) {
      const status = Number((lastError as { status?: number })?.status || 500);
      const message = lastError instanceof Error ? lastError.message : '';
      console.warn('Assistant chat unavailable:', status, message.slice(0, 180));
      if (status === 403 || status === 401 || /API_KEY/i.test(message)) {
        res.status(status).json({
          error: 'Kunci API tidak valid atau tidak memiliki izin. Periksa kunci Anda di panel Settings > Secrets.',
        });
        return;
      }
      if (status === 429 || /RESOURCE_EXHAUSTED/i.test(message)) {
        res.status(429).json({
          error: 'Batas kuota Gemini API sementara tercapai. Coba lagi sebentar atau periksa paket di Settings > Secrets.',
        });
        return;
      }
      res.status(500).json({ error: 'Terjadi kendala saat memproses percakapan Pustakawan AI.' });
      return;
    }

    const reply = (finalResponse.text || '').trim();
    const rawChunks = finalResponse.candidates?.[0]?.groundingMetadata?.groundingChunks;
    const seenUris = new Set<string>();
    const sources: Array<{ title: string; uri: string }> = [];

    if (Array.isArray(rawChunks)) {
      for (const chunk of rawChunks) {
        const uri = chunk?.web?.uri;
        if (typeof uri === 'string' && uri.startsWith('http') && !seenUris.has(uri)) {
          seenUris.add(uri);
          sources.push({
            title: String(chunk.web?.title || uri).slice(0, 120),
            uri,
          });
        }
      }
    }

    const searchFallbackNotice =
      mode === 'riset' && useSearchGrounding && !searchUsed
        ? 'Kuota Google Search Grounding sementara penuh; jawaban disusun langsung menggunakan model ringan gemini-3.1-flash-lite.'
        : undefined;

    res.json({
      reply: reply || 'Maaf, belum ada jawaban yang dihasilkan untuk pertanyaan tersebut.',
      modelUsed,
      sources: sources.slice(0, 6),
      searchFallbackNotice,
    });
  });

  app.post('/api/transcribe-audio', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(500).json({
        error: 'Kunci Gemini API belum tersedia pada panel Settings > Secrets.',
      });
      return;
    }

    const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
    const rawMime = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : 'audio/webm';
    const contextHint = typeof req.body?.contextHint === 'string' ? req.body.contextHint.trim() : '';

    if (!audioBase64 || audioBase64.length > 14_000_000) {
      res.status(400).json({ error: 'Rekaman audio kosong atau melebihi batas ukuran 10 MB.' });
      return;
    }

    const mimeType = rawMime.split(';')[0] || 'audio/webm';
    if (!/^audio\/(webm|mp3|mpeg|wav|ogg|mp4|x-m4a|aac|flac)$/i.test(mimeType)) {
      res.status(400).json({ error: `Format audio ${mimeType} belum didukung untuk transkripsi.` });
      return;
    }

    try {
      const promptText = contextHint
        ? `Transkripsikan rekaman audio ini ke Bahasa Indonesia yang jelas dan rapi (${contextHint}). Pertahankan judul buku, nama penulis, atau angka ISBN apa adanya. Kembalikan hanya teks hasil transkripsi.`
        : 'Transkripsikan rekaman audio ini secara akurat dalam Bahasa Indonesia. Pertahankan ejaan asli jika menyebut judul buku, nama pengarang, atau nomor ISBN. Kembalikan hanya teks hasil transkripsi.';

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: audioBase64,
              },
            },
            { text: promptText },
          ],
        },
      });

      const transcript = (response.text || '').trim();
      if (!transcript) {
        res.status(422).json({
          error: 'Audio tidak mengandung suara yang cukup jelas untuk ditranskripsikan.',
        });
        return;
      }

      res.json({
        transcript,
        modelUsed: 'gemini-3.5-transcribe',
      });
    } catch (error: unknown) {
      console.error('Audio transcription error:', error);
      const status = Number((error as { status?: number })?.status || 500);
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: 'Gagal mentranskripsikan rekaman audio. Pastikan mikrofon merekam suara dengan jelas.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Pustaka Aksara server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
