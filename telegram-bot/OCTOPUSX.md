# Seedance 2.5 reguler — pool OctopusX

Mengganti **order baru** dari tombol `Seedance 2.5 Biasa` yang sebelumnya menuju Newtake.
Paket: **Rp18.000 / 30 detik / 480p / audio**, teks atau maksimum **10 gambar referensi**.
Rasio 16:9, 9:16, dan 1:1. Hasil diperiksa sebelum dikirim: durasi sekitar 30 detik,
sisi pendek 480 piksel, rasio sesuai, dan ada audio. Tidak ada upscale tersembunyi.

**Flash dan MAGI tidak berubah.** Worker Newtake lama tetap memulihkan order
historis dengan provider dan harga yang tersimpan; harga lama bukan harga order baru.
Nama provider hanya untuk admin/log, bukan menu atau hasil pelanggan.

## Konfigurasi yang harus sama di Replit dan Railway

- `RAILWAY_DATABASE_URL`: database bot yang sudah ada. Jangan mengganti database.
- `OCTOPUSX_POOL_SECRET`: **rahasia acak minimal 32 karakter**, sama persis di Replit
  dan Railway. Khusus enkripsi pool/order ini. **Jangan mengubah `SESSION_SECRET`
  milik bot/pool lama.** Mengganti rahasia OctopusX setelah digunakan membuat
  key/order sebelumnya tidak terbaca; simpan dengan aman.
- `OCTOPUSX_API_KEY`: key tunggal untuk impor awal, tidak otomatis diimpor saat boot.
- Opsional `OCTOPUSX_API_KEYS_JSON`: array JSON berisi key tambahan, hanya di Secrets.
- Domain publik HTTPS Railway (`RAILWAY_PUBLIC_DOMAIN` otomatis) atau
  `PUBLIC_BASE_URL` yang mengarah ke server bot. Referensi gambar memerlukan domain ini.

Nilai rahasia tidak boleh ditempel di Telegram, kode, log, atau dokumentasi.
Tidak perlu mengubah `MAGE_API_KEY`, pool Newtake, Flash, atau MAGI.

## Persiapan database — tidak menjalankan bot

Jalankan dari folder `telegram-bot` setelah rahasia khusus tersedia:

```sh
pnpm install --ignore-workspace --frozen-lockfile
pnpm run setup:octopusx-pool -- --apply --verify
```

Persiapan memakai transaksi dan advisory lock. Hanya membuat tabel/index baru
`octopusx_key_pool`, `octopusx_video_jobs`, dan `octopusx_video_references`, lalu
menambahkan key terenkripsi dari Secrets. Duplikat tidak dibuat ulang atau
diaktifkan ulang. Tidak mengubah saldo, transaksi pelanggan, atau pool lama.
`--verify` hanya memanggil katalog model: memastikan autentikasi dan keberadaan
Seedance 2.5, **bukan** saldo akun atau keberhasilan generate.

Kode perlu dirilis melalui proses Railway yang biasa setelah konfigurasi siap.
**Jangan menjalankan `npm start` di Replit:** bot produksi sudah berjalan di Railway.
Dockerfile bot tetap menargetkan `node dist/index.js`; tidak ada proses kedua.

## Perintah admin

Hanya admin, hanya chat pribadi:

| Perintah | Fungsi |
| --- | --- |
| `/importoctopuskeys` | Impor Secrets tunggal/JSON, tanpa argumen key |
| `/octopuspool` | Jumlah key, status, ID, dan job aktif; tidak menampilkan key |
| `/cekoctopuskey ID` | Cek autentikasi/model tanpa generate; tidak mereset low_credit |
| `/nonaktifoctopuskey ID` | Hentikan pemakaian untuk order baru |
| `/restoreoctopuskey ID` | Aktifkan kembali sesudah admin menyelesaikan masalah/isi saldo |
| `/octopusjobs` | Status order, refund, dan pengiriman terbaru |

Satu job aktif per key. Key valid belum tentu punya dana cukup.
`low_credit`/`invalid` tidak dipakai lagi sampai admin memulihkannya.
Key nonaktif tetap dapat dipakai untuk memantau job yang sebelumnya sudah diterima.

## Penagihan dan pencegahan submit ganda

- Rp18.000 dipotong sekali dalam transaksi yang sama dengan penyimpanan order.
- Hanya penolakan eksplisit kuota/autentikasi sebelum penerimaan yang memungkinkan
  rotasi ke key lain. Timeout, koneksi putus, HTTP 5xx, 429 submit, JSON rusak,
  atau respons tanpa ID **tidak** diulang.
- Task diterima disimpan dengan key asal, dipantau dan dipulihkan setelah restart.
  Gagal autentikasi setelah diterima: refund, tanpa submit pada key pengganti.
- Submit ambigu: refund pelanggan; key tetap terkunci untuk pemeriksaan manual.
  Jangan mengganti status terminal atau membuat ulang order tanpa bukti dari provider.
- Refund idempotent. Setelah refund, hasil terlambat tidak dikirim dan tidak
  menagih ulang. Pemantauan ID lama tetap berjalan untuk membebaskan key saat terminal.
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
