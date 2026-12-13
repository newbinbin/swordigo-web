# Chronicles of Aethelgard

Game web **2D Action-Adventure Platformer** bergaya *Metroidvania* yang terinspirasi dari nuansa dan mekanika inti *Swordigo*. Seluruh aset visual dan efek suara dirender secara langsung menggunakan **HTML5 Canvas 2D** dan **Web Audio API** (tanpa ketergantungan aset eksternal yang berisiko *missing asset*), serta dilengkapi backend **PHP murni + penyimpanan JSON** untuk *leaderboard* Top 10 dan *save/load* progres di jaringan lokal.

---

## Fitur Utama

1. **Eksplorasi Metroidvania 3 Zona Terhubung**
   - **Ruined Outskirts**: Reruntuhan hutan berkabut dengan altar checkpoint, peti *Batu Asah Kuno* (+5 Sword DMG), peti *Sepatu Zephyr* (membuka **Shadow Dash**), serta area rahasia *Kristal Hati* untuk pemain yang kembali dengan *Double Jump*.
   - **Sunken Cavern**: Gua kristal bawah tanah dengan jurang kristal, *Shadow Stalker*, *Stone Sentinel*, *Arcane Wisp* penembak proyektil, peti *Sigil Bersayap* (membuka **Double Jump**), dan *Grimoire Arcane* (+Max MP & +Magic DMG).
   - **Ancient Sanctum**: Kuil agung terkutuk penuh jebakan duri, *Sanctum Knight*, peti *Pedang Api Surya*, serta pertempuran bos multi-fase melawan **Malakor, Warden of the Sanctum** untuk merebut **Mahkota Fajar**.

2. **Kontrol & Pertarungan Responsif**
   - Platforming halus dengan *coyote time*, *jump buffering*, dan ketinggian lompatan variabel (*variable jump height*).
   - Tebasan pedang (*melee*) dengan *hitbox* jelas, *knockback*, *hit-flash*, dan *screen shake* ringan.
   - Sihir jarak jauh (*Arcane Bolt*) berbasis Mana yang beregenerasi otomatis maupun dari *orb* musuh.
   - *Invulnerability frames* (*i-frames*), sistem **Revival Souls** (nyawa), dan *respawn* adil di *Checkpoint Shrine* atau pijakan aman saat terkena bahaya jurang/duri.
   - Otomatis **Pause** saat tab browser berpindah atau jendela kehilangan fokus.

3. **Backend PHP + Penyimpanan JSON**
   - `api/leaderboard.php`: Mendukung `GET` (ambil Top 10 terurut) dan `POST` (validasi input, sanitasi nama, proteksi JSON rusak, serta `flock(..., LOCK_EX)` saat menulis ke `data/scores.json`).
   - `api/progress.php`: Menyimpan dan memuat progres petualangan per nama pemain di `data/saves.json` (dengan cadangan `localStorage` di browser).

---

## Kontrol Permainan

| Aksi | Tombol Keyboard |
|---|---|
| Gerak Kiri / Kanan | `A` / `D` atau `←` / `→` |
| Lompat / Double Jump | `Space`, `W`, `↑`, `Z`, atau `J` |
| Tebas Pedang (Melee) | `X` atau `K` |
| Tembak Sihir (*Arcane Bolt*, 20 MP) | `C` atau `L` |
| *Shadow Dash* (setelah terbuka) | `Shift` atau `V` |
| Buka Peti / Simpan & Pulih di Altar | `E` atau `F` (peti juga bisa ditebas pedang) |
| Jeda (*Pause*) | `P` atau `Esc` |
| Bisu / Aktifkan Suara | `M` |

---

## Struktur Proyek

```text
swordigo-web/
├── index.html                   # Halaman utama, HUD, modal UI & kontrol sentuh
├── style.css                    # Gaya visual tema fantasi kontras tinggi
├── game.js                      # Loop utama, fisika, AI musuh/bos, state & UI
├── js/
│   ├── audio.js                 # Synthesizer SFX berbasis Web Audio API
│   ├── world.js                 # Peta 3 zona terhubung, portal, peti & checkpoint
│   ├── entities.js              # Definisi pemain, musuh, kolisi & hitbox
│   ├── renderer.js              # Renderer Canvas 2D (parallax, partikel, sprite)
│   └── storage.js               # Integrasi Save/Load lokal & Fetch API PHP
├── api/
│   ├── leaderboard.php          # Endpoint GET/POST leaderboard Top 10 (LOCK_EX)
│   └── progress.php             # Endpoint GET/POST save progres pemain
├── data/
│   ├── scores.json              # Penyimpanan skor JSON (awal: [])
│   └── saves.json               # Penyimpanan save progres JSON (awal: [])
├── deploy/
│   └── swordigo-web.local.conf  # Contoh Virtual Host Apache2
└── README.md
```

