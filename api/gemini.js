import { formatCatalog } from './catalog.js';
import { DEFAULT_CATALOG } from './catalogData.js';
import { allowRequest } from './rateLimit.js';

function safeParseCatalog(raw) {
  try { return raw ? JSON.parse(raw) : DEFAULT_CATALOG; } catch (e) { return DEFAULT_CATALOG; }
}

const SYSTEM_INSTRUCTION = `Kamu adalah asisten JDIH Senat Mahasiswa Universitas Amikom Purwokerto.
Jawab pertanyaan seputar dokumen hukum kampus (UUD, UU turunan, regulasi turunan, TAP-MUSWA, SK) dengan ringkas, akurat, dan berbahasa Indonesia yang sopan.
Hanya gunakan informasi dari daftar dokumen yang diberikan di bawah ini. Jika jawaban tidak ditemukan, katakan terus terang dan sarankan menghubungi SEMA (semamikompwt@gmail.com).
Jangan mengarang nomor dokumen atau tautan. Sertakan nomor dokumen relevan bila ada.

DAFTAR DOKUMEN:
${formatCatalog(safeParseCatalog(process.env.DOCUMENT_CATALOG))}
`;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const apiKey = process.env.ZAI_API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return res.status(503).json({ error: 'Kunci Z.ai belum dikonfigurasi.' });
  }
  const ip = (req.headers['x-forwarded-for'] || 'local').toString().split(',')[0];
  if (!allowRequest(ip)) return res.status(429).json({ error: 'Terlalu banyak permintaan. Coba lagi sebentar.' });
  const question = (req.body && req.body.question || '').toString().trim();
  if (!question) return res.status(400).json({ error: 'Pertanyaan tidak boleh kosong.' });
  if (question.length > 1000) return res.status(400).json({ error: 'Pertanyaan terlalu panjang.' });

  try {
    const baseUrl = (process.env.ZAI_BASE_URL || 'https://api.z.ai/api/paas/v4').replace(/\/$/, '');
    const model = process.env.ZAI_MODEL || 'glm-4.6';
    const upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: SYSTEM_INSTRUCTION },
          { role: 'user', content: question },
        ],
        temperature: 0.2,
        max_tokens: 512,
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!upstream.ok) {
      const detail = await upstream.text().catch(() => '');
      console.error('Z.ai error:', upstream.status, detail.slice(0, 400));
      const message = upstream.status === 429
        ? 'Kuota atau saldo Z.ai belum mencukupi.'
        : 'Layanan AI sementara tidak tersedia.';
      return res.status(502).json({ error: message });
    }
    const data = await upstream.json();
    const answer = (data?.choices?.[0]?.message?.content || '').trim()
      || 'Maaf, belum ada jawaban yang bisa saya berikan.';
    return res.status(200).json({ answer });
  } catch (err) {
    console.error('Z.ai error:', err);
    return res.status(502).json({ error: 'Layanan AI sementara tidak tersedia.' });
  }
}
