# 🤖 SUMOARENA — Robot Sumo Çempionatı

Mini Sumo & Lego Sumo robot yarışları üçün **serverless**, **verilənlər bazasız** turnir sistemi.
Qeydiyyat → təsadüfi qruplar → round-robin (hər robot bir-biri ilə) → seeded pley-off.
Eyni qrupdakı robotlar **yalnız finalda / 3-cü yer oyununda** qarşılaşa bilər.

Next.js (App Router) + Tailwind v4 + Vercel Blob. PostgreSQL/Mongo yoxdur.

## Əsas xüsusiyyətlər

- **Qeydiyyat** — hər robota unikal kod verilir (məs. `MS-7F3K`), qeydiyyat canlı görünür.
- **Canlı monitor** (`/monitor`) — böyük ekran üçün: canlı görüş, qrup cədvəlləri, bracket, növbəti görüşlər. Hər 4 saniyədə avtomatik yenilənir.
- **Admin paneli** (`/admin`) — login/şifrə ilə; bal yazır, püşk atır, canlı görüş təyin edir, pley-off-u idarə edir.
- **Konfiqurasiya olunan kateqoriyalar** — admin istənilən kateqoriya yarada bilər.
- **Same-group separation** — qrupdan 2 keçən + cüt qrup sayında riyazi zəmanətlidir (unit testlərlə yoxlanılır).

## Lokal işə salma

```bash
npm install
cp .env.example .env.local   # dəyərləri redaktə et
npm run dev                  # http://localhost:3000
```

Blob token olmadan məlumat lokal olaraq `./.data/state.json`-da saxlanılır.

Admin: `/admin` → default `admin / sumo123` (env-də dəyiş).

## Test

```bash
npm test     # turnir mühərriki (qruplar, cədvəl, seeded bracket, byes) — 9 test
```

## Vercel-ə deploy

1. Repo-nu Vercel-ə import et (framework avtomatik tanınır).
2. **Storage → Blob** store əlavə et → `BLOB_READ_WRITE_TOKEN` avtomatik gəlir.
3. Environment Variables əlavə et:
   - `ADMIN_CREDENTIALS` = `admin:şifrə,hakem:şifrə`
   - `AUTH_SECRET` = uzun təsadüfi sətir (`openssl rand -base64 48`)
4. Deploy. `next start` / serverless funksiyalar avtomatik.

## Marşrutlar

| Yol | Təsvir |
|-----|--------|
| `/` | Ana səhifə + kateqoriyalar |
| `/register` | Public robot qeydiyyatı |
| `/monitor` | Canlı nəticələr ekranı (public) |
| `/admin` | İdarə paneli (login tələb olunur) |
| `/api/state` | Bütün turnir vəziyyəti (GET) |
| `/api/register` | Robot qeydiyyatı (POST) |
| `/api/admin/action` | Bütün admin əməliyyatları (POST, auth) |

## Memarlıq

- `lib/types.ts` — domen modeli (tək JSON sənəd).
- `lib/engine.ts` — saf turnir məntiqi + reducer (`applyAction`).
- `lib/store.ts` — Vercel Blob / lokal fayl saxlama + serialize olunmuş read-modify-write.
- `lib/auth.ts` — HMAC imzalı sessiya cookie-ləri (bazasız).
- `app/api/*` — route handlers; `proxy.ts` admin-i qoruyur.
- `components/tournament.tsx` — cədvəl, bracket, podium, canlı görüş komponentləri.

Turnir formatı admin tərəfindən idarə olunur: `Qeydiyyat → Qrup mərhələsi → Pley-off → Bitdi`.
