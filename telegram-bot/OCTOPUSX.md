# Seedance 2.5 reguler — pool key database dengan pengelolaan lewat bot

Mengganti **order baru** dari tombol `Seedance 2.5 Biasa` yang sebelumnya menuju Newtake.
Paket: **Rp15.000 / 30 detik / 480p / audio**, teks atau maksimum **10 gambar referensi**.
Rasio 16:9, 9:16, dan 1:1. Hasil diperiksa sebelum dikirim: durasi sekitar 30 detik,
sisi pendek 480 piksel, rasio sesuai, dan ada audio. Tidak ada upscale tersembunyi.

**Flash dan MAGI tidak berubah.** Worker Newtake lama tetap memulihkan order
historis dengan provider dan harga yang tersimpan; harga lama bukan harga order baru.
Nama provider hanya untuk admin/log, bukan menu atau hasil pelanggan.

## Input gambar dan prompt

- Pilih `Seedance 2.5 Biasa` → rasio → kirim hingga **10 gambar** JPG/PNG/WebP
  (maksimal 10 MB per file). Album didukung; gambar ke-11 ditolak sebelum diunduh.
- Tekan **Lanjut ke Prompt** setelah semua gambar selesai diperiksa.
  Tanpa gambar tetap dapat membuat video dari teks.
- Kirim prompt sebagai pesan biasa atau **file `.txt` UTF-8**, maksimal
  **30.000 karakter**. UTF-8 BOM diterima, baris baru dipertahankan.
- File kosong, biner, encoding rusak, format selain TXT, atau isi melebihi batas
  ditolak tanpa memulai order; isi terlalu panjang tidak dipotong.
- Prompt TXT yang selesai diunduh setelah batal/ganti sesi tidak memulai order.
  Prompt ganda tidak membuat dua order.

Perubahan TXT hanya untuk paket reguler ini; Flash, MAGI, dan paket P2/P3/P4
tetap memakai alurnya masing-masing. Harga order baru **Rp15.000 / 30 detik / 480p**.
Uji tanpa generasi berbayar: `pnpm run test:octopusx`.

## Konfigurasi Railway

- `RAILWAY_DATABASE_URL`: database bot yang sudah ada. Jangan mengganti database.
- **API key disimpan di database dan ditambah lewat bot**, bukan wajib di environment.
  Gunakan `/addoctopuskey` dalam chat pribadi admin. Perubahan langsung dapat dipakai,
  tanpa restart Railway.
- Opsional `OCTOPUSX_API_KEY` / `OCTOPUSX_API_KEYS_JSON`: hanya untuk impor otomatis
  key lama saat startup Railway. Setelah tersimpan di DB, key tidak bergantung
  pada variabel ini. Duplikat tidak mengaktifkan ulang key yang dinonaktifkan/low_credit.
- `SESSION_SECRET`: tetap gunakan milik bot yang sudah ada, tanpa diubah.
  Ini mengenkripsi API key dan data order/gambar di database.
  Persiapan schema dari Replit tidak menulis data terenkripsi atau memerlukan
  kesamaan SESSION_SECRET Replit dengan Railway.
- Domain publik HTTPS Railway (`RAILWAY_PUBLIC_DOMAIN` otomatis) atau
  `PUBLIC_BASE_URL` yang mengarah ke server bot. Referensi gambar memerlukan domain ini.

Jangan kirim key ke grup atau percakapan Agent. Impor melalui bot hanya di chat
pribadi admin. Pesan berisi key harus berhasil dihapus **sebelum** disimpan;
jika penghapusan gagal, impor dibatalkan. Respons/status tidak menampilkan key.
Tidak perlu mengubah `MAGE_API_KEY`, pool Newtake, Flash, atau MAGI.

## Persiapan database — tidak menjalankan bot

Jalankan dari folder `telegram-bot`:

```sh
pnpm install --ignore-workspace --frozen-lockfile
pnpm run setup:octopusx -- --apply --verify
```

