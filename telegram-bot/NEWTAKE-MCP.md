# Koneksi OAuth Newtake untuk bot Telegram

Tahap ini khusus **otorisasi admin dan pemeriksaan MCP**. Tidak mengubah
pool Newtake browser, menu model pelanggan, harga, saldo, atau jalur generate.
Tidak ada pemanggilan generate, submit, upload, edit canvas, maupun export.

## Jalur koneksi

Bot adalah klien langsung `https://mcp.newtake.ai/mcp`, bukan koneksi Agent
Replit. Tidak perlu menyalin access token, refresh token, HAR, webid, atau FP.

1. Pastikan layanan bot memiliki `PUBLIC_BASE_URL` HTTPS yang benar, atau
   `RAILWAY_PUBLIC_DOMAIN` yang sudah digunakan layanan bot. Jangan memakai
   localhost, URL development yang berbeda, atau URL hasil header permintaan.
2. `SESSION_SECRET` harus stabil dan minimal 16 karakter di lingkungan bot.
   Nilainya dipakai untuk derivasi kunci enkripsi, bukan dikirim ke Newtake.
   Mengganti secret membuat kredensial OAuth lama tidak bisa dibaca dan
   membutuhkan login ulang. Jangan mengubahnya hanya untuk mengaktifkan fitur.
3. Setelah perubahan kode dipasang pada layanan bot, startup menyiapkan tabel
   OAuth secara aditif di database Railway yang sudah digunakan bot.
4. Admin membuka chat **pribadi** bot, lalu menjalankan `/newtakemcp`.
5. Tekan **Hubungkan Newtake**. Tautan berlaku sepuluh menit dan merupakan
   tautan pribadi; jangan diteruskan. Halaman konfirmasi harus dibuka di browser
   yang sama hingga callback selesai.
6. Tekan **Lanjut ke login Newtake**, login di situs Newtake, dan setujui akses.
7. Setelah callback berhasil, jalankan `/ceknewtakemcp` di bot.

Menyiapkan kode ini tidak memublikasikan bot. Tautan baru akan berfungsi
setelah versi bot yang memuat route callback benar-benar berjalan pada host
HTTPS yang dikonfigurasi. Jangan menjalankan salinan bot production dari
workspace hanya untuk menguji callback; itu menggandakan polling Telegram.

## Perintah admin

- `/newtakemcp`: status dan tautan koneksi. Tidak ada kredensial yang dicetak.
- `/ceknewtakemcp`: inisialisasi MCP, daftar tool, `doctor`, `search_models`
  untuk Seedance 2.5, dan `get_model` untuk sampai tiga hasil yang teridentifikasi.
  Tidak ada generate atau pengurangan saldo.
- `/putusnewtakemcp`: meminta konfirmasi untuk menghapus token lokal. Konfirmasi
  lama tidak boleh memutus koneksi baru. Izin OAuth di sisi Newtake dapat
  dicabut terpisah melalui pengaturan akun Newtake.

Setiap admin mengelola koneksi OAuth miliknya sendiri. Tidak ada pemilihan akun
untuk generate pelanggan pada tahap ini.

## Batas pemeriksaan

Metadata resmi mengiklankan authorization code + S256 PKCE, dynamic client
registration, dan refresh token. Client meminta hanya:

```
newtake:account:read newtake:project:read
```

Jika izin ini tidak cukup, pemeriksaan berhenti; tidak menambahkan izin tulis
secara otomatis. Server dapat memiliki kontrak tool berbeda. Client menandai
kontrak yang perlu ditinjau, bukan menebak request write/generate.

Keberhasilan `doctor`, penemuan model, atau adanya parameter foto pada kontrak
**tidak membuktikan video dengan foto dapat dijalankan tanpa canvas**. Laporan
selalu membedakan pembacaan kontrak dari bukti eksekusi. Periksa
`executionAdmission` milik deployment setelah login; beberapa konfigurasi
hanya mengizinkan node referensi dengan `run=false`.

## Keamanan dan pemulihan

- Tautan koneksi dan state disimpan sebagai hash, dengan TTL dan konsumsi
  sekali pakai. OAuth state terikat pada cookie browser `Secure`, `HttpOnly`,
  `SameSite=Lax`. GET/link preview tidak memulai registrasi OAuth.
- POST konfirmasi memeriksa Origin dan CSRF. Callback memeriksa ulang hak
  admin, browser, state, issuer jika disertakan, serta PKCE pada pertukaran code.
- Token dan verifier disimpan terenkripsi, dengan kunci khusus MCP yang terpisah
  dari pool browser. State/konfirmasi lama tidak dapat mengganti koneksi baru.
- Refresh dilakukan saat sesi hampir kedaluwarsa dan admin menjalankan
  pemeriksaan. Lock PostgreSQL mencegah dua proses memutar refresh token bersama.
  Tidak ada keepalive/generasi otomatis di background.
- Pertukaran code/refresh tidak diulang otomatis. Jika respons rotasi tidak
  pasti atau proses mati saat refresh, login ulang diperlukan; token lama tidak
  dipakai untuk mencoba refresh lagi.
- Transport HTTPS dipatok ke host Newtake, memverifikasi TLS secara eksplisit,
  tidak mengikuti redirect, dan tidak memakai proxy/TLS-insecure milik rute lama.
- Jangan mencatat URL callback lengkap, code OAuth, cookie, bearer token,
  refresh token, atau respons provider mentah.

## Verifikasi lokal

Dari direktori `telegram-bot`:

```sh
pnpm run test:newtake-mcp --postgres
pnpm run test:newtake-pool
pnpm run test:video-menu
pnpm run test:model-availability
pnpm exec tsc --noEmit
```

Tes menggunakan provider palsu dan schema PostgreSQL sementara yang terisolasi
di development `DATABASE_URL`; tidak login ke akun Newtake sungguhan atau membuat
generasi berbayar. Provider OAuth sebenarnya, perpanjangan token sebenarnya,
serta model dan admission akun tetap harus diperiksa setelah pemilik akun
menyelesaikan otorisasi.

Sumber:
- https://www.newtake.ai/plugin
- https://mcp.newtake.ai/.well-known/oauth-authorization-server
- https://mcp.newtake.ai/docs
- https://github.com/newtake-ai/marketplace