---

## Panduan Deploy ke Debian Linux (Apache2 + PHP + JSON)

Berikut langkah lengkap untuk men-deploy game ini ke server Debian di jaringan lokal (misalnya dengan domain lokal `swordigo-web.local`):

### 1. Instalasi Paket Apache2 & PHP
```bash
sudo apt update
sudo apt install -y apache2 php libapache2-mod-php
```

Pastikan modul PHP aktif di Apache2:
```bash
sudo systemctl enable --now apache2
```

### 2. Salin File Proyek ke `/var/www/swordigo-web.local/public_html`
```bash
sudo mkdir -p /var/www/swordigo-web.local/public_html
sudo cp -r /path/ke/swordigo-web/* /var/www/swordigo-web.local/public_html/
```

### 3. Atur Kepemilikan (`www-data:www-data`) & Izin File/Folder
Folder `data/` dan file JSON di dalamnya harus dapat ditulis oleh user `www-data` (Apache/PHP), sedangkan file kode lainnya cukup dapat dibaca:
```bash
# Set kepemilikan ke user & group Apache2
sudo chown -R www-data:www-data /var/www/swordigo-web.local/public_html

# Atur izin standar untuk direktori (755) dan file (644)
sudo find /var/www/swordigo-web.local/public_html -type d -exec chmod 755 {} \;
sudo find /var/www/swordigo-web.local/public_html -type f -exec chmod 644 {} \;

# Beri izin tulis grup/owner pada folder data/ dan file JSON
sudo chmod 775 /var/www/swordigo-web.local/public_html/data
sudo chmod 664 /var/www/swordigo-web.local/public_html/data/*.json
```

### 4. Konfigurasi & Aktifkan Virtual Host Apache2
Salin contoh konfigurasi Virtual Host ke `/etc/apache2/sites-available/`:
```bash
sudo cp /var/www/swordigo-web.local/public_html/deploy/swordigo-web.local.conf /etc/apache2/sites-available/swordigo-web.local.conf
sudo a2ensite swordigo-web.local.conf
sudo apache2ctl configtest
sudo systemctl reload apache2
```

*(Opsional untuk jaringan lokal)* Tambahkan entri domain lokal di `/etc/hosts` pada komputer klien (atau DNS server lokal) mengarah ke IP server Debian:
```text
192.168.1.50   swordigo-web.local
```

### 5. Pengujian API Leaderboard (`GET` & `POST`)

#### Uji via `curl` dari Terminal
1. **Uji `GET` Leaderboard (saat kosong atau terisi):**
   ```bash
   curl -i http://swordigo-web.local/api/leaderboard.php
   ```
   Respons yang diharapkan (`200 OK`):
   ```json
   {"ok":true,"totalEntries":0,"scores":[]}
   ```

2. **Uji `POST` Mengirim Skor Baru:**
   ```bash
   curl -i -X POST http://swordigo-web.local/api/leaderboard.php \
     -H "Content-Type: application/json" \
     -d '{"name":"Aldric","score":2450,"level":4,"gold":180,"kills":14,"zone":"Ancient Sanctum","timeSeconds":215,"victory":true}'
   ```
   Respons yang diharapkan (`201 Created`):
   ```json
   {"ok":true,"rank":1,"entry":{...},"topScores":[...]}
   ```

3. **Verifikasi Ulang `GET` Leaderboard & Isi File JSON:**
   ```bash
   curl -s http://swordigo-web.local/api/leaderboard.php
   cat /var/www/swordigo-web.local/public_html/data/scores.json
   ```

4. **Pastikan Keamanan Folder `data/` via HTTP:**
   Akses langsung ke `http://swordigo-web.local/data/scores.json` harus ditolak (`403 Forbidden`) oleh aturan `<Directory .../data> Require all denied </Directory>` di Virtual Host.

#### Uji via Browser
1. Buka `http://swordigo-web.local/` di browser.
2. Pastikan indikator di kanan atas menampilkan `API: Siap`.
3. Klik tombol **🏆 Peringkat** untuk memverifikasi pembacaan `GET api/leaderboard.php`.
4. Mainkan game, lalu klik **💾 Simpan** atau selesaikan permainan (Menang / Game Over) dan kirim skor untuk memverifikasi `POST api/leaderboard.php`.
