# Pool akun Newtake

Pool ini terpisah dari Picsart dan provider lain. Membuat pool **tidak**
mengganti backend model atau menambahkan generate berbayar otomatis.

## Konfigurasi

- `RAILWAY_DATABASE_URL`: database bot yang sudah ada, bukan database panel.
- `SESSION_SECRET`: rahasia server yang stabil, minimal 16 karakter. Dipakai
  untuk menurunkan kunci AES-256-GCM khusus Newtake. Nilainya harus sama pada
  script setup dan proses bot. Mengubah/menghilangkannya membuat kredensial
  lama tidak dapat dibaca; jangan menggantinya sembarangan.
- `NEWTAKE_ACCOUNTS_JSON`: input operator sementara melalui Secrets, berupa
  array `refreshToken`, `webid`, dan `fpRequestId`, dengan `label` opsional.
  Uji nyata menunjukkan server refresh meminta `fpRequestId` melalui
  `X-LVT-FP-REQUEST-ID`. Gunakan data verifikasi sah dari browser akun sendiri,
  bukan nilai buatan. Jika belum tersedia atau sudah ditolak/kedaluwarsa,
  akun masuk status `challenge`, bukan dianggap siap. Masa berlaku ID ini
  belum dipastikan; perbarui lewat login/verifikasi resmi bila diminta.

Contoh struktur **tanpa kredensial asli**:

```json
[
  {"label": "Akun A", "refreshToken": "<isi-di-Secrets>", "webid": "<isi-di-Secrets>", "fpRequestId": "<dari-browser-akun-A>"},
  {"label": "Akun B", "refreshToken": "<isi-di-Secrets>", "webid": "<isi-di-Secrets>", "fpRequestId": "<dari-browser-akun-B>"}
]
```

Jangan menyimpan JSON berisi token dalam Git, mengirimnya ke Telegram, atau
memasukkan token sebagai argumen terminal. Setelah berhasil diimpor, input
JSON dapat dihapus dari Secrets; refresh token yang berotasi tetap disimpan
terenkripsi di database, bukan ditulis kembali ke input awal.

## Setup dan impor

Jalankan dari folder `telegram-bot`:

```sh
pnpm run setup:newtake-pool --apply
pnpm run setup:newtake-pool --apply --import --verify
```

`--verify` hanya memperbarui sesi dan memeriksa power; tidak membuat video.
Untuk memperbarui kredensial sebuah ID tanpa mengganti akun/job lain, isi JSON
dengan satu pasangan akun yang sama, lalu:

```sh
pnpm run setup:newtake-pool --apply --import --replace-id 1 --verify
```

Penggantian ditolak selama akun sedang digunakan atau terkunci pada submit.
Identitas provider yang sudah diketahui tidak boleh berubah.

## Perintah admin bot

Semua perintah hanya tersedia untuk admin di chat pribadi:

- `/newtakepool`: daftar aman tanpa token/webid.
- `/importnewtakeakun`: impor dari Secrets proses bot, bukan dari isi pesan.
- `/ceknewtakepool`: periksa sesi dan power akun aktif.
- `/ceknewtakeakun ID`: periksa satu akun.
- `/nonaktifnewtakeakun ID`: cegah pemilihan untuk job baru.
- `/restorenewtakeakun ID`: aktifkan kembali, kemudian periksa sesinya.

## Keamanan proses generate untuk integrasi berikutnya

- `acquire(power)` memilih dan mengunci satu akun secara atomik, kemudian
  memperbarui sesi/power. Quote saja tidak memeriksa saldo.
- `renew(lease)` mempertahankan reservasi saat menyiapkan media.
- `beginSubmit(lease)` wajib dipanggil **sebelum** POST berbayar.
- `markAccepted(lease, taskId)` mengikat task pada akun yang sama.
- `rejectSubmit(lease, reason)` hanya untuk penolakan eksplisit provider yang
  memastikan tidak ada task diterima. Jangan pakai untuk timeout, jaringan
  terputus, HTTP 500, atau respons submit yang tidak jelas.
- `credentialsForTask(taskId)` tetap mengambil sesi akun asal, termasuk jika
  operator menonaktifkan akun untuk job baru.
- `release(lease)` hanya berlaku sebelum submit. Submit yang tidak pasti tidak
  kedaluwarsa otomatis dan tidak boleh dipindahkan ke akun lain.
- `finishTask(taskId)` hanya setelah hasil terminal task yang sama dipastikan;
  akun harus dicek lagi sebelum dipakai kembali.

Pool bukan implementasi upload/generate pengguna atau jurnal billing bot.
Integrasi tersebut harus tetap menyimpan request/task, hasil pengiriman, dan
refund sendiri. Tidak ada akun dari HAR yang otomatis dimasukkan ke pool.
