# Money Nest

Mini finance dashboard pribadi yang nyambung ke Google Apps Script + Google Sheets.

## 1. Setup lokal

```bash
npm install
cp .env.example .env.local
```

Isi `.env.local`:

```env
APPS_SCRIPT_URL=https://script.google.com/macros/s/xxxx/exec
```

Lalu jalankan:

```bash
npm run dev
```

Buka `http://localhost:3000`.

## 2. Deploy ke Vercel

1. Upload repo ini ke GitHub.
2. Import project di Vercel.
3. Tambahkan Environment Variable:
   - `APPS_SCRIPT_URL`
   - value: URL deployment Apps Script `/exec`
4. Deploy.

## 3. Fitur

- Quick input satu line.
- Pop-up sukses/error dari response Apps Script.
- Dashboard total uang, sisa budget, status aman/rawan.
- Edit budget per kantong.
- Set saldo wallet manual.
- Lihat transaksi terbaru.

## 4. Contoh input

```text
ayam geprek 25rb mandiri makan
kopi susu 18rb gopay kopi
es teh 8rb spay minum
ngelesi 150rb mandiri
rejeki ibu 100rb bsi
rani pinjam 50rb mandiri
rani bayar utang 50rb mandiri
tf 50rb mandiri gopay
topup 100rb mandiri spay
```
