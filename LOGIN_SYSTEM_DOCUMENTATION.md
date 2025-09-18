# Sistem Login Admin - Dokumentasi

## ✅ Status: SELESAI - Menggunakan Database Tabel `admins`

Sistem login admin telah berhasil diupdate untuk menggunakan data dari tabel `admins` di database, bukan lagi menggunakan data dummy.

## 🔧 Perubahan yang Dilakukan

### 1. Model Admin (`lib/sequelize.js`)
```javascript
const Admin = sequelize.define("Admin", {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  username: { type: DataTypes.STRING, allowNull: false, unique: true },
  password: { type: DataTypes.STRING, allowNull: false },
  role: { type: DataTypes.ENUM("SUPER_ADMIN", "ADMIN"), defaultValue: "ADMIN" },
  is_active: { type: DataTypes.BOOLEAN, defaultValue: true }
}, {
  tableName: "admins",
  timestamps: true
});
```

### 2. API Login (`app/api/admin/login/route.js`)
- **Endpoint**: `POST /api/admin/login`
- **Fungsi**: Verifikasi username dan password dari database
- **Keamanan**: Menggunakan bcrypt untuk password hashing
- **Response**: Mengembalikan data admin yang berhasil login

### 3. Halaman Login (`app/admin/login/page.jsx`)
- **Perubahan**: Mengganti autentikasi dummy dengan API call
- **Storage**: Menyimpan data admin di localStorage
- **UI**: Menghapus informasi demo username/password

### 4. Script Database
- **`scripts/create-admin.js`**: Membuat admin default
- **`scripts/fix-database.js`**: Memperbaiki masalah database
- **`scripts/test-login.js`**: Test sistem login

## 🚀 Cara Menggunakan

### 1. Setup Database
```bash
# Perbaiki database (jika ada masalah)
npm run fix-db

# Buat admin default
npm run create-admin
```

### 2. Test Sistem Login
```bash
# Test login system
npm run test-login
```

### 3. Akses Login
- **URL**: `http://localhost:3000/admin/login`
- **Username**: `admin`
- **Password**: `admin123`

## 🔒 Fitur Keamanan

### Password Hashing
- Menggunakan bcrypt dengan salt rounds 10
- Password tidak disimpan dalam plain text
- Verifikasi password menggunakan `bcrypt.compare()`

### Validasi Input
- Username dan password wajib diisi
- Username harus unique di database
- Admin harus aktif (`is_active = true`)

### Role-Based Access
- **SUPER_ADMIN**: Akses penuh
- **ADMIN**: Akses terbatas
- Status aktif/non-aktif untuk kontrol akses

## 📊 Struktur Database

### Tabel `admins`
| Field | Type | Description |
|-------|------|-------------|
| id | UUID | Primary key |
| username | VARCHAR(255) | Username unik |
| password | VARCHAR(255) | Password ter-hash |
| role | ENUM | SUPER_ADMIN atau ADMIN |
| is_active | BOOLEAN | Status aktif |
| created_at | TIMESTAMP | Waktu dibuat |
| updated_at | TIMESTAMP | Waktu diupdate |

## 🧪 Test Results

```
🧪 Testing login system with admin data from database...
✅ Database connection established successfully.

📋 Test 1: Checking admin data in database...
✅ Admin found in database:
   - ID: 4afc4a85-0177-4a3a-b55e-66239bb12131
   - Username: admin
   - Role: SUPER_ADMIN
   - Is Active: true
   - Password Hash: $2b$10$.g5Sddg6uBdp6...

🔐 Test 2: Testing password verification...
✅ Password verification successful

🚀 Test 3: Simulating login process...
✅ Login simulation successful
   - Admin authenticated successfully

❌ Test 4: Testing wrong password...
✅ Wrong password correctly rejected

🎉 All login tests passed! System is using admin data from database correctly.
```

## 🔄 Flow Login

1. **User Input**: Admin memasukkan username dan password
2. **API Call**: Frontend mengirim data ke `/api/admin/login`
3. **Database Query**: API mencari admin berdasarkan username
4. **Password Verification**: Menggunakan bcrypt untuk verifikasi
5. **Response**: Mengembalikan data admin jika berhasil
6. **Storage**: Data admin disimpan di localStorage
7. **Redirect**: Mengalihkan ke dashboard admin

## 📝 Scripts Available

| Script | Command | Description |
|--------|---------|-------------|
| `fix-db` | `npm run fix-db` | Memperbaiki database |
| `create-admin` | `npm run create-admin` | Membuat admin default |
| `test-login` | `npm run test-login` | Test sistem login |
| `init-db` | `npm run init-db` | Inisialisasi database |

## ✅ Konfirmasi

Sistem login admin sekarang **100% menggunakan data dari tabel `admins`** di database, bukan lagi data dummy. Semua test telah berhasil dan sistem siap digunakan untuk produksi.
