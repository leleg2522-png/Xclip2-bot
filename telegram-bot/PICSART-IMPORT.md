# Impor token Picsart massal

Khusus admin di **chat pribadi** bot.

## Tempel satu atau banyak token

Gunakan `/addpicsartkey` (tetap mendukung label opsional), satu token per baris.
Alias: `/importpicsart`. Token cookie URL-encoded diterima.

## File TXT

Kirim file `.txt` UTF-8 dengan **caption `/importpicsart`** atau `/addpicsartkey`.
Isi satu token per baris, opsional label setelah spasi. Maksimum 100 baris nonkosong
dan 256 KB. TXT tanpa caption ini tetap masuk ke alur generate yang sudah ada.

## Keamanan dan penyimpanan

- Pesan/file sumber dihapus **sebelum** unduhan atau penyimpanan. Jika gagal dihapus,
  impor dibatalkan.
- Token dan detail error provider/database tidak dikirim kembali dalam ringkasan.
- Duplikat dalam input dan token yang sama di pool dilewati, tanpa mengubah akun lama.
- `picsart_token_imports` menyimpan **fingerprint SHA-256 saja**, bukan salinan token,
  untuk mencegah pengulangan impor setelah token di pool dirotasi provider.
- Akun baru tetap masuk `picsart_credentials` dengan pool awal `p100`; kategorisasi
  kredit tetap memakai perilaku Picsart yang sudah ada. Maksimal dua verifikasi serentak.
- Token lama yang sudah dirotasi **sebelum fitur ini ada**, serta dua token berbeda
  untuk akun Picsart yang sama, tidak selalu bisa dikenali sebagai akun yang sama.
- Verifikasi hanya dijalankan untuk akun baru. Gagal verifikasi tidak otomatis menghapus akun.
- Ringkasan: ditambahkan, duplikat, baris tidak valid, penyimpanan belum terkonfirmasi,
  verifikasi berhasil/gagal. Status akun dapat dilihat di `/picsartpool`.
- Impor berjalan di belakang handler Telegram agar batch besar tidak kena timeout update.
  Tidak menjalankan generate berbayar. Jika proses restart di tengah impor, kirim ulang
  sumber yang sama; data yang sudah tersimpan direkonsiliasi lewat fingerprint.
- Tidak ada retry otomatis pada insert/COMMIT yang hasilnya tidak pasti.

Skema fingerprint dibuat saat startup setelah tabel Picsart siap. Jangan menjalankan
bot kedua di Replit atau menginisialisasi tabel produksi sebelum rilis disetujui.

Tes lokal (schema PostgreSQL sementara pada database development):

`pnpm run test:picsart-import`
