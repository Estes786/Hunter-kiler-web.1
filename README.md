# Devil Hunter Web v2.0 - Sovereign Reign Store

## Revenue Siege Engine | Super App untuk Hunting Bisnis Lokal

### Project Overview
- **Name**: Devil Hunter Web v2.0
- **Goal**: Super App PRIBADI untuk hunting bisnis lokal, AI-powered business intelligence, CRM pipeline, WhatsApp outreach automation, dan demo website generator. Tools ethical hacking untuk cari revenue NYATA.
- **Philosophy**: "Uang Dulu, Sempurna Kemudian" | "Akar Dalam, Cabang Tinggi"
- **Author**: GANI HYPHA Ecosystem | Sovereign Reign Store
- **Version**: 2.0.0

### URLs
- **Production**: https://devil-hunting-web.pages.dev
- **GitHub**: https://github.com/Estes786/Hunter-kiler-web.1
- **Sandbox**: (via GetServiceUrl port 3000)

---

## Features (v2.0 - MAJOR UPGRADE)

### 1. Dashboard Revenue Tracker
- KPI cards: Total Leads, Hot Leads, Contacted, Closed, Close Rate
- Revenue progress ring + bar terhadap target $500 USD (Rp 7.8M)
- Recent activity feed
- Quick action buttons ke semua fitur

### 2. Area Business Hunter (NEW!)
- **Business Search by Area**: Input tipe bisnis + lokasi, AI generate list bisnis potensial
- **Market Gap Finder**: Analisis gap pasar di area tertentu
  - Area overview (digital adoption, competitor density)
  - Top niches dengan opportunity score
  - Quick wins yang bisa dieksekusi hari ini
  - Weekly target metrics
  - Hunting route recommendation
- Klik hasil hunter langsung auto-fill ke Scanner

### 3. Business Intel Scanner (Enhanced!)
- Input data bisnis dari Google Maps
- AI Analysis via Groq (Llama-3.3-70b) - ENHANCED:
  - Lead Score (0-100) + Confidence Level
  - Verdict: HOT_LEAD / WARM_LEAD / COLD_LEAD
  - Pain Points + Business Opportunities
  - **Upsell Path**: Step-by-step upsell strategy
  - **3 WhatsApp Scripts**: Cold Intro, Follow Up, Closing
  - **Objection Handling**: "Terlalu Mahal", "Nanti Dulu", "Sudah Punya"
  - Closing Tips + Urgency Angle + Red Flags
  - Best Time to Contact
- Save lead ke Supabase CRM Pipeline

### 4. Pipeline CRM (4-Stage Kanban)
- New → Contacted → Follow Up → Closed/Won
- Lead detail modal: update status, deal value, WA direct link
- Copy WhatsApp script langsung dari modal
- Supabase PostgreSQL + localStorage fallback

### 5. AI Script Generator v2 (Enhanced!)
- Generate **5 versi** WhatsApp script:
  1. Cold Intro
  2. Follow Up 1
  3. Follow Up 2 (value-first)
  4. Closing Push
  5. After Close (upsell/referral)
- Best send time + Do Not Do tips

### 6. Demo Website Generator (NEW!)
- AI generates full HTML landing page untuk prospect
- Input: nama bisnis, kategori, phone, alamat, layanan
- Output: Preview in-app + fullscreen view
- Gunakan untuk tunjukkan ke klien sebagai sample!

### 7. Service Arsenal
- 9 jasa siap jual dengan harga & waktu:
  - Landing Page (Rp 250K/1jam), Website 5 Page (Rp 750K/1-2hari)
  - WA Bot (Rp 400K/2jam), GMaps Optimize (Rp 150K/30min)
  - Content Calendar (Rp 300K/1jam), E-Catalog WA (Rp 200K/1-2jam)
  - Full Package (Rp 1.5M/3-5hari), Digital Invitation (Rp 50-200K)
  - QRIS & Bio Link (Rp 150K/30min)
- Revenue calculator
- Click-to-copy WA template per service

### 8. AI Tools (NEW!)
- **Competitive Intelligence**: Analisis kompetitor di area tertentu
  - Market overview, pricing benchmark
  - Competitive advantages & win strategy
- **Master System Prompt Generator**: Generate production-ready system prompt untuk AI Dev session baru

---

## Tech Stack
- **Frontend**: HTML + Tailwind CSS CDN + Font Awesome + Vanilla JS
- **Backend**: Hono v4 on Cloudflare Workers
- **AI Engine**: Groq (Llama-3.3-70b-versatile)
- **Database**: Supabase PostgreSQL (with localStorage fallback)
- **Deployment**: Cloudflare Pages
- **Cost**: $0/month

## API Endpoints (v2.0)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/` | Main super app page |
| GET | `/api/health` | Health check + feature list |
| POST | `/api/maps/search` | AI-enriched business search by area |
| POST | `/api/ai/market-gap` | Market gap analysis for area |
| POST | `/api/ai/analyze-business` | Enhanced AI business analysis |
| POST | `/api/ai/generate-script` | Generate 5 WA scripts |
| POST | `/api/ai/generate-demo` | Generate demo landing page HTML |
| POST | `/api/ai/generate-master-prompt` | Generate master system prompt |
| POST | `/api/ai/competitive-intel` | Competitive intelligence analysis |
| GET | `/api/leads` | Get all leads |
| POST | `/api/leads` | Create new lead |
| PATCH | `/api/leads/:id` | Update lead |
| DELETE | `/api/leads/:id` | Delete lead |
| GET | `/api/stats` | Dashboard statistics |

## Database Setup

**Run this SQL di Supabase SQL Editor:**
```
https://app.supabase.com/project/drhitwkbkdnnepnnqbmo/sql
```

File: `migrations/001_hunting_leads.sql`

## Credentials (JANGAN COMMIT!)
Lihat file `.dev.vars` atau `CREDENTIALS.md` terpisah.

## User Guide: Workflow Hunting

1. **Buka Google Maps** di HP
2. Cari bisnis lokal dengan rating tinggi tapi TANPA website
3. **Area Hunter**: Masukkan area target → AI cari bisnis potensial
4. **Scanner**: Input data bisnis → AI analisis lead score + generate script
5. **Save Lead**: Simpan ke pipeline CRM
6. **Generate Demo**: Buat preview website untuk prospect
7. **Copy Script**: Copy WA script + kirim ke bisnis
8. **Track Progress**: Pipeline CRM → update status
9. **Close Deal**: Update deal value → revenue tracker auto-update

## Deployment
- **Platform**: Cloudflare Pages
- **Status**: ACTIVE
- **CF Project**: devil-hunting-web
- **Secrets**: GROQ_API_KEY, SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
- **Last Updated**: 2 Maret 2026
- **Version**: 2.0.0

---

## Next Steps (Recommended)
1. **[ ] Run migrations** di Supabase SQL Editor
2. **[ ] Test Groq AI** - scan bisnis nyata
3. **[ ] Real Google Maps integration** - Google Places API key
4. **[ ] WhatsApp Bot CRM** - auto-reply chatbot
5. **[ ] Payment Integration** - Duitku/Midtrans
6. **[ ] Multi-user auth** - Supabase Auth
7. **[ ] Analytics dashboard** - charts/graphs
8. **[ ] Mobile PWA** - installable app

---

*Devil Hunter Web v2.0 | GANI HYPHA Sovereign Reign Store | 2 Maret 2026*
*"Uang Dulu, Sempurna Kemudian" — Gyss!*
