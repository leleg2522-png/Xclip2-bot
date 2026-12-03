# Seedance 2.5 reguler — pool API key OctopusX sederhana

Mengganti **order baru** dari tombol `Seedance 2.5 Biasa` yang sebelumnya menuju Newtake.
Paket: **Rp18.000 / 30 detik / 480p / audio**, teks atau maksimum **10 gambar referensi**.
Rasio 16:9, 9:16, dan 1:1. Hasil diperiksa sebelum dikirim: durasi sekitar 30 detik,
sisi pendek 480 piksel, rasio sesuai, dan ada audio. Tidak ada upscale tersembunyi.

**Flash dan MAGI tidak berubah.** Worker Newtake lama tetap memulihkan order
historis dengan provider dan harga yang tersimpan; harga lama bukan harga order baru.
Nama provider hanya untuk admin/log, bukan menu atau hasil pelanggan.

## Konfigurasi Railway

- `RAILWAY_DATABASE_URL`: database bot yang sudah ada. Jangan mengganti database.
- `OCTOPUSX_API_KEY`: key yang sudah ada otomatis menjadi anggota pool.
  Untuk beberapa key, isi **satu key per baris** pada variabel yang sama.
  Opsional: key tambahan dapat dimasukkan sebagai array `OCTOPUSX_API_KEYS_JSON`.
  Tidak perlu secret enkripsi baru atau impor key melalui Telegram.
- `SESSION_SECRET`: tetap gunakan milik bot yang sudah ada, tanpa diubah.
  Ini hanya melindungi data order/gambar di database, bukan untuk menyimpan API key.
  Persiapan schema dari Replit tidak menulis data terenkripsi atau memerlukan
  kesamaan SESSION_SECRET Replit dengan Railway.
- Domain publik HTTPS Railway (`RAILWAY_PUBLIC_DOMAIN` otomatis) atau
  `PUBLIC_BASE_URL` yang mengarah ke server bot. Referensi gambar memerlukan domain ini.

Nilai rahasia tidak boleh ditempel di Telegram, kode, log, atau dokumentasi.
Tidak perlu mengubah `MAGE_API_KEY`, pool Newtake, Flash, atau MAGI.

## Persiapan database — tidak menjalankan bot

Jalankan dari folder `telegram-bot`; pool otomatis membaca key dari environment:

```sh
pnpm install --ignore-workspace --frozen-lockfile
pnpm run setup:octopusx -- --apply --verify
```

Persiapan memakai transaksi dan advisory lock. `octopusx_key_pool` menyimpan
**fingerprint, status, dan waktu pemakaian saja**, bukan nilai API key.
`octopusx_video_jobs` dan `octopusx_video_references` menyimpan order/gambar
untuk pemulihan dan pengaman saldo. API key tetap di environment.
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
| `/octopuspool` | Jumlah key, ID, status, serta key siap pakai; tanpa menampilkan key |
| `/cekoctopus ID` | Cek autentikasi/model satu key, tanpa generate |
| `/nonaktifoctopuskey ID` | Nonaktifkan key untuk order baru |
| `/restoreoctopuskey ID` | Aktifkan kembali setelah admin mengatasi masalah/isi kuota |
| `/octopusjobs` | Status order, refund, dan pengiriman terbaru |

Pemilihan key bergiliran berdasarkan waktu terakhir dipakai. Jika kuota atau
autentikasi **ditolak secara eksplisit sebelum job diterima**, lanjut ke key lain
tanpa memotong saldo pelanggan lagi. Key bermasalah dilewati sampai dipulihkan admin.
Jika semua key tidak tersedia, pelanggan mendapat refund penuh.
Key valid belum tentu punya dana cukup; cek autentikasi tidak mereset low_credit.
Key nonaktif tetap dipakai untuk polling task lamanya, bukan submit baru.
Jangan hapus key dari environment selama masih ada task diterima yang memakai key itu.

## Penagihan dan pencegahan submit ganda

- Rp18.000 dipotong sekali dalam transaksi yang sama dengan penyimpanan order.
- Rotasi hanya sesudah penolakan eksplisit sebelum penerimaan job.
  Timeout, koneksi putus, HTTP 5xx, 429 submit, JSON rusak, atau respons tanpa ID
  **tidak** memicu submit ulang atau pindah key.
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
