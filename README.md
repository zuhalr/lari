# Lari 8 minggu

Program lari pemula 8 minggu (lari-jalan 3× seminggu) dan latihan kekuatan 2× seminggu, dengan centang progres.

- **Alamat aplikasi:** https://zuhalr.github.io/lari/
- **Situs:** folder `docs/` (GitHub Pages dari branch `main`, folder `/docs`). Sumber di `src/`.
- **Data & login:** Firebase, proyek `lari-8-minggu` (akun robbani.zuhal@gmail.com), paket gratis Spark.
  Firestore asia-southeast2 (Jakarta), production mode, cache offline aktif. Login Google (pop-up).
- **Akses:** hanya `robbani.zuhal@gmail.com` yang bisa membaca dan menyimpan progres (`firestore.rules` dan `OWNER` di `src/app.js`).

## Mengubah aplikasi

```
npm install
node build.mjs      # hasil ke docs/app.js, versi app.js?v=… diperbarui otomatis
```

Lalu commit & push ke `main`.

Aturan keamanan: edit `firestore.rules`, salin ke Firebase console → Firestore → Rules → Publish.

## Data

Koleksi `progress`, satu dokumen per sesi (`lari-1-1` … `lari-8-3`, `kekuatan-1-1` … `kekuatan-8-2`):
`{ done: bool, date: "YYYY-MM-DD" | null, note: string (≤500), updatedAt: waktu server }`.
