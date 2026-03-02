import { Hono } from 'hono'
import { cors } from 'hono/cors'

type Bindings = {
  GROQ_API_KEY: string
  SUPABASE_URL: string
  SUPABASE_ANON_KEY: string
  SUPABASE_SERVICE_ROLE_KEY: string
}

const app = new Hono<{ Bindings: Bindings }>()
app.use('/api/*', cors())

// ============================================================
// HELPER: Call Groq AI
// ============================================================
async function callGroq(apiKey: string, prompt: string, temp = 0.7, maxTokens = 3000): Promise<any> {
  const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: prompt }],
      temperature: temp,
      max_tokens: maxTokens
    })
  })
  const data: any = await resp.json()
  return data.choices?.[0]?.message?.content || ''
}

function parseJSON(text: string): any {
  try {
    const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
    return JSON.parse(cleaned)
  } catch {
    return null
  }
}

// ============================================================
// HELPER: Supabase
// ============================================================
function sbHeaders(key: string) {
  return { 'apikey': key, 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json', 'Prefer': 'return=representation' }
}

// ============================================================
// API: Health
// ============================================================
app.get('/api/health', (c) => c.json({
  status: 'ok', app: 'Devil Hunter Web', version: '2.0.0',
  features: ['business-scanner', 'ai-analysis', 'crm-pipeline', 'script-generator', 'google-maps-scraper', 'demo-generator', 'market-gap-finder', 'wa-crm-prep', 'master-prompt-generator'],
  philosophy: 'Uang Dulu, Sempurna Kemudian | Akar Dalam, Cabang Tinggi'
}))

// ============================================================
// API: Google Maps Business Search (via Places API Text Search alternative)
// Uses a web scraping proxy approach since we can't use Maps JS API server-side
// ============================================================
app.post('/api/maps/search', async (c) => {
  const { query, location } = await c.req.json()
  const apiKey = c.env.GROQ_API_KEY
  if (!apiKey) return c.json({ error: 'GROQ not configured' }, 500)

  // Since we can't directly call Google Maps API from Workers without a key,
  // we use AI to simulate enriched search results based on user's Google Maps research
  const prompt = `Kamu adalah expert business intelligence analyst Indonesia.

User sedang mencari bisnis di Google Maps dengan query: "${query}" di area "${location || 'Indonesia'}".

Berikan 8 contoh bisnis REALISTIS yang kemungkinan besar ada di area tersebut. Untuk setiap bisnis, generate data yang masuk akal berdasarkan pola bisnis lokal Indonesia.

Format JSON array:
[
  {
    "name": "Nama Bisnis",
    "category": "Kategori (Restoran/Cafe/Salon/Bengkel/dll)",
    "rating": 4.5,
    "totalReviews": 120,
    "address": "Alamat lengkap yang realistis",
    "phone": "08xxxxxxxxxx",
    "hasWebsite": false,
    "websiteUrl": "",
    "openHours": "08:00 - 22:00",
    "priceLevel": "$$",
    "potentialScore": 75,
    "digitalGap": "HIGH/MEDIUM/LOW",
    "estimatedMonthlyCustomers": 500,
    "painPointPreview": "Deskripsi singkat pain point utama"
  }
]

PENTING: 
- Buat data REALISTIS sesuai konteks bisnis lokal Indonesia
- Variasi hasWebsite (mayoritas false untuk UMKM)
- Rating realistis (3.5-5.0)
- Jawab HANYA JSON array valid tanpa markdown`

  try {
    const content = await callGroq(apiKey, prompt, 0.8)
    const businesses = parseJSON(content)
    if (businesses && Array.isArray(businesses)) {
      return c.json({ success: true, businesses, source: 'ai-enriched', note: 'Data digenerate berdasarkan pola bisnis lokal. Untuk data akurat, verifikasi di Google Maps.' })
    }
    return c.json({ success: true, businesses: [], raw: content })
  } catch (err: any) {
    return c.json({ error: err.message }, 500)
  }
})

// ============================================================
// API: Market Gap Finder - AI analyzes area for opportunity
// ============================================================
app.post('/api/ai/market-gap', async (c) => {
  const { area, existingBusinesses, budget } = await c.req.json()
  const apiKey = c.env.GROQ_API_KEY
  if (!apiKey) return c.json({ error: 'GROQ not configured' }, 500)

  const prompt = `Kamu adalah "Devil Hunter" Market Intelligence Agent untuk konsultan digital Indonesia.

AREA TARGET: ${area}
BUDGET KLIEN: ${budget || 'Rp 250K - 1.5M'}
BISNIS YANG SUDAH ADA DI AREA: ${existingBusinesses || 'Belum disurvey'}

Analisis GAP MARKET di area ini dan berikan rekomendasi bisnis mana yang paling potensial untuk ditawari jasa digital.

Format JSON:
{
  "areaAnalysis": {
    "totalEstimatedBusiness": 0,
    "digitalAdoptionRate": "LOW/MEDIUM/HIGH",
    "competitorDensity": "LOW/MEDIUM/HIGH",
    "bestDayToVisit": "Senin-Jumat (pagi) atau Sabtu (siang)",
    "peakBusinessHours": "10:00-14:00"
  },
  "topNiches": [
    {
      "niche": "Nama Niche",
      "opportunity": "HIGH/MEDIUM/LOW",
      "reason": "Alasan singkat",
      "avgDealSize": "Rp XXX.XXX",
      "closingRate": "XX%",
      "bestApproach": "Strategi pendekatan"
    }
  ],
  "quickWins": [
    "Daftar 5 quick win yang bisa langsung dieksekusi hari ini"
  ],
  "avoidList": [
    "Daftar tipe bisnis yang sebaiknya dihindari dan alasannya"
  ],
  "weeklyTarget": {
    "leadsToScan": 20,
    "contactsToMake": 10,
    "demosToSend": 5,
    "dealsToClose": 2,
    "estimatedRevenue": "Rp X.XXX.XXX"
  },
  "huntingRoute": "Rekomendasi rute hunting fisik di area ini (bisa jalan kaki/motor)"
}

PENTING: Jawab HANYA dalam JSON valid. Analisis harus realistis untuk konteks UMKM Indonesia.`

  try {
    const content = await callGroq(apiKey, prompt, 0.7)
    const analysis = parseJSON(content)
    if (analysis) return c.json({ success: true, analysis })
    return c.json({ success: true, analysis: { raw: content } })
  } catch (err: any) {
    return c.json({ error: err.message }, 500)
  }
})

// ============================================================
// API: Enhanced Business Analysis
// ============================================================
app.post('/api/ai/analyze-business', async (c) => {
  const body = await c.req.json()
  const { businessName, category, rating, totalReviews, hasWebsite, websiteUrl, address, phone } = body
  const apiKey = c.env.GROQ_API_KEY
  if (!apiKey) return c.json({ error: 'GROQ_API_KEY not configured' }, 500)

  const prompt = `Kamu adalah "Devil Hunter" - AI Sales Intelligence Agent ELITE untuk konsultan digital Indonesia.

BISNIS TARGET:
- Nama: ${businessName}
- Kategori: ${category}
- Rating: ${rating}/5 (${totalReviews} reviews)
- Website: ${hasWebsite ? websiteUrl : 'TIDAK ADA'}
- Alamat: ${address}
- Telepon: ${phone}

Lakukan analisis MENDALAM dan berikan intel yang ACTIONABLE:

Format JSON:
{
  "score": 0-100,
  "verdict": "HOT_LEAD/WARM_LEAD/COLD_LEAD",
  "confidenceLevel": "HIGH/MEDIUM/LOW",
  "painPoints": ["3 pain point spesifik"],
  "opportunities": ["3 peluang jasa yang bisa ditawarkan"],
  "competitorAnalysis": "Analisis singkat kompetitor di area yang sama",
  "suggestedService": "Jasa UTAMA yang paling cocok",
  "suggestedPrice": "Range harga IDR",
  "upsellPath": ["Path upsell dari jasa pertama ke jasa berikutnya"],
  "estimatedROI": "Estimasi ROI untuk klien jika menggunakan jasa kita",
  "whatsappScript": "Script WhatsApp PERSONAL dan high-converting (3 paragraf, Bahasa Indonesia natural)",
  "followUpScript": "Script follow up jika tidak dibalas",
  "closingScript": "Script closing push",
  "closingTips": "Tips closing khusus untuk tipe bisnis ini",
  "urgencyAngle": "Angle urgency yang relevan",
  "objectionHandling": {
    "tooExpensive": "Handling jika bilang mahal",
    "notNow": "Handling jika bilang nanti dulu",
    "alreadyHave": "Handling jika bilang sudah punya"
  },
  "bestTimeToContact": "Waktu terbaik untuk menghubungi bisnis ini",
  "redFlags": ["Red flag yang harus diwaspadai"]
}

PENTING: Jawab HANYA dalam JSON valid tanpa markdown.`

  try {
    const content = await callGroq(apiKey, prompt, 0.7)
    const analysis = parseJSON(content)
    if (analysis) return c.json({ success: true, analysis })
    return c.json({ success: true, analysis: { raw: content } })
  } catch (err: any) {
    return c.json({ error: err.message }, 500)
  }
})

// ============================================================
// API: AI Script Generator (Enhanced)
// ============================================================
app.post('/api/ai/generate-script', async (c) => {
  const { businessName, category, service, tone } = await c.req.json()
  const apiKey = c.env.GROQ_API_KEY
  if (!apiKey) return c.json({ error: 'GROQ not configured' }, 500)

  const prompt = `Buat script WhatsApp outreach ELITE untuk bisnis "${businessName}" (${category}).
Jasa: ${service} | Tone: ${tone || 'Professional & Friendly'}

Buat 5 versi script + tips:
1. "coldIntro" - Pesan pertama kali (max 3 paragraf, personal, jangan jualan langsung)
2. "followUp" - Follow up 1-2 hari (reminder halus)
3. "followUp2" - Follow up kedua 3-5 hari (value-first approach)
4. "closingPush" - Closing dengan urgency
5. "afterClose" - Pesan setelah deal (untuk upsell/referral)

Format JSON:
{
  "coldIntro": "...",
  "followUp": "...",
  "followUp2": "...",
  "closingPush": "...",
  "afterClose": "...",
  "tips": "Tips tambahan",
  "bestSendTime": "Waktu terbaik kirim pesan ini",
  "doNotDo": "Yang JANGAN dilakukan saat outreach ke tipe bisnis ini"
}

PENTING: Jawab HANYA dalam JSON valid. Script dalam Bahasa Indonesia natural & personal.`

  try {
    const content = await callGroq(apiKey, prompt, 0.8)
    const scripts = parseJSON(content)
    if (scripts) return c.json({ success: true, scripts })
    return c.json({ success: true, scripts: { raw: content } })
  } catch (err: any) {
    return c.json({ error: err.message }, 500)
  }
})

// ============================================================
// API: Demo Website Generator - AI generates HTML preview
// ============================================================
app.post('/api/ai/generate-demo', async (c) => {
  const { businessName, category, phone, address, services, colorTheme } = await c.req.json()
  const apiKey = c.env.GROQ_API_KEY
  if (!apiKey) return c.json({ error: 'GROQ not configured' }, 500)

  const prompt = `Buat landing page HTML LENGKAP dan PROFESIONAL untuk bisnis ini:

BISNIS: ${businessName}
KATEGORI: ${category}
PHONE/WA: ${phone}
ALAMAT: ${address}
LAYANAN: ${services || 'Akan diisi nanti'}
WARNA TEMA: ${colorTheme || 'Modern dark blue + gold accent'}

REQUIREMENTS:
1. Single page HTML lengkap dengan inline CSS dan JS
2. Responsive mobile-first design
3. Gunakan Tailwind CSS via CDN
4. Sections: Hero, About, Services/Menu, Testimonials (fake tapi realistis), Contact/WhatsApp CTA, Footer
5. WhatsApp button floating di kanan bawah
6. Animasi smooth scroll
7. Font Google Fonts
8. Color scheme sesuai kategori bisnis
9. Bahasa Indonesia
10. HARUS ada meta tags SEO

PENTING: Output HANYA raw HTML lengkap dari <!DOCTYPE html> sampai </html>. TANPA markdown code blocks.`

  try {
    const html = await callGroq(apiKey, prompt, 0.8, 4000)
    // Clean up any markdown artifacts
    const cleanHtml = html.replace(/^```html?\n?/i, '').replace(/\n?```$/i, '').trim()
    return c.json({ success: true, html: cleanHtml, businessName })
  } catch (err: any) {
    return c.json({ error: err.message }, 500)
  }
})

// Preview generated demo
app.get('/api/demo/preview/:id', async (c) => {
  // For now, return from query param (in future from Supabase)
  const html = c.req.query('html')
  if (html) {
    return c.html(decodeURIComponent(html))
  }
  return c.html('<html><body><h1>Demo not found</h1></body></html>')
})

// ============================================================
// API: Master System Architect Prompt Generator
// ============================================================
app.post('/api/ai/generate-master-prompt', async (c) => {
  const { projectType, features, techStack, targetMarket } = await c.req.json()
  const apiKey = c.env.GROQ_API_KEY
  if (!apiKey) return c.json({ error: 'GROQ not configured' }, 500)

  const prompt = `Kamu adalah Master System Architect yang membuat PRODUCTION-READY system prompts.

PROJECT: ${projectType || 'Web Application for Indonesian UMKM'}
FEATURES: ${features || 'Landing page, CRM, AI chat, Payment'}
TECH STACK: ${techStack || 'Hono + Cloudflare Workers + Supabase + Tailwind'}
TARGET MARKET: ${targetMarket || 'UMKM Indonesia'}

Buat MASTER SYSTEM PROMPT yang bisa langsung di-copy-paste ke AI Developer session baru. Prompt harus mencakup:

1. Project identity & context
2. Architecture overview
3. File structure  
4. API endpoints specification
5. Database schema
6. Deployment instructions
7. TODO list prioritized
8. Credential placeholders
9. Testing checklist
10. Git workflow

Format: Markdown document yang comprehensive dan actionable.
Output dalam Bahasa Indonesia mixed English (untuk technical terms).`

  try {
    const content = await callGroq(apiKey, prompt, 0.7, 4000)
    return c.json({ success: true, prompt: content })
  } catch (err: any) {
    return c.json({ error: err.message }, 500)
  }
})

// ============================================================
// API: Competitive Intelligence 
// ============================================================
app.post('/api/ai/competitive-intel', async (c) => {
  const { businessName, category, area } = await c.req.json()
  const apiKey = c.env.GROQ_API_KEY
  if (!apiKey) return c.json({ error: 'GROQ not configured' }, 500)

  const prompt = `Sebagai Competitive Intelligence Agent, analisis lanskap kompetitif untuk:

BISNIS: ${businessName}
KATEGORI: ${category}
AREA: ${area}

Format JSON:
{
  "marketOverview": "Overview pasar di area ini untuk kategori ini",
  "estimatedCompetitors": 0,
  "digitalMaturity": "LOW/MEDIUM/HIGH - seberapa digital kompetitor di area ini",
  "pricingBenchmark": {
    "landingPage": "Rp XXX - XXX",
    "website": "Rp XXX - XXX",
    "socialMedia": "Rp XXX - XXX",
    "fullPackage": "Rp XXX - XXX"
  },
  "competitiveAdvantages": ["Keunggulan kita vs agency lokal"],
  "threats": ["Ancaman yang harus diwaspadai"],
  "differentiators": ["Cara membedakan diri dari kompetitor"],
  "winStrategy": "Strategi menang melawan agency lokal yang sudah ada"
}

PENTING: Jawab HANYA JSON valid. Analisis realistis untuk konteks Indonesia.`

  try {
    const content = await callGroq(apiKey, prompt, 0.7)
    const intel = parseJSON(content)
    if (intel) return c.json({ success: true, intel })
    return c.json({ success: true, intel: { raw: content } })
  } catch (err: any) {
    return c.json({ error: err.message }, 500)
  }
})

// ============================================================
// API: Supabase CRUD for leads
// ============================================================
app.post('/api/leads', async (c) => {
  const lead = await c.req.json()
  const supabaseUrl = c.env.SUPABASE_URL
  const supabaseKey = c.env.SUPABASE_SERVICE_ROLE_KEY || c.env.SUPABASE_ANON_KEY
  if (!supabaseUrl || !supabaseKey) return c.json({ error: 'Supabase not configured' }, 500)

  try {
    const resp = await fetch(`${supabaseUrl}/rest/v1/hunting_leads`, {
      method: 'POST', headers: sbHeaders(supabaseKey), body: JSON.stringify(lead)
    })
    const data = await resp.json()
    return c.json({ success: true, data })
  } catch (err: any) {
    return c.json({ error: err.message }, 500)
  }
})

app.get('/api/leads', async (c) => {
  const supabaseUrl = c.env.SUPABASE_URL
  const supabaseKey = c.env.SUPABASE_SERVICE_ROLE_KEY || c.env.SUPABASE_ANON_KEY
  if (!supabaseUrl || !supabaseKey) return c.json({ error: 'Supabase not configured' }, 500)

  try {
    const resp = await fetch(`${supabaseUrl}/rest/v1/hunting_leads?order=created_at.desc&limit=200`, {
      headers: { 'apikey': supabaseKey, 'Authorization': `Bearer ${supabaseKey}` }
    })
    const data = await resp.json()
    return c.json({ success: true, data })
  } catch (err: any) {
    return c.json({ error: err.message }, 500)
  }
})

app.patch('/api/leads/:id', async (c) => {
  const id = c.req.param('id')
  const updates = await c.req.json()
  const supabaseUrl = c.env.SUPABASE_URL
  const supabaseKey = c.env.SUPABASE_SERVICE_ROLE_KEY || c.env.SUPABASE_ANON_KEY
  if (!supabaseUrl || !supabaseKey) return c.json({ error: 'Supabase not configured' }, 500)

  try {
    const resp = await fetch(`${supabaseUrl}/rest/v1/hunting_leads?id=eq.${id}`, {
      method: 'PATCH', headers: sbHeaders(supabaseKey), body: JSON.stringify(updates)
    })
    const data = await resp.json()
    return c.json({ success: true, data })
  } catch (err: any) {
    return c.json({ error: err.message }, 500)
  }
})

app.delete('/api/leads/:id', async (c) => {
  const id = c.req.param('id')
  const supabaseUrl = c.env.SUPABASE_URL
  const supabaseKey = c.env.SUPABASE_SERVICE_ROLE_KEY || c.env.SUPABASE_ANON_KEY
  if (!supabaseUrl || !supabaseKey) return c.json({ error: 'Supabase not configured' }, 500)

  try {
    await fetch(`${supabaseUrl}/rest/v1/hunting_leads?id=eq.${id}`, {
      method: 'DELETE', headers: { 'apikey': supabaseKey, 'Authorization': `Bearer ${supabaseKey}` }
    })
    return c.json({ success: true })
  } catch (err: any) {
    return c.json({ error: err.message }, 500)
  }
})

// ============================================================
// API: Stats
// ============================================================
app.get('/api/stats', async (c) => {
  const supabaseUrl = c.env.SUPABASE_URL
  const supabaseKey = c.env.SUPABASE_SERVICE_ROLE_KEY || c.env.SUPABASE_ANON_KEY
  const emptyStats = { totalLeads: 0, hotLeads: 0, warmLeads: 0, coldLeads: 0, contacted: 0, closed: 0, totalRevenue: 0 }
  if (!supabaseUrl || !supabaseKey) return c.json({ success: true, stats: emptyStats })

  try {
    const resp = await fetch(`${supabaseUrl}/rest/v1/hunting_leads?select=*`, {
      headers: { 'apikey': supabaseKey, 'Authorization': `Bearer ${supabaseKey}` }
    })
    const leads: any[] = await resp.json() as any[]
    if (!Array.isArray(leads)) return c.json({ success: true, stats: emptyStats })
    return c.json({
      success: true, stats: {
        totalLeads: leads.length,
        hotLeads: leads.filter((l: any) => l.verdict === 'HOT_LEAD').length,
        warmLeads: leads.filter((l: any) => l.verdict === 'WARM_LEAD').length,
        coldLeads: leads.filter((l: any) => l.verdict === 'COLD_LEAD').length,
        contacted: leads.filter((l: any) => ['contacted', 'follow_up', 'closed'].includes(l.status)).length,
        closed: leads.filter((l: any) => l.status === 'closed').length,
        totalRevenue: leads.filter((l: any) => l.status === 'closed').reduce((s: number, l: any) => s + (l.deal_value || 0), 0)
      }
    })
  } catch {
    return c.json({ success: true, stats: emptyStats })
  }
})

// ============================================================
// MAIN HTML - DEVIL HUNTER WEB V2.0 SUPER APP
// ============================================================
app.get('/', (c) => c.html(getMainHTML()))

function getMainHTML(): string {
  return `<!DOCTYPE html>
<html lang="id" class="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Devil Hunter Web v2.0 | Sovereign Reign Store</title>
  <meta name="description" content="Super App untuk hunting bisnis lokal, AI-powered business analysis, CRM pipeline, dan WhatsApp outreach automation.">
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.5.0/css/all.min.css" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=Playfair+Display:wght@700;800;900&display=swap" rel="stylesheet">
  <script>
    tailwind.config = {
      darkMode: 'class',
      theme: { extend: { colors: {
        brand: {50:'#fef2f2',100:'#fee2e2',200:'#fecaca',300:'#fca5a5',400:'#f87171',500:'#ef4444',600:'#dc2626',700:'#b91c1c',800:'#991b1b',900:'#7f1d1d'},
        dark: {50:'#f8fafc',100:'#f1f5f9',200:'#e2e8f0',300:'#cbd5e1',400:'#94a3b8',500:'#64748b',600:'#475569',700:'#334155',800:'#1e293b',900:'#0f172a',950:'#020617'},
        gold: '#D4AF37', electric: '#00AEEF'
      }}}
    }
  </script>
  <style>
    body { font-family: 'Inter', sans-serif; background: #020617; }
    h1, h2, h3, .serif { font-family: 'Playfair Display', serif; }
    .glass { background: rgba(15, 23, 42, 0.9); backdrop-filter: blur(20px); border: 1px solid rgba(148, 163, 184, 0.08); }
    .glass-card { background: rgba(15, 23, 42, 0.7); backdrop-filter: blur(12px); border: 1px solid rgba(148, 163, 184, 0.06); transition: all 0.3s; }
    .glass-card:hover { border-color: rgba(212, 175, 55, 0.2); transform: translateY(-1px); box-shadow: 0 8px 40px rgba(0,0,0,0.3); }
    .gradient-text { background: linear-gradient(135deg, #D4AF37, #ef4444, #00AEEF); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
    .glow-gold { box-shadow: 0 0 40px rgba(212, 175, 55, 0.15); }
    .glow-red { box-shadow: 0 0 30px rgba(239, 68, 68, 0.2); }
    .pulse { animation: pulse 2s infinite; }
    @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }
    .slide-in { animation: slideIn 0.4s ease-out; }
    @keyframes slideIn { from{transform:translateY(15px);opacity:0} to{transform:translateY(0);opacity:1} }
    .fade-in { animation: fadeIn 0.3s ease-out; }
    @keyframes fadeIn { from{opacity:0} to{opacity:1} }
    .tab-btn.active { border-color: #D4AF37; color: #D4AF37; background: rgba(212,175,55,0.08); }
    .hot { background:rgba(239,68,68,0.15); color:#fca5a5; border:1px solid rgba(239,68,68,0.2); }
    .warm { background:rgba(245,158,11,0.15); color:#fcd34d; border:1px solid rgba(245,158,11,0.2); }
    .cold { background:rgba(59,130,246,0.15); color:#93c5fd; border:1px solid rgba(59,130,246,0.2); }
    .badge { padding:2px 10px; border-radius:9999px; font-size:0.65rem; font-weight:700; text-transform:uppercase; letter-spacing:0.05em; }
    textarea,input,select { background:rgba(2,6,23,0.8)!important; border:1px solid rgba(148,163,184,0.15)!important; color:#e2e8f0!important; }
    textarea:focus,input:focus,select:focus { border-color:#D4AF37!important; outline:none; box-shadow:0 0 0 2px rgba(212,175,55,0.15); }
    ::-webkit-scrollbar{width:5px}::-webkit-scrollbar-track{background:#020617}::-webkit-scrollbar-thumb{background:#1e293b;border-radius:3px}
    .modal-overlay { background:rgba(0,0,0,0.8); backdrop-filter:blur(8px); }
    .loading { display:inline-block; width:16px; height:16px; border:2px solid rgba(212,175,55,0.3); border-top:2px solid #D4AF37; border-radius:50%; animation:spin 0.8s linear infinite; }
    @keyframes spin { to{transform:rotate(360deg)} }
    .counter { transition: all 0.5s; }
  </style>
</head>
<body class="min-h-screen text-gray-300">

  <!-- HEADER -->
  <header class="glass sticky top-0 z-50">
    <div class="max-w-7xl mx-auto px-3 py-2.5 flex items-center justify-between">
      <div class="flex items-center gap-2.5">
        <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-red-600 to-amber-500 flex items-center justify-center glow-red">
          <i class="fas fa-crosshairs text-white text-sm"></i>
        </div>
        <div>
          <h1 class="text-lg font-black gradient-text leading-tight serif">Devil Hunter</h1>
          <p class="text-[9px] text-gray-600 tracking-wider uppercase">v2.0 | Sovereign Reign Store</p>
        </div>
      </div>
      <div class="flex items-center gap-3">
        <div class="hidden md:flex items-center gap-3 text-[11px]">
          <span class="flex items-center gap-1"><i class="fas fa-bullseye text-red-400"></i><b id="hLeads">0</b></span>
          <span class="flex items-center gap-1"><i class="fas fa-fire text-amber-400"></i><b id="hHot">0</b></span>
          <span class="flex items-center gap-1"><i class="fas fa-handshake text-green-400"></i><b id="hClosed">0</b></span>
          <span class="flex items-center gap-1 text-gold"><i class="fas fa-coins"></i><b id="hRev">0</b></span>
        </div>
        <div class="pulse w-1.5 h-1.5 rounded-full bg-green-400"></div>
      </div>
    </div>
  </header>

  <!-- NAV -->
  <nav class="glass border-b border-gray-900/50 overflow-x-auto">
    <div class="max-w-7xl mx-auto px-3 flex gap-0.5 py-0.5">
      <button onclick="switchTab('dashboard')" data-tab="dashboard" class="tab-btn active px-3 py-2 text-[11px] font-semibold rounded-lg border border-transparent whitespace-nowrap"><i class="fas fa-chart-line mr-1"></i>Dashboard</button>
      <button onclick="switchTab('hunter')" data-tab="hunter" class="tab-btn px-3 py-2 text-[11px] font-semibold rounded-lg border border-transparent whitespace-nowrap text-gray-500"><i class="fas fa-satellite-dish mr-1"></i>Hunter</button>
      <button onclick="switchTab('scanner')" data-tab="scanner" class="tab-btn px-3 py-2 text-[11px] font-semibold rounded-lg border border-transparent whitespace-nowrap text-gray-500"><i class="fas fa-crosshairs mr-1"></i>Scanner</button>
      <button onclick="switchTab('pipeline')" data-tab="pipeline" class="tab-btn px-3 py-2 text-[11px] font-semibold rounded-lg border border-transparent whitespace-nowrap text-gray-500"><i class="fas fa-columns mr-1"></i>Pipeline</button>
      <button onclick="switchTab('scripts')" data-tab="scripts" class="tab-btn px-3 py-2 text-[11px] font-semibold rounded-lg border border-transparent whitespace-nowrap text-gray-500"><i class="fas fa-robot mr-1"></i>Scripts</button>
      <button onclick="switchTab('demo')" data-tab="demo" class="tab-btn px-3 py-2 text-[11px] font-semibold rounded-lg border border-transparent whitespace-nowrap text-gray-500"><i class="fas fa-wand-magic-sparkles mr-1"></i>Demo Gen</button>
      <button onclick="switchTab('arsenal')" data-tab="arsenal" class="tab-btn px-3 py-2 text-[11px] font-semibold rounded-lg border border-transparent whitespace-nowrap text-gray-500"><i class="fas fa-box-open mr-1"></i>Arsenal</button>
      <button onclick="switchTab('tools')" data-tab="tools" class="tab-btn px-3 py-2 text-[11px] font-semibold rounded-lg border border-transparent whitespace-nowrap text-gray-500"><i class="fas fa-toolbox mr-1"></i>Tools</button>
    </div>
  </nav>

  <main class="max-w-7xl mx-auto px-3 py-4">

    <!-- ===== DASHBOARD ===== -->
    <section id="tab-dashboard" class="tab-content slide-in">
      <div class="glass-card rounded-2xl p-5 mb-5 bg-gradient-to-r from-red-950/30 via-dark-950/50 to-amber-950/30 border-gold/10 glow-gold">
        <div class="flex flex-col md:flex-row items-center justify-between gap-4">
          <div>
            <p class="text-[10px] text-gold uppercase tracking-[0.2em] font-bold mb-1">The $500 Holy Path | 30-Day Siege</p>
            <h2 class="text-2xl md:text-3xl font-black text-white serif">Revenue: <span class="gradient-text" id="dashRev">Rp 0</span></h2>
            <p class="text-xs text-gray-500 mt-1">Target: Rp 7.800.000 ($500 USD) | "Uang Dulu, Sempurna Kemudian"</p>
          </div>
          <div class="text-center">
            <div class="relative w-20 h-20">
              <svg width="80" height="80" viewBox="0 0 80 80" style="transform:rotate(-90deg)">
                <circle cx="40" cy="40" r="35" fill="none" stroke="#0f172a" stroke-width="5"/>
                <circle id="ring" cx="40" cy="40" r="35" fill="none" stroke="url(#g1)" stroke-width="5" stroke-linecap="round" stroke-dasharray="220" stroke-dashoffset="220"/>
                <defs><linearGradient id="g1"><stop offset="0%" stop-color="#D4AF37"/><stop offset="100%" stop-color="#ef4444"/></linearGradient></defs>
              </svg>
              <div class="absolute inset-0 flex items-center justify-center"><span id="ringPct" class="text-lg font-black text-gold">0%</span></div>
            </div>
          </div>
        </div>
      </div>

      <div class="grid grid-cols-2 md:grid-cols-5 gap-3 mb-5">
        <div class="glass-card rounded-xl p-3 text-center"><div class="w-8 h-8 mx-auto rounded-lg bg-red-500/10 flex items-center justify-center mb-1.5"><i class="fas fa-bullseye text-red-400 text-sm"></i></div><p class="text-xl font-black text-white" id="kLeads">0</p><p class="text-[10px] text-gray-600">Total Leads</p></div>
        <div class="glass-card rounded-xl p-3 text-center"><div class="w-8 h-8 mx-auto rounded-lg bg-amber-500/10 flex items-center justify-center mb-1.5"><i class="fas fa-fire text-amber-400 text-sm"></i></div><p class="text-xl font-black text-white" id="kHot">0</p><p class="text-[10px] text-gray-600">Hot Leads</p></div>
        <div class="glass-card rounded-xl p-3 text-center"><div class="w-8 h-8 mx-auto rounded-lg bg-blue-500/10 flex items-center justify-center mb-1.5"><i class="fas fa-paper-plane text-blue-400 text-sm"></i></div><p class="text-xl font-black text-white" id="kContact">0</p><p class="text-[10px] text-gray-600">Contacted</p></div>
        <div class="glass-card rounded-xl p-3 text-center"><div class="w-8 h-8 mx-auto rounded-lg bg-green-500/10 flex items-center justify-center mb-1.5"><i class="fas fa-handshake text-green-400 text-sm"></i></div><p class="text-xl font-black text-white" id="kClosed">0</p><p class="text-[10px] text-gray-600">Closed</p></div>
        <div class="glass-card rounded-xl p-3 text-center col-span-2 md:col-span-1"><div class="w-8 h-8 mx-auto rounded-lg bg-gold/10 flex items-center justify-center mb-1.5"><i class="fas fa-percentage text-gold text-sm"></i></div><p class="text-xl font-black text-gold" id="kRate">0%</p><p class="text-[10px] text-gray-600">Close Rate</p></div>
      </div>

      <div class="grid md:grid-cols-2 gap-4 mb-5">
        <div class="glass-card rounded-xl p-4">
          <h3 class="text-xs font-bold text-gold mb-3"><i class="fas fa-coins mr-1.5"></i>Revenue Progress</h3>
          <div class="text-center py-6">
            <p class="text-3xl font-black gradient-text" id="dashRevBig">Rp 0</p>
            <p class="text-[10px] text-gray-600 mt-1">of Rp 7.800.000</p>
            <div class="w-full bg-dark-950 rounded-full h-2.5 mt-3 overflow-hidden"><div id="revBar" class="h-full rounded-full bg-gradient-to-r from-red-500 via-amber-500 to-gold" style="width:0%;transition:width 1s"></div></div>
          </div>
        </div>
        <div class="glass-card rounded-xl p-4">
          <h3 class="text-xs font-bold text-gold mb-3"><i class="fas fa-clock mr-1.5"></i>Recent Activity</h3>
          <div id="recentAct" class="space-y-2 max-h-52 overflow-y-auto">
            <div class="text-center py-6 text-gray-700"><i class="fas fa-ghost text-2xl mb-2"></i><p class="text-[11px]">Mulai hunting untuk melihat aktivitas!</p></div>
          </div>
        </div>
      </div>

      <div class="glass-card rounded-xl p-4 border-gold/10">
        <h3 class="text-xs font-bold text-gold mb-3"><i class="fas fa-bolt mr-1.5"></i>Quick Actions</h3>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-2">
          <button onclick="switchTab('hunter')" class="bg-red-600/10 hover:bg-red-600/20 border border-red-500/20 rounded-xl p-3 text-center transition-all"><i class="fas fa-satellite-dish text-red-400 mb-1"></i><p class="text-[10px] font-semibold text-red-300">Area Hunter</p></button>
          <button onclick="switchTab('scanner')" class="bg-amber-600/10 hover:bg-amber-600/20 border border-amber-500/20 rounded-xl p-3 text-center transition-all"><i class="fas fa-crosshairs text-amber-400 mb-1"></i><p class="text-[10px] font-semibold text-amber-300">Scan Bisnis</p></button>
          <button onclick="switchTab('demo')" class="bg-purple-600/10 hover:bg-purple-600/20 border border-purple-500/20 rounded-xl p-3 text-center transition-all"><i class="fas fa-wand-magic-sparkles text-purple-400 mb-1"></i><p class="text-[10px] font-semibold text-purple-300">Generate Demo</p></button>
          <button onclick="switchTab('tools')" class="bg-green-600/10 hover:bg-green-600/20 border border-green-500/20 rounded-xl p-3 text-center transition-all"><i class="fas fa-toolbox text-green-400 mb-1"></i><p class="text-[10px] font-semibold text-green-300">AI Tools</p></button>
        </div>
      </div>
    </section>

    <!-- ===== AREA HUNTER ===== -->
    <section id="tab-hunter" class="tab-content hidden slide-in">
      <div class="grid md:grid-cols-3 gap-4">
        <div class="glass-card rounded-xl p-4">
          <h3 class="text-xs font-bold text-gold mb-3"><i class="fas fa-satellite-dish mr-1.5"></i>Area Business Hunter</h3>
          <p class="text-[10px] text-gray-500 mb-3">Cari bisnis di area tertentu. AI akan generate list bisnis potensial berdasarkan pola lokal.</p>
          <form id="hunterForm" class="space-y-2.5">
            <div><label class="text-[10px] text-gray-500 mb-0.5 block">Tipe Bisnis</label><input type="text" id="huntQuery" placeholder="e.g. Restoran, Salon, Bengkel" class="w-full px-3 py-2 rounded-lg text-xs" required></div>
            <div><label class="text-[10px] text-gray-500 mb-0.5 block">Lokasi / Area</label><input type="text" id="huntLocation" placeholder="e.g. Kemang, Jakarta Selatan" class="w-full px-3 py-2 rounded-lg text-xs" required></div>
            <button type="submit" class="w-full bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white font-bold py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5"><i class="fas fa-search"></i>HUNT BUSINESSES</button>
          </form>
          <div class="mt-3 glass-card rounded-lg p-3">
            <h4 class="text-[10px] font-bold text-electric mb-2"><i class="fas fa-compass mr-1"></i>Market Gap Finder</h4>
            <form id="gapForm" class="space-y-2">
              <input type="text" id="gapArea" placeholder="Area target (e.g. Bintaro)" class="w-full px-3 py-1.5 rounded-lg text-[11px]" required>
              <button type="submit" class="w-full bg-electric/20 hover:bg-electric/30 border border-electric/30 text-electric font-bold py-2 rounded-lg text-[10px]"><i class="fas fa-search-location mr-1"></i>ANALYZE MARKET GAP</button>
            </form>
          </div>
        </div>
        <div class="md:col-span-2 glass-card rounded-xl p-4 min-h-[500px]">
          <h3 class="text-xs font-bold text-gold mb-3"><i class="fas fa-list mr-1.5"></i>Hunt Results</h3>
          <div id="huntResults" class="text-center py-16 text-gray-700"><i class="fas fa-map-location-dot text-4xl mb-3"></i><p class="text-xs">Masukkan area dan tipe bisnis untuk mulai hunting.</p></div>
        </div>
      </div>
    </section>

    <!-- ===== SCANNER ===== -->
    <section id="tab-scanner" class="tab-content hidden slide-in">
      <div class="grid md:grid-cols-5 gap-4">
        <div class="md:col-span-2 glass-card rounded-xl p-4">
          <h3 class="text-xs font-bold text-gold mb-3"><i class="fas fa-crosshairs mr-1.5"></i>Business Intel Scanner</h3>
          <p class="text-[10px] text-gray-500 mb-3">Masukkan data bisnis dari Google Maps. AI analisis potensi lead + generate outreach scripts.</p>
          <form id="scanForm" class="space-y-2.5">
            <div><label class="text-[10px] text-gray-500 mb-0.5 block">Nama Bisnis *</label><input type="text" id="sName" placeholder="e.g. Cafe Kopi Nusantara" class="w-full px-3 py-2 rounded-lg text-xs" required></div>
            <div><label class="text-[10px] text-gray-500 mb-0.5 block">Kategori</label>
              <select id="sCat" class="w-full px-3 py-2 rounded-lg text-xs">
                <option>Restoran/Cafe</option><option>Barbershop/Salon</option><option>Klinik Kecantikan</option><option>Bengkel/Otomotif</option><option>Toko Retail</option><option>Jasa Aqiqah/Catering</option><option>Properti/Agen</option><option>Toko Mebel</option><option>Laundry</option><option>Gym/Fitness</option><option>Pet Shop</option><option>Lainnya</option>
              </select>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <div><label class="text-[10px] text-gray-500 mb-0.5 block">Rating</label><input type="number" id="sRating" placeholder="4.5" min="1" max="5" step="0.1" class="w-full px-3 py-2 rounded-lg text-xs"></div>
              <div><label class="text-[10px] text-gray-500 mb-0.5 block">Reviews</label><input type="number" id="sReviews" placeholder="120" class="w-full px-3 py-2 rounded-lg text-xs"></div>
            </div>
            <div><label class="text-[10px] text-gray-500 mb-0.5 block">Alamat</label><input type="text" id="sAddr" placeholder="Jl. Sudirman No. 10" class="w-full px-3 py-2 rounded-lg text-xs"></div>
            <div><label class="text-[10px] text-gray-500 mb-0.5 block">Phone / WhatsApp</label><input type="text" id="sPhone" placeholder="08123456789" class="w-full px-3 py-2 rounded-lg text-xs"></div>
            <div><label class="flex items-center gap-2 text-[10px] text-gray-500 cursor-pointer"><input type="checkbox" id="sHasWeb" class="rounded" onchange="document.getElementById('sWebUrl').classList.toggle('hidden',!this.checked)">Punya Website?</label><input type="text" id="sWebUrl" placeholder="https://..." class="hidden w-full px-3 py-2 rounded-lg text-xs mt-1.5"></div>
            <button type="submit" class="w-full bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white font-bold py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5"><i class="fas fa-crosshairs"></i>SCAN & ANALYZE</button>
          </form>
        </div>
        <div class="md:col-span-3 glass-card rounded-xl p-4 min-h-[500px]">
          <h3 class="text-xs font-bold text-gold mb-3"><i class="fas fa-brain mr-1.5"></i>AI Analysis</h3>
          <div id="scanOut" class="flex items-center justify-center h-96 text-center text-gray-700"><div><i class="fas fa-satellite-dish text-4xl mb-3"></i><p class="text-xs">Masukkan data bisnis dan klik SCAN.</p><p class="text-[10px] mt-1 text-gray-800">Groq AI (Llama-3.3-70b)</p></div></div>
        </div>
      </div>
    </section>

    <!-- ===== PIPELINE ===== -->
    <section id="tab-pipeline" class="tab-content hidden slide-in">
      <div class="flex items-center justify-between mb-3">
        <h3 class="text-xs font-bold text-gold"><i class="fas fa-columns mr-1.5"></i>Sales Pipeline</h3>
        <button onclick="refreshLeads()" class="text-[10px] bg-dark-900 hover:bg-dark-800 px-2.5 py-1.5 rounded-lg border border-gray-800"><i class="fas fa-sync-alt mr-1"></i>Refresh</button>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div class="glass-card rounded-xl p-3"><div class="flex items-center gap-2 mb-2 pb-2 border-b border-gray-800/50"><div class="w-1.5 h-1.5 rounded-full bg-gray-400"></div><p class="text-[10px] font-bold text-gray-500 uppercase tracking-wider">New</p><span id="cNew" class="ml-auto text-[10px] bg-gray-800 px-1.5 py-0.5 rounded-full">0</span></div><div id="pNew" class="space-y-2 min-h-[300px]"></div></div>
        <div class="glass-card rounded-xl p-3"><div class="flex items-center gap-2 mb-2 pb-2 border-b border-blue-900/30"><div class="w-1.5 h-1.5 rounded-full bg-blue-400"></div><p class="text-[10px] font-bold text-blue-400 uppercase tracking-wider">Contacted</p><span id="cContacted" class="ml-auto text-[10px] bg-blue-900/30 px-1.5 py-0.5 rounded-full text-blue-300">0</span></div><div id="pContacted" class="space-y-2 min-h-[300px]"></div></div>
        <div class="glass-card rounded-xl p-3"><div class="flex items-center gap-2 mb-2 pb-2 border-b border-amber-900/30"><div class="w-1.5 h-1.5 rounded-full bg-amber-400"></div><p class="text-[10px] font-bold text-amber-400 uppercase tracking-wider">Follow Up</p><span id="cFollowUp" class="ml-auto text-[10px] bg-amber-900/30 px-1.5 py-0.5 rounded-full text-amber-300">0</span></div><div id="pFollowUp" class="space-y-2 min-h-[300px]"></div></div>
        <div class="glass-card rounded-xl p-3"><div class="flex items-center gap-2 mb-2 pb-2 border-b border-green-900/30"><div class="w-1.5 h-1.5 rounded-full bg-green-400"></div><p class="text-[10px] font-bold text-green-400 uppercase tracking-wider">Closed</p><span id="cClosed" class="ml-auto text-[10px] bg-green-900/30 px-1.5 py-0.5 rounded-full text-green-300">0</span></div><div id="pClosed" class="space-y-2 min-h-[300px]"></div></div>
      </div>
    </section>

    <!-- ===== AI SCRIPTS ===== -->
    <section id="tab-scripts" class="tab-content hidden slide-in">
      <div class="grid md:grid-cols-2 gap-4">
        <div class="glass-card rounded-xl p-4">
          <h3 class="text-xs font-bold text-gold mb-3"><i class="fas fa-robot mr-1.5"></i>AI Script Generator v2</h3>
          <p class="text-[10px] text-gray-500 mb-3">Generate 5 versi WhatsApp script (Cold → Follow Up → Closing → After Deal).</p>
          <form id="scriptForm" class="space-y-2.5">
            <div><label class="text-[10px] text-gray-500 mb-0.5 block">Nama Bisnis</label><input type="text" id="scName" placeholder="e.g. Barbershop Pak Budi" class="w-full px-3 py-2 rounded-lg text-xs" required></div>
            <div><label class="text-[10px] text-gray-500 mb-0.5 block">Kategori</label>
              <select id="scCat" class="w-full px-3 py-2 rounded-lg text-xs"><option>Restoran/Cafe</option><option>Barbershop/Salon</option><option>Klinik Kecantikan</option><option>Bengkel/Otomotif</option><option>Toko Retail</option><option>Properti/Agen</option><option>Lainnya</option></select>
            </div>
            <div><label class="text-[10px] text-gray-500 mb-0.5 block">Jasa Ditawarkan</label>
              <select id="scService" class="w-full px-3 py-2 rounded-lg text-xs">
                <option value="Landing Page (Rp 250K)">Landing Page (Rp 250K)</option><option value="Website Bisnis 5 Page (Rp 750K)">Website 5 Page (Rp 750K)</option><option value="WA Auto-Reply Bot (Rp 400K)">WA Bot (Rp 400K)</option><option value="Google Maps Optimization (Rp 150K)">GMaps Optimize (Rp 150K)</option><option value="AI Content Calendar (Rp 300K)">Content Calendar (Rp 300K)</option><option value="Full Digital Package (Rp 1.5M)">Full Package (Rp 1.5M)</option>
              </select>
            </div>
            <div><label class="text-[10px] text-gray-500 mb-0.5 block">Tone</label>
              <select id="scTone" class="w-full px-3 py-2 rounded-lg text-xs"><option>Professional & Friendly</option><option>Casual & Santai</option><option>Urgent & Persuasive</option><option>Humble & Helpful</option></select>
            </div>
            <button type="submit" class="w-full bg-gradient-to-r from-purple-600 to-blue-600 text-white font-bold py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5"><i class="fas fa-magic"></i>GENERATE 5 SCRIPTS</button>
          </form>
        </div>
        <div class="glass-card rounded-xl p-4 min-h-[400px]">
          <h3 class="text-xs font-bold text-gold mb-3"><i class="fas fa-scroll mr-1.5"></i>Scripts Output</h3>
          <div id="scriptOut" class="flex items-center justify-center h-80 text-center text-gray-700"><div><i class="fas fa-wand-magic-sparkles text-3xl mb-2"></i><p class="text-xs">Generate untuk 5 versi script WhatsApp.</p></div></div>
        </div>
      </div>
    </section>

    <!-- ===== DEMO GENERATOR ===== -->
    <section id="tab-demo" class="tab-content hidden slide-in">
      <div class="grid md:grid-cols-2 gap-4">
        <div class="glass-card rounded-xl p-4">
          <h3 class="text-xs font-bold text-gold mb-3"><i class="fas fa-wand-magic-sparkles mr-1.5"></i>AI Demo Website Generator</h3>
          <p class="text-[10px] text-gray-500 mb-3">Generate preview landing page untuk bisnis prospect. Tunjukkan ke klien sebagai sample!</p>
          <form id="demoForm" class="space-y-2.5">
            <div><label class="text-[10px] text-gray-500 mb-0.5 block">Nama Bisnis</label><input type="text" id="dName" placeholder="e.g. Kedai Kopi Malam" class="w-full px-3 py-2 rounded-lg text-xs" required></div>
            <div><label class="text-[10px] text-gray-500 mb-0.5 block">Kategori</label>
              <select id="dCat" class="w-full px-3 py-2 rounded-lg text-xs"><option>Restoran/Cafe</option><option>Barbershop/Salon</option><option>Klinik Kecantikan</option><option>Bengkel/Otomotif</option><option>Laundry</option><option>Gym/Fitness</option><option>Lainnya</option></select>
            </div>
            <div><label class="text-[10px] text-gray-500 mb-0.5 block">No. WhatsApp</label><input type="text" id="dPhone" placeholder="08123456789" class="w-full px-3 py-2 rounded-lg text-xs"></div>
            <div><label class="text-[10px] text-gray-500 mb-0.5 block">Alamat</label><input type="text" id="dAddr" placeholder="Jl. Merdeka No. 10" class="w-full px-3 py-2 rounded-lg text-xs"></div>
            <div><label class="text-[10px] text-gray-500 mb-0.5 block">Layanan/Menu (opsional)</label><textarea id="dServices" placeholder="Kopi Susu, Es Matcha, Nasi Goreng..." class="w-full px-3 py-2 rounded-lg text-xs h-16" rows="2"></textarea></div>
            <button type="submit" class="w-full bg-gradient-to-r from-purple-600 to-pink-600 text-white font-bold py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5"><i class="fas fa-wand-magic-sparkles"></i>GENERATE DEMO WEBSITE</button>
          </form>
        </div>
        <div class="glass-card rounded-xl p-4 min-h-[500px]">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-xs font-bold text-gold"><i class="fas fa-eye mr-1.5"></i>Preview</h3>
            <button id="demoOpenBtn" onclick="openDemoFullscreen()" class="hidden text-[10px] bg-gold/20 hover:bg-gold/30 border border-gold/30 text-gold px-2 py-1 rounded-lg"><i class="fas fa-expand mr-1"></i>Fullscreen</button>
          </div>
          <div id="demoOut" class="flex items-center justify-center h-96 text-center text-gray-700"><div><i class="fas fa-globe text-4xl mb-3"></i><p class="text-xs">Generate demo website untuk prospect Anda.</p><p class="text-[10px] mt-1 text-gray-800">AI akan buat landing page lengkap!</p></div></div>
        </div>
      </div>
    </section>

    <!-- ===== ARSENAL ===== -->
    <section id="tab-arsenal" class="tab-content hidden slide-in">
      <h3 class="text-xs font-bold text-gold mb-3"><i class="fas fa-box-open mr-1.5"></i>Service Arsenal</h3>
      <p class="text-[10px] text-gray-500 mb-4">Klik kartu untuk copy template WhatsApp penawaran.</p>
      <div class="grid md:grid-cols-3 gap-3" id="arsenalGrid"></div>
      <div class="mt-6 glass-card rounded-xl p-4 border-gold/10">
        <h3 class="text-xs font-bold text-gold mb-2"><i class="fas fa-calculator mr-1.5"></i>Revenue Calculator</h3>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div class="text-center p-2.5 bg-dark-950/50 rounded-xl"><p class="text-[10px] text-gray-500">Landing @250K</p><p class="text-xl font-black text-white">32</p><p class="text-[9px] text-gray-700">deals to $500</p></div>
          <div class="text-center p-2.5 bg-dark-950/50 rounded-xl"><p class="text-[10px] text-gray-500">Website @750K</p><p class="text-xl font-black text-white">11</p><p class="text-[9px] text-gray-700">deals to $500</p></div>
          <div class="text-center p-2.5 bg-dark-950/50 rounded-xl"><p class="text-[10px] text-gray-500">Full Pkg @1.5M</p><p class="text-xl font-black text-white">6</p><p class="text-[9px] text-gray-700">deals to $500</p></div>
          <div class="text-center p-2.5 bg-dark-950/50 rounded-xl"><p class="text-[10px] text-gray-500">Mixed @500K</p><p class="text-xl font-black text-amber-400">16</p><p class="text-[9px] text-gray-700">deals to $500</p></div>
        </div>
      </div>
    </section>

    <!-- ===== TOOLS ===== -->
    <section id="tab-tools" class="tab-content hidden slide-in">
      <div class="grid md:grid-cols-2 gap-4">
        <!-- Competitive Intel -->
        <div class="glass-card rounded-xl p-4">
          <h3 class="text-xs font-bold text-gold mb-3"><i class="fas fa-binoculars mr-1.5"></i>Competitive Intelligence</h3>
          <form id="intelForm" class="space-y-2.5">
            <input type="text" id="intelBiz" placeholder="Nama bisnis target" class="w-full px-3 py-2 rounded-lg text-xs" required>
            <input type="text" id="intelCat" placeholder="Kategori (Restoran, Salon, dll)" class="w-full px-3 py-2 rounded-lg text-xs" required>
            <input type="text" id="intelArea" placeholder="Area (Kemang, Bintaro, dll)" class="w-full px-3 py-2 rounded-lg text-xs" required>
            <button type="submit" class="w-full bg-gradient-to-r from-cyan-600 to-blue-600 text-white font-bold py-2.5 rounded-xl text-xs"><i class="fas fa-binoculars mr-1"></i>ANALYZE COMPETITION</button>
          </form>
          <div id="intelOut" class="mt-3"></div>
        </div>
        <!-- Master Prompt Generator -->
        <div class="glass-card rounded-xl p-4">
          <h3 class="text-xs font-bold text-gold mb-3"><i class="fas fa-scroll mr-1.5"></i>Master System Prompt Generator</h3>
          <p class="text-[10px] text-gray-500 mb-2">Generate master prompt untuk AI Dev session baru. Langsung copy-paste!</p>
          <form id="promptForm" class="space-y-2.5">
            <input type="text" id="prType" placeholder="Tipe project (e.g. Landing Page Cafe)" class="w-full px-3 py-2 rounded-lg text-xs" required>
            <textarea id="prFeats" placeholder="Features (e.g. Hero, Menu, WA Button, Testimonials)" class="w-full px-3 py-2 rounded-lg text-xs h-16"></textarea>
            <input type="text" id="prTarget" placeholder="Target market (e.g. UMKM Kuliner Jakarta)" class="w-full px-3 py-2 rounded-lg text-xs">
            <button type="submit" class="w-full bg-gradient-to-r from-amber-600 to-red-600 text-white font-bold py-2.5 rounded-xl text-xs"><i class="fas fa-scroll mr-1"></i>GENERATE MASTER PROMPT</button>
          </form>
          <div id="promptOut" class="mt-3"></div>
        </div>
      </div>
    </section>

  </main>

  <!-- MODAL -->
  <div id="modal" class="fixed inset-0 z-50 hidden"><div class="modal-overlay absolute inset-0" onclick="closeModal()"></div><div class="relative z-10 max-w-lg mx-auto mt-16 glass rounded-2xl p-5 m-4 border border-gold/15 max-h-[80vh] overflow-y-auto"><div class="flex justify-between items-center mb-3"><h3 class="text-xs font-bold text-gold" id="modalTitle"><i class="fas fa-user-tie mr-1.5"></i>Details</h3><button onclick="closeModal()" class="text-gray-500 hover:text-white"><i class="fas fa-times"></i></button></div><div id="modalBody"></div></div></div>

  <!-- DEMO FULLSCREEN -->
  <div id="demoFS" class="fixed inset-0 z-50 hidden bg-white"><div class="absolute top-2 right-2 z-10"><button onclick="closeDemoFS()" class="bg-black/70 text-white px-3 py-1.5 rounded-lg text-xs hover:bg-black"><i class="fas fa-times mr-1"></i>Close</button></div><iframe id="demoFrame" class="w-full h-full border-0"></iframe></div>

  <!-- TOAST -->
  <div id="toast" class="fixed bottom-4 right-4 z-50 hidden"><div class="glass rounded-xl px-3 py-2.5 border-gold/20 flex items-center gap-2"><i class="fas fa-check-circle text-green-400 text-sm"></i><span id="toastMsg" class="text-xs"></span></div></div>

<script>
// ============================================================
// STATE
// ============================================================
let allLeads=[], stats={}, currentAnalysis=null, currentBizData=null, demoHTML='';

// ============================================================
// TABS
// ============================================================
function switchTab(t){
  document.querySelectorAll('.tab-content').forEach(e=>e.classList.add('hidden'));
  document.querySelectorAll('.tab-btn').forEach(e=>{e.classList.remove('active');e.classList.add('text-gray-500')});
  const el=document.getElementById('tab-'+t);
  if(el){el.classList.remove('hidden');el.classList.add('slide-in')}
  const btn=document.querySelector('[data-tab="'+t+'"]');
  if(btn){btn.classList.add('active');btn.classList.remove('text-gray-500')}
}

// ============================================================
// AREA HUNTER
// ============================================================
document.getElementById('hunterForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const btn=e.target.querySelector('button');
  btn.innerHTML='<span class="loading"></span> Hunting...';btn.disabled=true;
  try{
    const r=await fetch('/api/maps/search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:document.getElementById('huntQuery').value,location:document.getElementById('huntLocation').value})});
    const d=await r.json();
    if(d.success&&d.businesses?.length){
      document.getElementById('huntResults').innerHTML=d.businesses.map((b,i)=>{
        const vc=b.potentialScore>=70?'text-green-400':b.potentialScore>=40?'text-amber-400':'text-red-400';
        const gc=b.digitalGap==='HIGH'?'hot':b.digitalGap==='MEDIUM'?'warm':'cold';
        return '<div class="glass-card rounded-lg p-3 mb-2 cursor-pointer hover:border-gold/20" onclick="fillScanner('+i+')"><div class="flex items-center justify-between mb-1"><p class="text-xs font-bold text-white flex-1 truncate">'+b.name+'</p><span class="badge '+gc+'">Gap: '+b.digitalGap+'</span></div><p class="text-[10px] text-gray-500">'+b.category+' | '+b.address+'</p><div class="flex items-center gap-3 mt-1.5"><span class="text-[10px] text-gray-500"><i class="fas fa-star text-amber-400"></i> '+(b.rating||'-')+'</span><span class="text-[10px] text-gray-500"><i class="fas fa-comment"></i> '+(b.totalReviews||0)+' reviews</span><span class="text-[10px] text-gray-500"><i class="fas fa-globe"></i> '+(b.hasWebsite?'Website':'No Web')+'</span><span class="text-[10px] font-bold '+vc+'">Score: '+(b.potentialScore||0)+'</span></div><p class="text-[10px] text-gray-600 mt-1 italic">'+b.painPointPreview+'</p></div>';
      }).join('')+'<p class="text-[10px] text-gray-700 mt-2 text-center"><i class="fas fa-info-circle mr-1"></i>'+d.note+'</p>';
      window._huntResults=d.businesses;
    } else {
      document.getElementById('huntResults').innerHTML='<p class="text-xs text-gray-500 text-center py-8">Tidak ada hasil.</p>';
    }
  }catch(err){document.getElementById('huntResults').innerHTML='<p class="text-xs text-red-400">Error: '+err.message+'</p>'}
  btn.innerHTML='<i class="fas fa-search"></i> HUNT BUSINESSES';btn.disabled=false;
});

function fillScanner(idx){
  const b=window._huntResults?.[idx];if(!b)return;
  switchTab('scanner');
  document.getElementById('sName').value=b.name||'';
  document.getElementById('sCat').value=b.category||'Restoran/Cafe';
  document.getElementById('sRating').value=b.rating||'';
  document.getElementById('sReviews').value=b.totalReviews||'';
  document.getElementById('sAddr').value=b.address||'';
  document.getElementById('sPhone').value=b.phone||'';
  if(b.hasWebsite){document.getElementById('sHasWeb').checked=true;document.getElementById('sWebUrl').value=b.websiteUrl||'';document.getElementById('sWebUrl').classList.remove('hidden')}
  showToast('Data loaded! Klik SCAN & ANALYZE');
}

// Market Gap Finder
document.getElementById('gapForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const btn=e.target.querySelector('button');
  btn.innerHTML='<span class="loading"></span> Analyzing...';btn.disabled=true;
  try{
    const r=await fetch('/api/ai/market-gap',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({area:document.getElementById('gapArea').value})});
    const d=await r.json();
    if(d.success&&d.analysis){
      const a=d.analysis;
      let html='<div class="space-y-3 mt-3 slide-in">';
      if(a.areaAnalysis){html+='<div class="bg-dark-950/50 rounded-lg p-3"><p class="text-[10px] font-bold text-electric mb-1.5">Area Overview</p><div class="grid grid-cols-2 gap-1 text-[10px]"><span class="text-gray-500">Est. Businesses:</span><span class="text-white">'+(a.areaAnalysis.totalEstimatedBusiness||'?')+'</span><span class="text-gray-500">Digital Adoption:</span><span class="text-white">'+(a.areaAnalysis.digitalAdoptionRate||'?')+'</span><span class="text-gray-500">Best Day:</span><span class="text-white">'+(a.areaAnalysis.bestDayToVisit||'?')+'</span><span class="text-gray-500">Peak Hours:</span><span class="text-white">'+(a.areaAnalysis.peakBusinessHours||'?')+'</span></div></div>'}
      if(a.topNiches){html+='<div class="bg-green-950/20 rounded-lg p-3 border border-green-900/20"><p class="text-[10px] font-bold text-green-400 mb-1.5">Top Niches</p>'+a.topNiches.map(n=>'<div class="flex items-center gap-2 mb-1"><span class="badge '+(n.opportunity==='HIGH'?'hot':'warm')+'">'+n.opportunity+'</span><span class="text-[10px] text-white">'+n.niche+'</span><span class="text-[10px] text-gold ml-auto">'+n.avgDealSize+'</span></div>').join('')+'</div>'}
      if(a.quickWins){html+='<div class="bg-amber-950/20 rounded-lg p-3 border border-amber-900/20"><p class="text-[10px] font-bold text-amber-400 mb-1.5">Quick Wins</p>'+a.quickWins.map(w=>'<p class="text-[10px] text-gray-300 mb-0.5"><i class="fas fa-bolt text-amber-500 mr-1"></i>'+w+'</p>').join('')+'</div>'}
      if(a.weeklyTarget){html+='<div class="bg-gold/5 rounded-lg p-3 border border-gold/10"><p class="text-[10px] font-bold text-gold mb-1.5">Weekly Target</p><div class="grid grid-cols-2 gap-1 text-[10px]"><span class="text-gray-500">Scan:</span><span class="text-white">'+a.weeklyTarget.leadsToScan+' leads</span><span class="text-gray-500">Contact:</span><span class="text-white">'+a.weeklyTarget.contactsToMake+'</span><span class="text-gray-500">Close:</span><span class="text-white">'+a.weeklyTarget.dealsToClose+'</span><span class="text-gray-500">Revenue:</span><span class="text-gold font-bold">'+a.weeklyTarget.estimatedRevenue+'</span></div></div>'}
      html+='</div>';
      document.getElementById('huntResults').innerHTML=html;
    }
  }catch(err){document.getElementById('huntResults').innerHTML='<p class="text-xs text-red-400">Error: '+err.message+'</p>'}
  btn.innerHTML='<i class="fas fa-search-location mr-1"></i>ANALYZE MARKET GAP';btn.disabled=false;
});

// ============================================================
// SCANNER
// ============================================================
document.getElementById('scanForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const btn=e.target.querySelector('button');
  btn.innerHTML='<span class="loading"></span> Analyzing...';btn.disabled=true;
  const data={businessName:document.getElementById('sName').value,category:document.getElementById('sCat').value,rating:parseFloat(document.getElementById('sRating').value)||4.0,totalReviews:parseInt(document.getElementById('sReviews').value)||0,hasWebsite:document.getElementById('sHasWeb').checked,websiteUrl:document.getElementById('sWebUrl').value,address:document.getElementById('sAddr').value,phone:document.getElementById('sPhone').value};
  try{
    const r=await fetch('/api/ai/analyze-business',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    const d=await r.json();
    if(d.success&&d.analysis)renderScan(d.analysis,data);
    else document.getElementById('scanOut').innerHTML='<p class="text-xs text-red-400 p-4">'+(d.error||'Failed')+'</p>';
  }catch(err){document.getElementById('scanOut').innerHTML='<p class="text-xs text-red-400 p-4">Error: '+err.message+'</p>'}
  btn.innerHTML='<i class="fas fa-crosshairs"></i> SCAN & ANALYZE';btn.disabled=false;
});

function renderScan(a,b){
  currentAnalysis=a;currentBizData=b;
  const sc=a.score>=70?'text-green-400':a.score>=40?'text-amber-400':'text-red-400';
  const vc=a.verdict==='HOT_LEAD'?'hot':a.verdict==='WARM_LEAD'?'warm':'cold';
  let h='<div class="space-y-3 slide-in">';
  h+='<div class="flex items-center gap-3 p-3 bg-dark-950/50 rounded-xl"><div class="text-center"><p class="text-3xl font-black '+sc+'">'+(a.score||'?')+'</p><p class="text-[9px] text-gray-600">SCORE</p></div><div class="flex-1"><span class="badge '+vc+'">'+(a.verdict||'?')+'</span>'+(a.confidenceLevel?'<span class="badge cold ml-1">'+a.confidenceLevel+'</span>':'')+'<p class="text-[10px] text-gray-400 mt-1">'+(a.suggestedService||'')+'</p><p class="text-[10px] text-gold font-bold">'+(a.suggestedPrice||'')+'</p></div><button onclick="saveLead()" class="bg-gold/15 hover:bg-gold/25 border border-gold/20 text-gold px-3 py-2 rounded-lg text-[10px] font-bold"><i class="fas fa-plus mr-1"></i>Save</button></div>';
  if(a.painPoints)h+='<div class="p-2.5 bg-red-950/10 rounded-xl border border-red-900/10"><p class="text-[10px] font-bold text-red-400 mb-1.5"><i class="fas fa-heart-broken mr-1"></i>Pain Points</p>'+a.painPoints.map(p=>'<p class="text-[10px] text-gray-400 mb-0.5"><i class="fas fa-angle-right text-red-500 mr-1"></i>'+p+'</p>').join('')+'</div>';
  if(a.opportunities)h+='<div class="p-2.5 bg-green-950/10 rounded-xl border border-green-900/10"><p class="text-[10px] font-bold text-green-400 mb-1.5"><i class="fas fa-lightbulb mr-1"></i>Opportunities</p>'+a.opportunities.map(o=>'<p class="text-[10px] text-gray-400 mb-0.5"><i class="fas fa-check text-green-500 mr-1"></i>'+o+'</p>').join('')+'</div>';
  if(a.upsellPath)h+='<div class="p-2.5 bg-gold/5 rounded-xl border border-gold/10"><p class="text-[10px] font-bold text-gold mb-1.5"><i class="fas fa-arrow-up mr-1"></i>Upsell Path</p>'+a.upsellPath.map((u,i)=>'<p class="text-[10px] text-gray-400"><span class="text-gold font-bold">Step '+(i+1)+':</span> '+u+'</p>').join('')+'</div>';
  ['whatsappScript','followUpScript','closingScript'].forEach((k,i)=>{
    if(a[k]){const labels=['Cold Intro','Follow Up','Closing Push'];const colors=['emerald','amber','green'];
    h+='<div class="p-2.5 bg-'+colors[i]+'-950/10 rounded-xl border border-'+colors[i]+'-900/10"><div class="flex justify-between mb-1"><p class="text-[10px] font-bold text-'+colors[i]+'-400"><i class="fab fa-whatsapp mr-1"></i>'+labels[i]+'</p><button onclick="copyTxt(this.parentElement.nextElementSibling.textContent)" class="text-[9px] bg-'+colors[i]+'-800/20 px-1.5 py-0.5 rounded text-'+colors[i]+'-300"><i class="fas fa-copy mr-1"></i>Copy</button></div><p class="text-[10px] text-gray-400 whitespace-pre-wrap leading-relaxed">'+a[k]+'</p></div>'}
  });
  if(a.objectionHandling){h+='<div class="p-2.5 bg-purple-950/10 rounded-xl border border-purple-900/10"><p class="text-[10px] font-bold text-purple-400 mb-1.5"><i class="fas fa-shield-alt mr-1"></i>Objection Handling</p>';
    Object.entries(a.objectionHandling).forEach(([k,v])=>{h+='<p class="text-[10px] text-gray-400 mb-1"><span class="text-purple-300 font-semibold">"'+k+'":</span> '+v+'</p>'});h+='</div>'}
  if(a.closingTips)h+='<div class="p-2.5 bg-amber-950/10 rounded-xl border border-amber-900/10"><p class="text-[10px] font-bold text-amber-400 mb-1"><i class="fas fa-trophy mr-1"></i>Closing Tips</p><p class="text-[10px] text-gray-400">'+a.closingTips+'</p></div>';
  if(a.redFlags)h+='<div class="p-2.5 bg-red-950/10 rounded-xl border border-red-900/10"><p class="text-[10px] font-bold text-red-400 mb-1"><i class="fas fa-flag mr-1"></i>Red Flags</p>'+a.redFlags.map(f=>'<p class="text-[10px] text-gray-500"><i class="fas fa-exclamation-triangle text-red-500 mr-1"></i>'+f+'</p>').join('')+'</div>';
  h+='</div>';
  document.getElementById('scanOut').innerHTML=h;
}

async function saveLead(){
  if(!currentAnalysis||!currentBizData)return;
  const a=currentAnalysis,b=currentBizData;
  const lead={business_name:b.businessName,category:b.category,rating:b.rating,total_reviews:b.totalReviews,has_website:b.hasWebsite,website_url:b.websiteUrl,address:b.address,phone:b.phone,score:a.score||0,verdict:a.verdict||'UNKNOWN',suggested_service:a.suggestedService||'',suggested_price:a.suggestedPrice||'',whatsapp_script:a.whatsappScript||'',status:'new',deal_value:0,notes:JSON.stringify({painPoints:a.painPoints,opportunities:a.opportunities,closingTips:a.closingTips,upsellPath:a.upsellPath,objectionHandling:a.objectionHandling})};
  try{
    const r=await fetch('/api/leads',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(lead)});
    const d=await r.json();
    if(d.success){showToast('Lead saved to Supabase!');refreshLeads();loadStats();return}
  }catch{}
  allLeads.push({id:Date.now(),...lead,created_at:new Date().toISOString()});
  localStorage.setItem('huntLeads',JSON.stringify(allLeads));
  showToast('Lead saved locally!');renderPipeline();updateDash();
}

// ============================================================
// SCRIPTS
// ============================================================
document.getElementById('scriptForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const btn=e.target.querySelector('button');
  btn.innerHTML='<span class="loading"></span> Generating...';btn.disabled=true;
  try{
    const r=await fetch('/api/ai/generate-script',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({businessName:document.getElementById('scName').value,category:document.getElementById('scCat').value,service:document.getElementById('scService').value,tone:document.getElementById('scTone').value})});
    const d=await r.json();
    if(d.success&&d.scripts)renderScripts(d.scripts);
  }catch(err){document.getElementById('scriptOut').innerHTML='<p class="text-xs text-red-400">Error: '+err.message+'</p>'}
  btn.innerHTML='<i class="fas fa-magic"></i> GENERATE 5 SCRIPTS';btn.disabled=false;
});

function renderScripts(s){
  const types=[{k:'coldIntro',l:'Cold Intro',i:'fa-paper-plane',c:'blue'},{k:'followUp',l:'Follow Up 1',i:'fa-redo',c:'amber'},{k:'followUp2',l:'Follow Up 2',i:'fa-clock',c:'orange'},{k:'closingPush',l:'Closing Push',i:'fa-handshake',c:'green'},{k:'afterClose',l:'After Close',i:'fa-gift',c:'purple'}];
  let h='<div class="space-y-3">';
  types.forEach(t=>{if(s[t.k])h+='<div class="p-2.5 bg-'+t.c+'-950/10 rounded-xl border border-'+t.c+'-900/10"><div class="flex justify-between mb-1"><p class="text-[10px] font-bold text-'+t.c+'-400"><i class="fas '+t.i+' mr-1"></i>'+t.l+'</p><button onclick="copyTxt(this.closest(\\'.rounded-xl\\').querySelector(\\'.stxt\\').textContent)" class="text-[9px] bg-'+t.c+'-800/20 px-1.5 py-0.5 rounded text-'+t.c+'-300"><i class="fas fa-copy mr-1"></i>Copy</button></div><p class="text-[10px] text-gray-400 whitespace-pre-wrap stxt">'+s[t.k]+'</p></div>'});
  if(s.tips)h+='<div class="p-2.5 bg-pink-950/10 rounded-xl border border-pink-900/10"><p class="text-[10px] font-bold text-pink-400 mb-1"><i class="fas fa-lightbulb mr-1"></i>Tips</p><p class="text-[10px] text-gray-400">'+s.tips+'</p></div>';
  if(s.bestSendTime)h+='<p class="text-[10px] text-gray-600"><i class="fas fa-clock text-gold mr-1"></i>Best time: '+s.bestSendTime+'</p>';
  if(s.doNotDo)h+='<p class="text-[10px] text-red-400/70"><i class="fas fa-ban mr-1"></i>'+s.doNotDo+'</p>';
  h+='</div>';
  document.getElementById('scriptOut').innerHTML=h;
}

// ============================================================
// DEMO GENERATOR
// ============================================================
document.getElementById('demoForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const btn=e.target.querySelector('button');
  btn.innerHTML='<span class="loading"></span> Generating...';btn.disabled=true;
  document.getElementById('demoOut').innerHTML='<div class="text-center py-16"><span class="loading" style="width:32px;height:32px;border-width:3px"></span><p class="text-xs text-gray-500 mt-3">AI sedang membuat landing page...</p><p class="text-[10px] text-gray-700">Estimasi ~15-30 detik</p></div>';
  try{
    const r=await fetch('/api/ai/generate-demo',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({businessName:document.getElementById('dName').value,category:document.getElementById('dCat').value,phone:document.getElementById('dPhone').value,address:document.getElementById('dAddr').value,services:document.getElementById('dServices').value})});
    const d=await r.json();
    if(d.success&&d.html){
      demoHTML=d.html;
      document.getElementById('demoOut').innerHTML='<iframe srcdoc="'+escapeAttr(d.html)+'" class="w-full h-[450px] rounded-xl border border-gray-800" sandbox="allow-scripts allow-same-origin"></iframe>';
      document.getElementById('demoOpenBtn').classList.remove('hidden');
      showToast('Demo generated! Klik Fullscreen untuk preview.');
    } else {
      document.getElementById('demoOut').innerHTML='<p class="text-xs text-red-400 p-4">'+(d.error||'Failed')+'</p>';
    }
  }catch(err){document.getElementById('demoOut').innerHTML='<p class="text-xs text-red-400">Error: '+err.message+'</p>'}
  btn.innerHTML='<i class="fas fa-wand-magic-sparkles"></i> GENERATE DEMO WEBSITE';btn.disabled=false;
});

function escapeAttr(s){return s.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
function openDemoFullscreen(){if(!demoHTML)return;const f=document.getElementById('demoFrame');f.srcdoc=demoHTML;document.getElementById('demoFS').classList.remove('hidden')}
function closeDemoFS(){document.getElementById('demoFS').classList.add('hidden')}

// ============================================================
// TOOLS
// ============================================================
document.getElementById('intelForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const btn=e.target.querySelector('button');btn.innerHTML='<span class="loading"></span> Analyzing...';btn.disabled=true;
  try{
    const r=await fetch('/api/ai/competitive-intel',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({businessName:document.getElementById('intelBiz').value,category:document.getElementById('intelCat').value,area:document.getElementById('intelArea').value})});
    const d=await r.json();
    if(d.success&&d.intel){const i=d.intel;let h='<div class="space-y-2 mt-2 slide-in">';
      if(i.marketOverview)h+='<div class="bg-dark-950/50 rounded-lg p-2.5"><p class="text-[10px] text-gray-400">'+i.marketOverview+'</p></div>';
      if(i.competitiveAdvantages)h+='<div class="bg-green-950/10 rounded-lg p-2.5 border border-green-900/10"><p class="text-[10px] font-bold text-green-400 mb-1">Our Advantages</p>'+i.competitiveAdvantages.map(a=>'<p class="text-[10px] text-gray-400"><i class="fas fa-check text-green-500 mr-1"></i>'+a+'</p>').join('')+'</div>';
      if(i.pricingBenchmark)h+='<div class="bg-gold/5 rounded-lg p-2.5 border border-gold/10"><p class="text-[10px] font-bold text-gold mb-1">Pricing Benchmark</p>'+Object.entries(i.pricingBenchmark).map(([k,v])=>'<div class="flex justify-between text-[10px]"><span class="text-gray-500">'+k+'</span><span class="text-white">'+v+'</span></div>').join('')+'</div>';
      if(i.winStrategy)h+='<div class="bg-amber-950/10 rounded-lg p-2.5 border border-amber-900/10"><p class="text-[10px] font-bold text-amber-400 mb-1">Win Strategy</p><p class="text-[10px] text-gray-400">'+i.winStrategy+'</p></div>';
      h+='</div>';document.getElementById('intelOut').innerHTML=h}
  }catch(err){document.getElementById('intelOut').innerHTML='<p class="text-xs text-red-400">Error: '+err.message+'</p>'}
  btn.innerHTML='<i class="fas fa-binoculars mr-1"></i>ANALYZE COMPETITION';btn.disabled=false;
});

document.getElementById('promptForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const btn=e.target.querySelector('button');btn.innerHTML='<span class="loading"></span> Generating...';btn.disabled=true;
  try{
    const r=await fetch('/api/ai/generate-master-prompt',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({projectType:document.getElementById('prType').value,features:document.getElementById('prFeats').value,targetMarket:document.getElementById('prTarget').value})});
    const d=await r.json();
    if(d.success&&d.prompt){
      document.getElementById('promptOut').innerHTML='<div class="mt-2 bg-dark-950/50 rounded-lg p-3 max-h-64 overflow-y-auto"><div class="flex justify-between mb-2"><p class="text-[10px] font-bold text-gold">Generated Prompt</p><button onclick="copyTxt(document.getElementById(\\'promptText\\').textContent)" class="text-[9px] bg-gold/20 px-1.5 py-0.5 rounded text-gold"><i class="fas fa-copy mr-1"></i>Copy All</button></div><pre id="promptText" class="text-[10px] text-gray-400 whitespace-pre-wrap">'+d.prompt+'</pre></div>';
    }
  }catch(err){document.getElementById('promptOut').innerHTML='<p class="text-xs text-red-400">Error: '+err.message+'</p>'}
  btn.innerHTML='<i class="fas fa-scroll mr-1"></i>GENERATE MASTER PROMPT';btn.disabled=false;
});

// ============================================================
// PIPELINE CRM
// ============================================================
async function refreshLeads(){
  try{const r=await fetch('/api/leads');const d=await r.json();if(d.success&&Array.isArray(d.data))allLeads=d.data;else allLeads=JSON.parse(localStorage.getItem('huntLeads')||'[]')}
  catch{allLeads=JSON.parse(localStorage.getItem('huntLeads')||'[]')}
  renderPipeline();updateDash();
}

function renderPipeline(){
  const map={new:{el:'pNew',cnt:'cNew'},contacted:{el:'pContacted',cnt:'cContacted'},follow_up:{el:'pFollowUp',cnt:'cFollowUp'},closed:{el:'pClosed',cnt:'cClosed'}};
  Object.values(map).forEach(m=>{document.getElementById(m.el).innerHTML=''});
  const g={new:[],contacted:[],follow_up:[],closed:[]};
  allLeads.forEach(l=>{const s=l.status||'new';(g[s]||g.new).push(l)});
  Object.entries(g).forEach(([status,leads])=>{
    document.getElementById(map[status].cnt).textContent=leads.length;
    leads.forEach(l=>{
      const vc=l.verdict==='HOT_LEAD'?'hot':l.verdict==='WARM_LEAD'?'warm':'cold';
      const d=document.createElement('div');
      d.className='bg-dark-950/50 rounded-lg p-2.5 border border-gray-800/30 hover:border-gold/15 cursor-pointer transition-all';
      d.onclick=()=>showLeadModal(l);
      d.innerHTML='<div class="flex items-center justify-between mb-0.5"><p class="text-[10px] font-bold text-white truncate flex-1">'+(l.business_name||'?')+'</p><span class="badge '+vc+' ml-1">'+(l.verdict||'').replace('_LEAD','')+'</span></div><p class="text-[9px] text-gray-600">'+(l.category||'')+'</p><div class="flex justify-between mt-1"><span class="text-[9px] text-gray-700 truncate">'+(l.suggested_service||'')+'</span><span class="text-[9px] font-bold text-gold">'+(l.score||0)+'/100</span></div>';
      document.getElementById(map[status].el).appendChild(d);
    });
  });
}

function showLeadModal(l){
  document.getElementById('modalTitle').innerHTML='<i class="fas fa-user-tie mr-1.5"></i>'+l.business_name;
  let h='<div class="space-y-2.5">';
  h+='<div class="grid grid-cols-2 gap-1.5 text-[10px]"><div class="bg-dark-950/50 p-2 rounded-lg"><span class="text-gray-600">Rating:</span> <span class="text-white">'+(l.rating||'-')+'/5</span></div><div class="bg-dark-950/50 p-2 rounded-lg"><span class="text-gray-600">Reviews:</span> <span class="text-white">'+(l.total_reviews||0)+'</span></div><div class="bg-dark-950/50 p-2 rounded-lg"><span class="text-gray-600">Phone:</span> <span class="text-white">'+(l.phone||'-')+'</span></div><div class="bg-dark-950/50 p-2 rounded-lg"><span class="text-gray-600">Web:</span> <span class="text-white">'+(l.has_website?'Yes':'No')+'</span></div></div>';
  if(l.address)h+='<p class="text-[10px] text-gray-500"><i class="fas fa-map-marker-alt text-red-400 mr-1"></i>'+l.address+'</p>';
  if(l.suggested_service)h+='<p class="text-[10px]"><span class="text-gold font-bold">Suggested:</span> '+l.suggested_service+' ('+l.suggested_price+')</p>';
  if(l.whatsapp_script)h+='<div class="bg-emerald-950/10 p-2.5 rounded-xl border border-emerald-900/10"><div class="flex justify-between mb-1"><p class="text-[10px] font-bold text-emerald-400"><i class="fab fa-whatsapp mr-1"></i>WA Script</p><button onclick="copyTxt(document.getElementById(\'mScript\').textContent)" class="text-[9px] bg-emerald-800/20 px-1.5 py-0.5 rounded text-emerald-300"><i class="fas fa-copy mr-1"></i>Copy</button></div><p id="mScript" class="text-[10px] text-gray-400 whitespace-pre-wrap">'+l.whatsapp_script+'</p></div>';
  h+='<div class="flex gap-2"><select id="mStatus" class="flex-1 px-2.5 py-2 rounded-lg text-[10px]"><option value="new" '+(l.status==='new'?'selected':'')+'>New</option><option value="contacted" '+(l.status==='contacted'?'selected':'')+'>Contacted</option><option value="follow_up" '+(l.status==='follow_up'?'selected':'')+'>Follow Up</option><option value="closed" '+(l.status==='closed'?'selected':'')+'>Closed</option></select><input type="number" id="mDeal" placeholder="Deal (Rp)" value="'+(l.deal_value||'')+'" class="flex-1 px-2.5 py-2 rounded-lg text-[10px]"></div>';
  h+='<div class="flex gap-2"><button onclick="updateLead(\''+l.id+'\')" class="flex-1 bg-gold/15 hover:bg-gold/25 border border-gold/20 text-gold py-2 rounded-lg text-[10px] font-bold"><i class="fas fa-save mr-1"></i>Update</button><button onclick="deleteLead(\''+l.id+'\')" class="bg-red-600/15 hover:bg-red-600/25 border border-red-500/20 text-red-400 py-2 px-3 rounded-lg text-[10px] font-bold"><i class="fas fa-trash"></i></button>'+(l.phone?'<a href="https://wa.me/'+(l.phone||'').replace(/[^0-9]/g,'').replace(/^0/,'62')+'" target="_blank" class="bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/20 text-emerald-400 py-2 px-3 rounded-lg text-[10px] font-bold"><i class="fab fa-whatsapp"></i></a>':'')+'</div></div>';
  document.getElementById('modalBody').innerHTML=h;
  document.getElementById('modal').classList.remove('hidden');
}

async function updateLead(id){
  const u={status:document.getElementById('mStatus').value,deal_value:parseInt(document.getElementById('mDeal').value)||0};
  try{await fetch('/api/leads/'+id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(u)})}
  catch{const i=allLeads.findIndex(l=>l.id==id);if(i!==-1){Object.assign(allLeads[i],u);localStorage.setItem('huntLeads',JSON.stringify(allLeads))}}
  closeModal();showToast('Updated!');refreshLeads();loadStats();
}

async function deleteLead(id){
  if(!confirm('Delete lead?'))return;
  try{await fetch('/api/leads/'+id,{method:'DELETE'})}catch{allLeads=allLeads.filter(l=>l.id!=id);localStorage.setItem('huntLeads',JSON.stringify(allLeads))}
  closeModal();showToast('Deleted');refreshLeads();loadStats();
}

function closeModal(){document.getElementById('modal').classList.add('hidden')}

// ============================================================
// DASHBOARD
// ============================================================
async function loadStats(){
  try{const r=await fetch('/api/stats');const d=await r.json();if(d.success)stats=d.stats}
  catch{stats={totalLeads:allLeads.length,hotLeads:allLeads.filter(l=>l.verdict==='HOT_LEAD').length,warmLeads:allLeads.filter(l=>l.verdict==='WARM_LEAD').length,coldLeads:allLeads.filter(l=>l.verdict==='COLD_LEAD').length,contacted:allLeads.filter(l=>['contacted','follow_up','closed'].includes(l.status)).length,closed:allLeads.filter(l=>l.status==='closed').length,totalRevenue:allLeads.filter(l=>l.status==='closed').reduce((s,l)=>s+(l.deal_value||0),0)}}
  updateDash();
}

function updateDash(){
  const s=stats;if(!s.totalLeads&&s.totalLeads!==0)return;
  document.getElementById('kLeads').textContent=s.totalLeads||0;
  document.getElementById('kHot').textContent=s.hotLeads||0;
  document.getElementById('kContact').textContent=s.contacted||0;
  document.getElementById('kClosed').textContent=s.closed||0;
  const rate=s.totalLeads>0?Math.round((s.closed||0)/(s.totalLeads)*100):0;
  document.getElementById('kRate').textContent=rate+'%';
  document.getElementById('hLeads').textContent=s.totalLeads||0;
  document.getElementById('hHot').textContent=s.hotLeads||0;
  document.getElementById('hClosed').textContent=s.closed||0;
  const rev=s.totalRevenue||0;
  document.getElementById('hRev').textContent=rev.toLocaleString('id-ID');
  document.getElementById('dashRev').textContent='Rp '+rev.toLocaleString('id-ID');
  document.getElementById('dashRevBig').textContent='Rp '+rev.toLocaleString('id-ID');
  const pct=Math.min((rev/7800000)*100,100);
  document.getElementById('revBar').style.width=pct+'%';
  document.getElementById('ringPct').textContent=Math.round(pct)+'%';
  document.getElementById('ring').style.strokeDashoffset=220-(220*pct/100);
  if(allLeads.length>0){
    document.getElementById('recentAct').innerHTML=allLeads.slice(0,6).map(l=>'<div class="flex items-center gap-2 p-2 rounded-lg bg-dark-950/30 hover:bg-dark-950/50 cursor-pointer" onclick="switchTab(\'pipeline\')"><div class="w-7 h-7 rounded-lg bg-'+(l.verdict==='HOT_LEAD'?'red':l.verdict==='WARM_LEAD'?'amber':'blue')+'-500/10 flex items-center justify-center flex-shrink-0"><i class="fas fa-store text-'+(l.verdict==='HOT_LEAD'?'red':l.verdict==='WARM_LEAD'?'amber':'blue')+'-400 text-[10px]"></i></div><div class="flex-1 min-w-0"><p class="text-[10px] font-semibold text-white truncate">'+l.business_name+'</p><p class="text-[9px] text-gray-600">'+l.category+' | '+l.status+'</p></div><span class="text-[10px] font-bold text-gold">'+l.score+'</span></div>').join('');
  }
}

// ============================================================
// ARSENAL
// ============================================================
const SERVICES=[
  {name:'Instant Landing Page',price:'Rp 250K',time:'1 Jam',icon:'fa-globe',color:'blue',desc:'Landing page mobile-friendly + CTA WhatsApp.',tpl:'Halo Kak [Nama]! Saya lihat bisnis Kakak bagus banget ratingnya di Maps. Sayang belum ada landing page yang keren. Saya bisa buatkan dalam 1 jam, cuma Rp 250rb. Mau saya kasih preview dulu?'},
  {name:'Website 5 Page',price:'Rp 750K',time:'1-2 Hari',icon:'fa-laptop-code',color:'purple',desc:'Website profesional: Home, About, Services, Gallery, Contact.',tpl:'Halo Kak [Nama]! Website bisnis profesional penting di era digital. Saya buatkan 5 halaman lengkap SEO & mobile-friendly Rp 750rb. Mau lihat contohnya?'},
  {name:'WA Auto-Reply Bot',price:'Rp 400K',time:'2 Jam',icon:'fa-robot',color:'emerald',desc:'Bot WA auto-reply FAQ, produk, harga, jam buka.',tpl:'Halo Kak [Nama]! Capek jawab pertanyaan sama terus di WA? Saya setting bot auto-reply. Setup Rp 400rb sekali. Mau demo?'},
  {name:'GMaps Optimize',price:'Rp 150K',time:'30 Min',icon:'fa-map-marker-alt',color:'red',desc:'Optimasi profil Google Maps agar top search lokal.',tpl:'Halo Kak [Nama]! Profil GMaps Kakak belum optimal. Dengan optimasi, bisa muncul di urutan atas pencarian lokal. Cuma Rp 150rb.'},
  {name:'AI Content Calendar',price:'Rp 300K',time:'1 Jam',icon:'fa-calendar-alt',color:'pink',desc:'Content plan IG/TikTok 30 hari: caption, hashtag, jadwal.',tpl:'Halo Kak [Nama]! Feed IG bisa lebih rame. Content calendar 30 hari + caption + hashtag, AI-powered. Rp 300rb/bulan.'},
  {name:'E-Catalog WA',price:'Rp 200K',time:'1-2 Jam',icon:'fa-shopping-bag',color:'amber',desc:'Katalog digital produk untuk share via WhatsApp.',tpl:'Halo Kak [Nama]! Daripada kirim foto produk satu-satu, punya katalog digital yang rapi. Customer klik link, lihat semua, langsung order. Rp 200rb.'},
  {name:'Full Digital Package',price:'Rp 1.5M',time:'3-5 Hari',icon:'fa-crown',color:'gold',desc:'BUNDLE: Web + Bot + GMaps + Content + Catalog. Hemat Rp 800K!',tpl:'Halo Kak [Nama]! Paket lengkap digitalisasi bisnis: Website + WA Bot + GMaps + Content + Catalog. Promo Rp 1.5M (normal Rp 2.3M).'},
  {name:'Digital Invitation',price:'Rp 50-200K',time:'1-2 Jam',icon:'fa-envelope-open-text',color:'rose',desc:'Undangan digital interaktif: RSVP, maps, galeri, music.',tpl:'Halo Kak [Nama]! Mau undangan digital keren? Interaktif + RSVP + maps + music. Mulai Rp 50rb.'},
  {name:'QRIS & Bio Link',price:'Rp 150K',time:'30 Min',icon:'fa-qrcode',color:'cyan',desc:'QRIS pembayaran + bio link profesional (custom Linktree).',tpl:'Halo Kak [Nama]! Setup QRIS + bio link profesional. Semua link bisnis dalam 1 halaman. Rp 150rb.'}
];

function renderArsenal(){
  document.getElementById('arsenalGrid').innerHTML=SERVICES.map(s=>'<div class="glass-card rounded-xl p-3 cursor-pointer group" onclick="copyTxt(\''+s.tpl.replace(/'/g,"\\'")+'\\n\\n--- Devil Hunter Web\')"><div class="flex items-start gap-2.5 mb-2"><div class="w-8 h-8 rounded-lg bg-'+s.color+'-500/10 flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform"><i class="fas '+s.icon+' text-'+s.color+'-400 text-sm"></i></div><div><p class="text-xs font-bold text-white">'+s.name+'</p><div class="flex items-center gap-1.5 mt-0.5"><span class="text-[10px] font-bold text-gold">'+s.price+'</span><span class="text-[9px] text-gray-600">| '+s.time+'</span></div></div></div><p class="text-[10px] text-gray-500">'+s.desc+'</p><p class="mt-2 text-[9px] text-gray-700 group-hover:text-gold transition-colors"><i class="fas fa-copy mr-1"></i>Klik untuk copy template WA</p></div>').join('');
}

// ============================================================
// UTILS
// ============================================================
function copyTxt(t){navigator.clipboard.writeText(t).then(()=>showToast('Copied!'))}
function showToast(m){document.getElementById('toastMsg').textContent=m;const t=document.getElementById('toast');t.classList.remove('hidden');setTimeout(()=>t.classList.add('hidden'),2500)}

// ============================================================
// INIT
// ============================================================
renderArsenal();refreshLeads();loadStats();
</script>
</body>
</html>`;
}

export default app
