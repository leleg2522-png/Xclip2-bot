# Seedance 2.5 reguler — API OctopusX langsung

Mengganti **order baru** dari tombol `Seedance 2.5 Biasa` yang sebelumnya menuju Newtake.
Paket: **Rp18.000 / 30 detik / 480p / audio**, teks atau maksimum **10 gambar referensi**.
Rasio 16:9, 9:16, dan 1:1. Hasil diperiksa sebelum dikirim: durasi sekitar 30 detik,
sisi pendek 480 piksel, rasio sesuai, dan ada audio. Tidak ada upscale tersembunyi.

**Flash dan MAGI tidak berubah.** Worker Newtake lama tetap memulihkan order
historis dengan provider dan harga yang tersimpan; harga lama bukan harga order baru.
Nama provider hanya untuk admin/log, bukan menu atau hasil pelanggan.

## Konfigurasi Railway

- `RAILWAY_DATABASE_URL`: database bot yang sudah ada. Jangan mengganti database.
- `OCTOPUSX_API_KEY`: langsung dipakai untuk submit dan polling. Tidak ada impor,
  tabel credential, pool key, atau secret OctopusX tambahan.
- `SESSION_SECRET`: tetap gunakan milik bot yang sudah ada, tanpa diubah.
  Ini hanya melindungi data order/gambar di database, bukan untuk menyimpan API key.
  Persiapan schema dari Replit tidak menulis data terenkripsi atau memerlukan
  kesamaan SESSION_SECRET Replit dengan Railway.
- Domain publik HTTPS Railway (`RAILWAY_PUBLIC_DOMAIN` otomatis) atau
  `PUBLIC_BASE_URL` yang mengarah ke server bot. Referensi gambar memerlukan domain ini.

Nilai rahasia tidak boleh ditempel di Telegram, kode, log, atau dokumentasi.
Tidak perlu mengubah `MAGE_API_KEY`, pool Newtake, Flash, atau MAGI.

## Persiapan database — tidak menjalankan bot

Jalankan dari folder `telegram-bot`; tidak ada tahap impor key:

```sh
pnpm install --ignore-workspace --frozen-lockfile
pnpm run setup:octopusx -- --apply --verify
```

Persiapan memakai transaksi dan advisory lock. Hanya membuat tabel/index baru
`octopusx_video_jobs` dan `octopusx_video_references` untuk pemulihan order dan
pengaman saldo. API key tetap di environment, tidak disimpan dalam database.
Tidak mengubah saldo, transaksi pelanggan, atau pool lama.
`--verify` hanya memanggil katalog model: memastikan autentikasi dan keberadaan
Seedance 2.5, **bukan** saldo akun atau keberhasilan generate.

Kode perlu dirilis melalui proses Railway yang biasa setelah konfigurasi siap.
**Jangan menjalankan `npm start` di Replit:** bot produksi sudah berjalan di Railway.
Dockerfile bot tetap menargetkan `node dist/index.js`; tidak ada proses kedua.

## Perintah admin

Hanya admin, hanya chat pribadi:

| Perintah | Fungsi |
| --- | --- |
| `/cekoctopus` | Cek autentikasi/model memakai API key environment, tanpa generate |
| `/octopusjobs` | Status order, refund, dan pengiriman terbaru |

Key valid belum tentu punya dana cukup. Jika kuota habis atau akses ditolak,
order gagal dan saldo pelanggan dikembalikan; tidak ada rotasi atau retry submit.
Mengganti API key tidak pernah membuat ulang task lama. Hash identitas key
disimpan bersama order agar task lama tidak dipantau menggunakan akun pengganti.

## Penagihan dan pencegahan submit ganda

- Rp18.000 dipotong sekali dalam transaksi yang sama dengan penyimpanan order.
- Submit berbayar dilakukan sekali. Kuota habis, timeout, koneksi putus, HTTP 5xx,
  429 submit, JSON rusak, atau respons tanpa ID **tidak** memicu submit ulang.
- ID task diterima disimpan, dipantau dan dipulihkan setelah restart.
  Gagal autentikasi setelah diterima: refund, tanpa submit pada key pengganti.
- Submit ambigu: refund pelanggan; penanda submit tetap tersimpan untuk
  pemeriksaan manual. Jangan membuat ulang order itu secara otomatis.
- Refund idempotent. Setelah refund, hasil terlambat tidak dikirim dan tidak
  menagih ulang. Pemantauan ID lama tetap berjalan sampai terminal jika key asal tersedia.
- Pengiriman Telegram ambigu tidak dikirim ulang; pelanggan mendapat refund.
  Jika Telegram sudah mengonfirmasi berhasil tetapi penyimpanan ACK gagal,
  worker mencoba menyimpan ACK lagi, bukan mengirim video atau memberi refund ulang.
- Pemberitahuan refund Telegram gagal tidak membatalkan refund database.

## Gambar referensi dan batas verifikasi

Dokumentasi multimodal Seedance menggunakan `content[].image_url.url` dan
`role: reference_image`. Untuk Seedance 2.5, model/durasi/resolusi mengikuti
contoh model-page yang sudah dibuktikan pada tes teks 15 dan 30 detik.

Endpoint presigned upload OctopusX pada pemeriksaan mengembalikan
`Upload price not configured`. Karena itu bot memakai server HTTPS miliknya
untuk gambar referensi. Setiap gambar disimpan terpisah, terenkripsi di database.
Tautan `/ref/sd25/<token-acak>/<index>.jpg` berlaku 24 jam, tidak memakai token
Telegram, tidak memerlukan API key, tidak membocorkan ID pelanggan, dan tetap
berfungsi setelah restart. Permintaan satu foto tidak membaca/dekripsi seluruh album.

**Yang telah dibuktikan langsung:** generate teks 30 detik 480p, hasil sekitar
854×480 / 30,08 detik dengan audio, serta kontrak status bertingkat OctopusX.
**Yang belum dibuktikan berbayar:** generate 30 detik dengan 1–10 gambar referensi.
Pengujian lokal memeriksa pengikatan urutan semua 10 gambar, bukan mutu/generasi
I2V provider. Jangan menyatakan tes I2V end-to-end sudah berhasil.

Dokumentasi provider:

- https://octopusx.ai/external/modelPlaza/modelDetail/modelDetailIndex/22/bytedance/seedance-2.5
- https://docs.octopusx.ai/en/guide/video/seedance/generation
- https://docs.octopusx.ai/en/guide/upload/create

Tarif provider berbasis token, bukan harga tetap 30 detik. Paket Rp18.000
adalah harga jual yang dipilih pengguna; bukan bukti biaya upstream atau margin positif.

## Pengujian tanpa panggilan berbayar

```sh
pnpm run build
pnpm run test:octopusx
pnpm run test:octopusx-pg
pnpm run test:newtake-standard
pnpm run test:newtake-video
pnpm run test:newtake-magi
pnpm run test:video-menu
```

Tes PG hanya memakai database pengembangan (`DATABASE_URL`/PG default) dan schema
acak yang dibuat/dihapus sendiri; menolak URL yang sama dengan Railway produksi.
Tidak menjalankan bot, mengirim Telegram, atau membuat job upstream.