Persiapan memakai transaksi dan advisory lock. `octopusx_key_pool` menyimpan
**nilai key terenkripsi**, fingerprint, status, serta waktu pemakaian.
`octopusx_video_jobs` dan `octopusx_video_references` menyimpan order/gambar
untuk pemulihan dan pengaman saldo.
Tidak mengubah saldo, transaksi pelanggan, atau pool lama.
Persiapan dari Replit **hanya mengubah schema**: menambahkan kolom `key_cipher`
untuk pool lama yang sebelumnya hanya menyimpan metadata, tanpa mengimpor
credential menggunakan SESSION_SECRET Replit yang bisa berbeda dari Railway.
Row metadata lama belum dapat dipakai sampai key diimpor.
Bot versi baru mengimpor key environment yang tersedia menggunakan SESSION_SECRET
Railway, atau admin memasukkannya lewat `/addoctopuskey`.
Pool kosong tidak menggagalkan startup; menambah key pertama tidak butuh restart.

`--verify` hanya memanggil katalog model untuk calon key environment: memastikan
autentikasi dan keberadaan Seedance 2.5, **bukan** saldo atau keberhasilan generate.
Pemeriksaan ini tidak mengimpor key ke DB dari Replit.

Kode perlu dirilis melalui proses Railway yang biasa setelah konfigurasi siap.
**Jangan menjalankan `npm start` di Replit:** bot produksi sudah berjalan di Railway.
Dockerfile bot tetap menargetkan `node dist/index.js`; tidak ada proses kedua.

## Perintah admin

Hanya admin, hanya chat pribadi:

| Perintah | Fungsi |
| --- | --- |
| `/addoctopuskey` diikuti key | Simpan satu/beberapa key terenkripsi; satu key per baris dalam pesan yang sama |
| `/octopuspool` | Jumlah key, ID, status, serta key siap pakai; tanpa menampilkan key |
| `/cekoctopus ID` | Cek autentikasi/model satu key, tanpa generate |
| `/nonaktifoctopuskey ID` | Nonaktifkan key untuk order baru |
| `/restoreoctopuskey ID` | Aktifkan kembali setelah admin mengatasi masalah/isi kuota |
| `/octopusjobs` | Status order, refund, dan pengiriman terbaru |

### Key sekali pakai

Setiap key hanya boleh menghasilkan **satu video berhasil**. Begitu provider
mengembalikan hasil video, key dikeluarkan dari pilihan order baru. Satu key
tidak dipakai untuk dua generasi bersamaan; order lain menunggu atau memakai
key lain. Kegagalan generate yang sudah terkonfirmasi terminal tidak menghabiskan
key. Submit ambigu tetap ditahan, bukan dipakai lagi atau disubmit ulang.

Credential dihapus otomatis setelah tidak ada job berjalan/ambigu yang masih
membutuhkannya. Fingerprint dan waktu habis dipakai tetap disimpan sebagai
penanda, bukan API key, sehingga restart, impor ulang, atau `/restoreoctopuskey`
tidak mengaktifkan key bekas. Job lama tetap dapat dipantau memakai credential
asal selama diperlukan. Hasil provider yang selesai setelah refund tetap
menghabiskan key tanpa menagih atau mengirim ulang.

Keberhasilan di sini berarti **video berhasil dibuat oleh provider**; kegagalan
pengiriman Telegram tetap mendapat refund tetapi tidak mengembalikan key bekas.
Saat worker versi baru berjalan, keberhasilan yang sudah tercatat dalam jurnal
order juga ditandai habis dipakai. Tes manual di luar jurnal bot tidak otomatis
dihitung sebagai riwayat order.

Pemilihan key yang belum terpakai berdasarkan waktu terakhir dipakai. Jika kuota atau
autentikasi **ditolak secara eksplisit sebelum job diterima**, lanjut ke key lain
tanpa memotong saldo pelanggan lagi. Key bermasalah dilewati sampai dipulihkan admin.
Jika semua key habis/tidak tersedia, pelanggan mendapat refund penuh.
Jika key yang sehat hanya sedang menangani job lain, order mengantre dulu.
Key valid belum tentu punya dana cukup; cek autentikasi tidak mereset low_credit.
Key nonaktif tetap dipakai untuk polling task lamanya, bukan submit baru.
Menghapus key environment tidak menghilangkan key DB atau memutus pemulihan task.
Jangan menghapus credential langsung dari DB saat ada task yang memakainya.

## Penagihan dan pencegahan submit ganda

- Rp15.000 dipotong sekali dalam transaksi yang sama dengan penyimpanan order baru.
- Order lama tidak dihitung ulang; refund mengikuti nilai `price` yang tersimpan
  saat order dibuat, termasuk order dengan harga lama Rp18.000.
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

Tarif provider berbasis token, bukan harga tetap 30 detik. Paket Rp15.000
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
