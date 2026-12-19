# Picsart Relay (Railway Akun #2)

Service Node.js ringan (tanpa dependency) untuk meneruskan request Picsart dari Railway Akun #1 lewat IP Railway Akun #2.

## Cara Deploy di Railway Akun #2

1. Buat project & service baru di Railway Akun #2 dari repo ini.
2. Di **Settings -> Source**, set **Root Directory** ke `picsart-relay`.
3. Di **Settings -> Deploy**, pilih **Region** sesuai kebutuhan (usahakan beda dari Akun #1).
4. Di **Settings -> Networking**, klik **Generate Domain** (contoh hasil: `https://picsart-relay-production.up.railway.app`).
5. Di **Variables**, tambahkan:
   - `RELAY_SECRET` = password acak panjang (32-64 karakter).

## Cara Sambungkan ke Bot Utama (Railway Akun #1)

Di service `Xclip2-bot` pada Railway Akun #1 -> **Variables**, tambahkan:
- `PICSART_RELAY_URL` = `https://picsart-relay-production.up.railway.app` (bisa lebih dari 1 URL dipisah koma)
- `PICSART_RELAY_SECRET` = *(password yang sama persis dengan `RELAY_SECRET` di Akun #2)*
- `PICSART_PROXY_MODE` =
  - `relay-auto` (default saat `PICSART_RELAY_URL` diisi): utama lewat Relay Akun #2, otomatis fallback ke direct Akun #1 jika relay down.
  - `relay`: strict — hanya lewat Relay Akun #2, Akun #1 tidak pernah menembak Picsart langsung.
