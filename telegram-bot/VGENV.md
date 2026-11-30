# Xclip · 30 detik · 768p

Opsi baru di keluarga **Xclip**, harga **Rp4.000/video**. Tidak mengganti
MiniMax 15 detik, Newtake, atau provider lain. Mendukung foto awal + prompt dan
prompt saja, dengan rasio 9:16, 16:9, dan 1:1. Foto awal disesuaikan/crop ke rasio
yang dipilih. Output tidak melewati upscaler tambahan.

## Konfigurasi bot

- `VGENV_API_KEY`: project key Vgenv di lingkungan proses bot. Secrets workspace
  dan variabel Railway adalah lingkungan berbeda; pastikan key juga dikonfigurasi
  di layanan Railway sebelum memperbarui bot produksi.
- Database tetap database Railway bot yang sudah ada. Jurnal
  `vgenv_video_jobs` dibuat secara aditif pada startup. Bisa juga menjalankan,
  dari direktori `telegram-bot`:
  ```sh
  pnpm run setup:vgenv --apply
  ```
- Kontrol aktif/nonaktif menggunakan model `Xclip 30 detik` pada
  kontrol model admin yang sudah tersedia.
- Tidak perlu memasukkan token/cookie browser atau FP.

## Batas dan keamanan biaya

Pakai `/v3/long-videos`, model `base`, tier `fast`, duration `30`,
resolution `768p`. Endpoint `/v3/videos` biasa bukan jalur 30 detik.

Sebelum submit, periksa kemampuan akun, unggah foto ke asset project bila ada,
minta quote, dan periksa saldo CNY. Biaya provider dibatasi **¥0,60 CNY** per
video; harga atau mata uang yang tidak sesuai ditolak, bukan diterima diam-diam.
`price_limit` menyertakan mata uang, jumlah maksimum, dan versi katalog quote.

Key idempotensi dan request persis disimpan sebelum satu POST berbayar; ID job
disimpan setelah diterima. Tidak ada fallback provider atau pengulangan submit
otomatis. Polling memakai resource Long Videos yang sama. Jika perlu pemulihan,
gunakan ID di jurnal; jangan membuat job baru untuk menggantikan job yang belum
diketahui hasilnya.

Hasil diunduh dan diperiksa memakai ffprobe sebelum dikirim: durasi sekitar
30 detik, sisi pendek tepat 768 piksel, dan rasio sesuai pilihan. Metadata
`succeeded` saja belum cukup. Gagal generate, spesifikasi salah, atau gagal
kirim menghasilkan pengembalian penuh Rp4.000. Refund dijaga idempoten melalui
jurnal supaya percobaan ulang database tidak menambah saldo dua kali.

Jangan tampilkan API key, URL upload bertanda tangan, atau URL file Telegram
yang memuat token ke log/provider lain.

## Verifikasi

```sh
pnpm run test:vgenv --postgres
pnpm run test:video-menu
pnpm run test:model-availability
pnpm run test:parallel
pnpm exec tsc --noEmit
```

`--postgres` hanya menggunakan schema tes sementara di development DATABASE_URL.
Tes otomatis tidak membuat video provider berbayar.

Tes live berikut **membuat satu job berbayar** hanya bila belum ada jurnal tes
dan flag izin diberikan:

```sh
pnpm exec tsx scripts/test-vgenv-live.ts --allow-paid
```

Jurnal/hasil tes ada di direktori `generated-artifacts/vgenv-live` yang diabaikan
Git dan deployment. Jika jurnal sudah memiliki ID, menjalankan ulang hanya
memeriksa job yang sama. Jika ada jurnal tanpa ID, skrip menolak submit baru.
Jangan menghapus jurnal untuk mengulangi tes tanpa izin baru.

Dokumentasi: https://vgenv.com/developers/docs
