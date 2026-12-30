# Asisten Hukum SEMA (Z.ai GLM)

Fitur tanya-jawab dokumen hukum berbasis Z.ai GLM, di-grounding pada katalog
JDIH SEMA Amikom Purwokerto.

## Arsitektur

- `api/gemini.js` — Vercel Serverless Function, memanggil endpoint OpenAI-compatible
  Z.ai (`/chat/completions`) dengan `system` prompt berisi daftar dokumen hukum.
- `api/catalogData.js` — katalog ringkas yang dibangkitkan dari `src/data/documentsData.ts`
  (bisa ditimpa lewat `DOCUMENT_CATALOG`).
- `src/utils/geminiAssistant.ts` — klien fetch bertipe.
- `src/components/AssistantPanel.tsx` — panel chat dengan prompt saran.
- `src/App.tsx` — tombol mengambang + state panel.

## Konfigurasi

Set `ZAI_API_KEY` di Secrets / environment. Opsional: `ZAI_MODEL` (default
`glm-4.6`) dan `ZAI_BASE_URL` (default `https://api.z.ai/api/paas/v4`).
Tanpa kunci, endpoint mengembalikan `503` dan UI menampilkan pesan yang ramah.

## Batasan

Asisten hanya menjawab berdasarkan katalog dokumen yang disuntikkan ke
prompt; tidak mengarang nomor/tautan dan bukan pengganti penasihat hukum.
