# PRD — fusebox
**Local-First LLM Cost & Runaway Loop Firewall**

| Metadata | Detail |
|---|---|
| **Nama Produk** | `fusebox` |
| **Kategori** | Developer Tools / Local Reverse Proxy / AI FinOps |
| **Status** | v0.1.0 (MVP) |
| **Target Stack** | Golang (Core Proxy), SQLite (Pure-Go), React + TypeScript + Vite + Tailwind CSS |
| **Lisensi** | Open Source (MIT) |

---

## 1. Pengertian Sistem

**`fusebox`** adalah **local-first reverse proxy & cost firewall** untuk aplikasi yang terintegrasi dengan API LLM (OpenAI, Anthropic, Gemini, dan OpenRouter).

Jika sebagian besar *tool* observabilitas AI bekerja seperti laporan tagihan yang baru memberi tahu setelah anggaran terpakai, `fusebox` bekerja layaknya **kotak sekring listrik**. Sistem ini duduk di tengah jalur komunikasi antara aplikasi dan provider AI untuk memantau pemakaian token secara *real-time* sekaligus **memutus request secara otomatis** apabila terdeteksi *infinite loop*, lonjakan *retry*, *prompt* berukuran tidak wajar, atau pengeluaran yang melewati batas anggaran.

### Masalah yang Diselesaikan
* **Runaway Loop:** Bug pada *agent* atau logika rekursif yang terus memanggil API AI tanpa henti, baik saat pengujian maupun di *production*.
* **Tagihan Tak Terduga:** Tidak adanya batas biaya harian (*hard cap*) per fitur, *endpoint*, atau *user* di sisi aplikasi.
* **Keterlambatan Deteksi:** Peringatan dari provider umumnya baru masuk saat kuota atau saldo bulanan sudah hampir habis.

### Target Pengguna
* **Indie Hacker & Solo Developer** yang membangun produk SaaS berbasis AI dan membutuhkan kontrol biaya otomatis.
* **Tim Startup / Agency** yang mengelola beberapa proyek klien sekaligus dengan *API key* berbeda.
* **AI Engineer** yang sering bereksperimen dengan *multi-step agent* dan mekanisme *retry*.

---

## 2. Cara Kerja Sistem

Developer cukup mengarahkan `BASE_URL` provider AI ke alamat lokal `fusebox` (contoh: dari `https://api.openai.com/v1` menjadi `http://127.0.0.1:8080/v1/openai`).

### Alur Kerja Request (End-to-End)

```text
[ Aplikasi / AI Agent ]
          │
          ▼  (Header opsional: X-Fusebox-Project, X-Fusebox-User)
[ fusebox Reverse Proxy ]
          │
          ├──► 1. Firewall Engine (Kill Switch, Payload Guard, Loop Detector, Budget Check)
          │         │
          │         ├── [Melanggar Aturan] ──► Blokir (HTTP 429) + Kirim Notifikasi
          │         │
          │         └── [Aman] ──► 2. Forward ke Upstream Provider (OpenAI/Anthropic/Gemini/OpenRouter)
          │                                │
          │                                ▼
          └──◄ 3. Accounting Layer ◄── Respons / Stream (SSE) + Token Usage Metadata
                    │
                    ▼
          [ Database Lokal (SQLite WAL) ] ──► [ Local Dashboard UI ]
```

1. **Intersepsi Request (Proxy Layer):** Aplikasi mengirim *request* LLM ke endpoint `fusebox` dengan *header* opsional (`X-Fusebox-Project` atau `X-Fusebox-User`) untuk pelacakan biaya yang spesifik.
2. **Validasi & Pengecekan Aturan (Firewall Engine):** Sebelum diteruskan ke provider AI, `fusebox` mengevaluasi:
   * **Kill Switch:** Apakah pemutus darurat sedang aktif?
   * **Payload Guard:** Apakah ukuran payload atau estimasi token input melebihi batas aman?
   * **Loop Detection:** Apakah *payload/prompt* identik dikirim berulang kali dalam jendela waktu singkat?
   * **Budget Check:** Apakah total biaya hari ini (ditambah reservasi *in-flight*) sudah melewati batas (*hard cap*)?
3. **Keputusan (Allow / Block):**
   * **Jika melanggar:** Sekring putus. `fusebox` langsung menolak *request* dengan status `429 Too Many Requests` (respons JSON error sesuai format provider) **tanpa meneruskannya ke provider AI**, sehingga tidak menambah tagihan. Peringatan dikirim melalui webhook ke Telegram, Discord, atau Slack.
   * **Jika aman:** *Request* diteruskan ke API provider AI (*upstream*), mendukung respons *streaming* (SSE) maupun non-*streaming*.
