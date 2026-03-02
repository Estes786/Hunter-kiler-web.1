# Devil Hunting Web - Sovereign Reign Store

## Revenue Siege Engine | Super App untuk "Devil Hunting" Strategy

### Project Overview
- **Name**: Devil Hunting Web
- **Goal**: Platform super app untuk hunting bisnis lokal, menganalisis potensi lead dengan AI, manage CRM pipeline, dan generate WhatsApp outreach scripts. Didesain untuk strategi "Tembak Langsung" Rp 1.000.000 pertama.
- **Philosophy**: "Uang Dulu, Sempurna Kemudian." | "Akar Dalam, Cabang Tinggi"
- **Author**: GANI HYPHA Ecosystem

### URLs
- **Production**: https://devil-hunting-web.pages.dev
- **GitHub**: https://github.com/Estes786/Hunter-kiler-web.1
- **Sandbox**: (lihat GetServiceUrl)

### Features (v1.0)

#### 1. Dashboard Revenue Tracker
- KPI cards: Total Leads, Hot Leads, Contacted, Closed
- Revenue progress bar terhadap target $500 USD (Rp 7.8M)
- Progress ring visual
- Recent activity feed
- Quick action buttons

#### 2. Business Scanner (AI-Powered)
- Input data bisnis dari Google Maps (nama, kategori, rating, reviews, alamat, phone, website)
- AI Analysis via Groq (Llama-3.3-70b):
  - Lead Score (0-100)
  - Verdict: HOT_LEAD / WARM_LEAD / COLD_LEAD
  - Pain Points identification
  - Business Opportunities
  - Suggested Service & Price
  - Auto-generated WhatsApp Script (copy-paste ready)
  - Closing Tips & Urgency Angle
- Save lead ke CRM Pipeline

#### 3. Pipeline CRM (4-Stage Kanban)
- **New Leads**: Freshly scanned businesses
- **Contacted**: Sudah kirim pesan WA
- **Follow Up**: Perlu follow up
- **Closed/Won**: Deal berhasil
- Lead detail modal: update status, deal value, WhatsApp direct link
- Local storage fallback jika Supabase tidak tersedia

#### 4. AI Script Generator
- Generate 3 versi WhatsApp script:
  - Cold Intro - Pesan pertama
  - Follow Up - Setelah 1-2 hari tidak dibalas
  - Closing Push - Mendorong deal
- Customizable: nama bisnis, kategori, jasa, tone
- One-click copy to clipboard

#### 5. Service Arsenal
- 9 jasa siap jual dengan harga & estimasi waktu:
  - Instant Landing Page (Rp 250K / 1 jam)
  - Website Bisnis 5 Page (Rp 750K / 1-2 hari)
  - WA Auto-Reply Bot (Rp 400K / 2 jam)
  - Google Maps Optimize (Rp 150K / 30 menit)
  - AI Content Calendar (Rp 300K / 1 jam)
  - E-Catalog WA (Rp 200K / 1-2 jam)
  - Full Digital Package (Rp 1.5M / 3-5 hari)
  - Digital Invitation (Rp 50-200K / 1-2 jam)
  - QRIS & Bio Link Setup (Rp 150K / 30 menit)
- Revenue calculator: berapa deal untuk capai target
- Click-to-copy WhatsApp template per service

### Tech Stack
- **Frontend**: HTML + Tailwind CSS + Font Awesome + vanilla JS
- **Backend**: Hono v4 on Cloudflare Workers
- **AI Engine**: Groq (Llama-3.3-70b-versatile)
- **Database**: Supabase PostgreSQL (optional, with localStorage fallback)
- **Deployment**: Cloudflare Pages
- **Cost**: $0/month

### API Endpoints
| Method | Path | Description |
|--------|------|-------------|
| GET | `/` | Main app page |
| GET | `/api/health` | Health check |
| POST | `/api/ai/analyze-business` | AI-powered business analysis |
| POST | `/api/ai/generate-script` | Generate WA outreach scripts |
| GET | `/api/leads` | Get all leads |
| POST | `/api/leads` | Create new lead |
| PATCH | `/api/leads/:id` | Update lead status/deal value |
| DELETE | `/api/leads/:id` | Delete lead |
| GET | `/api/stats` | Dashboard statistics |

### Data Architecture
- **Supabase Table**: `hunting_leads`
  - id, business_name, category, rating, total_reviews, has_website, website_url, address, phone, score, verdict, suggested_service, suggested_price, whatsapp_script, status, deal_value, notes, created_at
- **Local Storage Fallback**: `huntingLeads` key

### User Guide
1. Buka Google Maps di HP
2. Cari bisnis lokal (restoran, salon, bengkel, dll) dengan rating tinggi tapi tanpa website
3. Masukkan datanya ke **Business Scanner**
4. Klik **SCAN & ANALYZE** - AI akan menganalisis potensi lead
5. Klik **Save Lead** untuk menyimpan ke pipeline
6. Copy **WhatsApp Script** dan kirim ke bisnis tersebut
7. Track progress di **Pipeline CRM**
8. Update status saat sudah contacted/follow up/closed
9. Monitor revenue di **Dashboard**

### Deployment
- **Platform**: Cloudflare Pages
- **Status**: ACTIVE
- **Secrets configured**: GROQ_API_KEY, SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
- **Last Updated**: 2 Maret 2026