4. **Pencatatan Token & Biaya (Accounting Layer):** Saat respons kembali, `fusebox` membaca *usage metadata* (token input, output, cache/reasoning, dan nama model), menghitung estimasi biaya berdasarkan tabel harga lokal, lalu menyimpannya ke database secara asinkron.
5. **Visualisasi & Kontrol (Dashboard UI):** Ringkasan biaya, jumlah *request* terblokir, status sekring (ARMED/TRIPPED), dan riwayat anomali ditampilkan secara *real-time* di dashboard lokal.

---

## 3. Fitur Utama (MVP Scope)

| Fitur | Deskripsi | Prioritas |
| --- | --- | --- |
| **Multi-Provider Proxy** | *Forwarding* transparan untuk format API OpenAI, Anthropic, Gemini, dan OpenRouter (termasuk *streaming* SSE). | P0 |
| **Hard Budget Cap** | Batas biaya harian per global, *project*, *model*, atau *user ID* dengan mode **Alert Only** atau **Hard Block**. | P0 |
| **Runaway Loop Detector** | Mendeteksi *hash prompt* kanonik yang berulang secara abnormal dalam *sliding window* disertai *cooldown*. | P0 |
| **Kill Switch Manual** | Tombol darurat di dashboard dan perintah CLI untuk memutus seluruh *request* keluar dalam satu klik. | P0 |
| **Local Dashboard (Dark Mode)** | Menampilkan total biaya hari ini, *request* terblokir, *breakdown* per model/project, dan log ringkas. | P1 |
| **Webhook Alert** | Notifikasi terdeduplikasi ke Discord, Telegram, atau Slack saat sekring putus atau pemakaian mencapai ambang peringatan (80%). | P1 |
| **Secret Redaction** | Secara *default* tidak menyimpan isi *prompt* sensitif maupun *API key* (termasuk query `?key=`) di log maupun database. | P1 |

---

## 4. Aturan Proteksi Default (`fusebox.yaml`)

```yaml
server:
  host: "127.0.0.1"
  port: 8080
  dashboard_enabled: true
  fail_mode: "fail_open" # fail_open | fail_closed
  max_body_bytes: 10485760

budget:
  daily_limit_usd: 5.00
  soft_warning_percent: 80
  mode: "hard_block" # alert_only | hard_block
  projects: {}
  users: {}
  models: {}

firewall:
  loop_detection:
    enabled: true
    max_identical_requests: 5
    window_seconds: 10
    cooldown_seconds: 60
  max_input_tokens: 32000
  inject_stream_usage: true

alerts:
  webhook_url: "" # Discord / Slack / Telegram / Generic HTTP endpoint
  cooldown_seconds: 60

privacy:
  redact_prompts: true
  store_api_keys: false
```

---

## 5. Arsitektur & Tech Stack

* **Core Proxy & Firewall Engine:** **Golang** — latensi rendah, stabil menangani koneksi *streaming* SSE konkuren, dan dikompilasi menjadi satu file *binary* (`single binary`, CGO-free).
* **Database Lokal:** **SQLite** pure-Go (`modernc.org/sqlite`) dalam mode WAL untuk konkurensi baca/tulis cepat tanpa instalasi eksternal, di belakang abstraksi interface `store.Store` yang siap diperluas ke PostgreSQL pada v0.2.
* **In-Memory Counter & Reservation:** Struktur data *in-memory* (`sync.RWMutex` / `atomic`) untuk evaluasi aturan `<1 ms` dan reservasi biaya *in-flight* anti-*race condition*.
* **Dashboard UI:** **React + TypeScript + Vite + Tailwind CSS** — di-*embed* langsung ke dalam binary Go menggunakan `go:embed`.

---

## 6. Non-Functional Requirements

* **Latensi Rendah:** Penambahan *overhead* waktu proses proxy di bawah `10 ms` (di luar waktu respons API provider).
* **Zero Data Leak:** Nilai `Authorization`, `x-api-key`, `x-goog-api-key`, dan parameter URL `?key=` diteruskan hanya di memori dan tidak pernah ditulis ke log ataupun database.
* **Localhost Hardening:** Bind default ke `127.0.0.1`, validasi `Host` & `Origin` (proteksi DNS rebinding & cross-site CSRF pada endpoint admin), serta autentikasi token lokal untuk CLI & mutasi admin.
* **Fail-Safe Option:** Konfigurasi perilaku saat storage mengalami gangguan (`fail_open` atau `fail_closed`).

---

## 7. Kriteria Keberhasilan (MVP)

* Developer dapat menjalankan `fusebox`, mengarahkan `BASE_URL`, dan melihat *request* pertama tercatat di dashboard dalam waktu kurang dari 3 menit.
* Ketika batas biaya harian, batas token input, kill switch, atau aturan *loop* terlampaui, *request* berikutnya terblokir secara konsisten dengan respons `429` tanpa diteruskan ke *upstream* provider.
* Sistem mampu memproses *streaming* SSE (OpenAI, Anthropic, Gemini, OpenRouter) tanpa memotong atau merusak alur teks respons.
