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
// API ROUTES
// ============================================================

// Health check
app.get('/api/health', (c) => c.json({ status: 'ok', app: 'Devil Hunting Web', version: '1.0.0' }))

// --- GROQ AI Analysis ---
app.post('/api/ai/analyze-business', async (c) => {
  const { businessName, category, rating, totalReviews, hasWebsite, websiteUrl, address, phone } = await c.req.json()
  const apiKey = c.env.GROQ_API_KEY
  if (!apiKey) return c.json({ error: 'GROQ_API_KEY not configured' }, 500)

  const prompt = `Kamu adalah "Devil Hunter" - AI Sales Intelligence Agent untuk konsultan digital Indonesia.

Analisis bisnis berikut dan berikan rekomendasi ACTIONABLE:

BISNIS:
- Nama: ${businessName}
- Kategori: ${category}
- Rating: ${rating}/5 (${totalReviews} reviews)
- Website: ${hasWebsite ? websiteUrl : 'TIDAK ADA'}
- Alamat: ${address}
- Telepon: ${phone}

Berikan analisis dalam format JSON:
{
  "score": (0-100, semakin tinggi semakin potensial sebagai lead),
  "verdict": "HOT_LEAD" atau "WARM_LEAD" atau "COLD_LEAD",
  "painPoints": ["list 3 pain point utama bisnis ini"],
  "opportunities": ["list 3 peluang jasa yang bisa ditawarkan"],
  "suggestedService": "Jasa utama yang paling cocok ditawarkan",
  "suggestedPrice": "Range harga IDR yang reasonable",
  "whatsappScript": "Script WhatsApp yang siap copy-paste untuk outreach (dalam Bahasa Indonesia, personal, max 3 paragraf)",
  "closingTips": "Tips closing khusus untuk tipe bisnis ini",
  "urgencyAngle": "Angle urgency yang bisa dipakai"
}

PENTING: Jawab HANYA dalam format JSON valid, tanpa markdown atau teks tambahan.`

  try {
    const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.7,
        max_tokens: 2000
      })
    })
    const data: any = await resp.json()
    const content = data.choices?.[0]?.message?.content || '{}'
    try {
      const cleaned = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
      const parsed = JSON.parse(cleaned)
      return c.json({ success: true, analysis: parsed })
    } catch {
      return c.json({ success: true, analysis: { raw: content } })
    }
  } catch (err: any) {
    return c.json({ error: err.message }, 500)
  }
})

// --- Generate WhatsApp Script ---
app.post('/api/ai/generate-script', async (c) => {
  const { businessName, category, service, tone } = await c.req.json()
  const apiKey = c.env.GROQ_API_KEY
  if (!apiKey) return c.json({ error: 'GROQ_API_KEY not configured' }, 500)

  const prompt = `Buat script WhatsApp outreach untuk bisnis "${businessName}" (${category}).
Jasa yang ditawarkan: ${service}
Tone: ${tone || 'Professional & Friendly'}

Buat 3 versi script:
1. "Cold Intro" - Pesan pertama kali
2. "Follow Up" - Pesan follow up setelah tidak dibalas 1-2 hari  
3. "Closing Push" - Pesan untuk mendorong deal

Format JSON:
{
  "coldIntro": "...",
  "followUp": "...",
  "closingPush": "...",
  "tips": "Tips tambahan untuk bisnis tipe ini"
}

PENTING: Jawab HANYA dalam JSON valid. Script dalam Bahasa Indonesia yang natural & personal.`

  try {
    const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.8,
        max_tokens: 2000
      })
    })
    const data: any = await resp.json()
    const content = data.choices?.[0]?.message?.content || '{}'
    try {
      const cleaned = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
      return c.json({ success: true, scripts: JSON.parse(cleaned) })
    } catch {
      return c.json({ success: true, scripts: { raw: content } })
    }
  } catch (err: any) {
    return c.json({ error: err.message }, 500)
  }
})

// --- Supabase proxy for leads CRM ---
app.post('/api/leads', async (c) => {
  const lead = await c.req.json()
  const supabaseUrl = c.env.SUPABASE_URL
  const supabaseKey = c.env.SUPABASE_SERVICE_ROLE_KEY || c.env.SUPABASE_ANON_KEY
  if (!supabaseUrl || !supabaseKey) return c.json({ error: 'Supabase not configured' }, 500)

  try {
    const resp = await fetch(`${supabaseUrl}/rest/v1/hunting_leads`, {
      method: 'POST',
      headers: {
        'apikey': supabaseKey,
        'Authorization': `Bearer ${supabaseKey}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=representation'
      },
      body: JSON.stringify(lead)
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
    const resp = await fetch(`${supabaseUrl}/rest/v1/hunting_leads?order=created_at.desc`, {
      headers: {
        'apikey': supabaseKey,
        'Authorization': `Bearer ${supabaseKey}`
      }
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
      method: 'PATCH',
      headers: {
        'apikey': supabaseKey,
        'Authorization': `Bearer ${supabaseKey}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=representation'
      },
      body: JSON.stringify(updates)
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
      method: 'DELETE',
      headers: {
        'apikey': supabaseKey,
        'Authorization': `Bearer ${supabaseKey}`
      }
    })
    return c.json({ success: true })
  } catch (err: any) {
    return c.json({ error: err.message }, 500)
  }
})

// --- Stats API ---
app.get('/api/stats', async (c) => {
  const supabaseUrl = c.env.SUPABASE_URL
  const supabaseKey = c.env.SUPABASE_SERVICE_ROLE_KEY || c.env.SUPABASE_ANON_KEY
  if (!supabaseUrl || !supabaseKey) return c.json({
    success: true, stats: { totalLeads: 0, hotLeads: 0, warmLeads: 0, coldLeads: 0, contacted: 0, closed: 0, totalRevenue: 0 }
  })

  try {
    const resp = await fetch(`${supabaseUrl}/rest/v1/hunting_leads?select=*`, {
      headers: { 'apikey': supabaseKey, 'Authorization': `Bearer ${supabaseKey}` }
    })
    const leads: any[] = await resp.json() as any[]
    const stats = {
      totalLeads: leads.length,
      hotLeads: leads.filter((l: any) => l.verdict === 'HOT_LEAD').length,
      warmLeads: leads.filter((l: any) => l.verdict === 'WARM_LEAD').length,
      coldLeads: leads.filter((l: any) => l.verdict === 'COLD_LEAD').length,
      contacted: leads.filter((l: any) => l.status === 'contacted' || l.status === 'follow_up' || l.status === 'closed').length,
      closed: leads.filter((l: any) => l.status === 'closed').length,
      totalRevenue: leads.filter((l: any) => l.status === 'closed').reduce((sum: number, l: any) => sum + (l.deal_value || 0), 0)
    }
    return c.json({ success: true, stats })
  } catch {
    return c.json({ success: true, stats: { totalLeads: 0, hotLeads: 0, warmLeads: 0, coldLeads: 0, contacted: 0, closed: 0, totalRevenue: 0 } })
  }
})

// ============================================================
// MAIN HTML PAGE - DEVIL HUNTING WEB SUPER APP
// ============================================================
app.get('/', (c) => {
  return c.html(getMainHTML())
})

function getMainHTML(): string {
  return `<!DOCTYPE html>
<html lang="id" class="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Devil Hunting Web | Sovereign Reign Store</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.5.0/css/all.min.css" rel="stylesheet">
  <script>
    tailwind.config = {
      darkMode: 'class',
      theme: {
        extend: {
          colors: {
            brand: { 50:'#fef2f2',100:'#fee2e2',200:'#fecaca',300:'#fca5a5',400:'#f87171',500:'#ef4444',600:'#dc2626',700:'#b91c1c',800:'#991b1b',900:'#7f1d1d' },
            dark: { 50:'#f8fafc',100:'#f1f5f9',200:'#e2e8f0',300:'#cbd5e1',400:'#94a3b8',500:'#64748b',600:'#475569',700:'#334155',800:'#1e293b',900:'#0f172a',950:'#020617' },
            gold: '#D4AF37',
            electric: '#00AEEF'
          }
        }
      }
    }
  </script>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=Playfair+Display:wght@700;800;900&display=swap');
    body { font-family: 'Inter', sans-serif; background: #0f172a; }
    h1, h2, h3 { font-family: 'Playfair Display', serif; }
    .glass { background: rgba(30, 41, 59, 0.8); backdrop-filter: blur(20px); border: 1px solid rgba(148, 163, 184, 0.1); }
    .glass-card { background: rgba(30, 41, 59, 0.6); backdrop-filter: blur(12px); border: 1px solid rgba(148, 163, 184, 0.08); transition: all 0.3s; }
    .glass-card:hover { border-color: rgba(212, 175, 55, 0.3); transform: translateY(-2px); box-shadow: 0 8px 30px rgba(212, 175, 55, 0.1); }
    .glow-red { box-shadow: 0 0 30px rgba(239, 68, 68, 0.3); }
    .glow-gold { box-shadow: 0 0 30px rgba(212, 175, 55, 0.3); }
    .glow-blue { box-shadow: 0 0 30px rgba(0, 174, 239, 0.3); }
    .pulse-dot { animation: pulse 2s infinite; }
    @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
    .slide-in { animation: slideIn 0.5s ease-out; }
    @keyframes slideIn { from { transform: translateY(20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
    .gradient-text { background: linear-gradient(135deg, #D4AF37, #ef4444, #00AEEF); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
    .score-ring { position: relative; width: 80px; height: 80px; }
    .score-ring svg { transform: rotate(-90deg); }
    .tab-btn.active { border-color: #D4AF37; color: #D4AF37; background: rgba(212, 175, 55, 0.1); }
    .status-badge { padding: 2px 10px; border-radius: 9999px; font-size: 0.7rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; }
    .hot { background: rgba(239, 68, 68, 0.2); color: #fca5a5; border: 1px solid rgba(239, 68, 68, 0.3); }
    .warm { background: rgba(245, 158, 11, 0.2); color: #fcd34d; border: 1px solid rgba(245, 158, 11, 0.3); }
    .cold { background: rgba(59, 130, 246, 0.2); color: #93c5fd; border: 1px solid rgba(59, 130, 246, 0.3); }
    textarea, input, select { background: rgba(15, 23, 42, 0.8) !important; border: 1px solid rgba(148, 163, 184, 0.2) !important; color: #e2e8f0 !important; }
    textarea:focus, input:focus, select:focus { border-color: #D4AF37 !important; outline: none; box-shadow: 0 0 0 2px rgba(212, 175, 55, 0.2); }
    ::-webkit-scrollbar { width: 6px; }
    ::-webkit-scrollbar-track { background: #0f172a; }
    ::-webkit-scrollbar-thumb { background: #334155; border-radius: 3px; }
    .modal-overlay { background: rgba(0,0,0,0.7); backdrop-filter: blur(4px); }
    .pipeline-col { min-height: 400px; }
  </style>
</head>
<body class="min-h-screen text-gray-200">

  <!-- HEADER -->
  <header class="glass sticky top-0 z-50 border-b border-gray-800/50">
    <div class="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-red-600 to-amber-500 flex items-center justify-center glow-red">
          <i class="fas fa-crosshairs text-white text-lg"></i>
        </div>
        <div>
          <h1 class="text-xl font-black gradient-text leading-tight" style="font-family:'Playfair Display',serif">Devil Hunting Web</h1>
          <p class="text-[10px] text-gray-500 tracking-wider uppercase">Sovereign Reign Store | Revenue Siege Engine</p>
        </div>
      </div>
      <div class="flex items-center gap-4">
        <div id="statsBar" class="hidden md:flex items-center gap-4 text-xs">
          <span class="flex items-center gap-1"><i class="fas fa-bullseye text-red-400"></i> <span id="statLeads">0</span> Leads</span>
          <span class="flex items-center gap-1"><i class="fas fa-fire text-amber-400"></i> <span id="statHot">0</span> Hot</span>
          <span class="flex items-center gap-1"><i class="fas fa-handshake text-green-400"></i> <span id="statClosed">0</span> Closed</span>
          <span class="flex items-center gap-1 text-gold font-bold"><i class="fas fa-coins"></i> Rp <span id="statRevenue">0</span></span>
        </div>
        <div class="pulse-dot w-2 h-2 rounded-full bg-green-400"></div>
      </div>
    </div>
  </header>

  <!-- NAVIGATION TABS -->
  <nav class="glass border-b border-gray-800/30">
    <div class="max-w-7xl mx-auto px-4 flex gap-1 overflow-x-auto py-1">
      <button onclick="switchTab('dashboard')" class="tab-btn active px-4 py-2.5 text-xs font-semibold rounded-lg border border-transparent whitespace-nowrap transition-all">
        <i class="fas fa-chart-line mr-1.5"></i>Dashboard
      </button>
      <button onclick="switchTab('scanner')" class="tab-btn px-4 py-2.5 text-xs font-semibold rounded-lg border border-transparent whitespace-nowrap transition-all text-gray-400 hover:text-gray-200">
        <i class="fas fa-satellite-dish mr-1.5"></i>Business Scanner
      </button>
      <button onclick="switchTab('pipeline')" class="tab-btn px-4 py-2.5 text-xs font-semibold rounded-lg border border-transparent whitespace-nowrap transition-all text-gray-400 hover:text-gray-200">
        <i class="fas fa-columns mr-1.5"></i>Pipeline CRM
      </button>
      <button onclick="switchTab('scripts')" class="tab-btn px-4 py-2.5 text-xs font-semibold rounded-lg border border-transparent whitespace-nowrap transition-all text-gray-400 hover:text-gray-200">
        <i class="fas fa-robot mr-1.5"></i>AI Scripts
      </button>
      <button onclick="switchTab('arsenal')" class="tab-btn px-4 py-2.5 text-xs font-semibold rounded-lg border border-transparent whitespace-nowrap transition-all text-gray-400 hover:text-gray-200">
        <i class="fas fa-box-open mr-1.5"></i>Service Arsenal
      </button>
    </div>
  </nav>

  <!-- MAIN CONTENT -->
  <main class="max-w-7xl mx-auto px-4 py-6">

    <!-- ===== DASHBOARD TAB ===== -->
    <div id="tab-dashboard" class="tab-content slide-in">
      <!-- Revenue Target Banner -->
      <div class="glass-card rounded-2xl p-6 mb-6 bg-gradient-to-r from-red-900/20 via-dark-800/50 to-amber-900/20 border-gold/20">
        <div class="flex flex-col md:flex-row items-center justify-between gap-4">
          <div>
            <p class="text-xs text-gold uppercase tracking-widest font-semibold mb-1">The $500 Holy Path</p>
            <h2 class="text-3xl font-black text-white" style="font-family:'Playfair Display',serif">Revenue Target: <span class="gradient-text">Rp 7.800.000</span></h2>
            <p class="text-sm text-gray-400 mt-1">30-Day Guaranteed Execution | Sovereign Reign Store</p>
          </div>
          <div class="text-center">
            <div class="score-ring mx-auto">
              <svg width="80" height="80" viewBox="0 0 80 80">
                <circle cx="40" cy="40" r="35" fill="none" stroke="#1e293b" stroke-width="6"/>
                <circle id="progressRing" cx="40" cy="40" r="35" fill="none" stroke="url(#grad)" stroke-width="6" stroke-linecap="round" stroke-dasharray="220" stroke-dashoffset="220"/>
                <defs><linearGradient id="grad"><stop offset="0%" stop-color="#D4AF37"/><stop offset="100%" stop-color="#ef4444"/></linearGradient></defs>
              </svg>
              <div class="absolute inset-0 flex items-center justify-center">
                <span id="progressPct" class="text-lg font-black text-gold">0%</span>
              </div>
            </div>
            <p class="text-xs text-gray-500 mt-1">Progress</p>
          </div>
        </div>
      </div>

      <!-- KPI Cards -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div class="glass-card rounded-xl p-4 text-center">
          <div class="w-10 h-10 mx-auto rounded-lg bg-red-500/20 flex items-center justify-center mb-2"><i class="fas fa-bullseye text-red-400"></i></div>
          <p class="text-2xl font-black text-white" id="kpiLeads">0</p>
          <p class="text-xs text-gray-500">Total Leads</p>
        </div>
        <div class="glass-card rounded-xl p-4 text-center">
          <div class="w-10 h-10 mx-auto rounded-lg bg-amber-500/20 flex items-center justify-center mb-2"><i class="fas fa-fire text-amber-400"></i></div>
          <p class="text-2xl font-black text-white" id="kpiHot">0</p>
          <p class="text-xs text-gray-500">Hot Leads</p>
        </div>
        <div class="glass-card rounded-xl p-4 text-center">
          <div class="w-10 h-10 mx-auto rounded-lg bg-blue-500/20 flex items-center justify-center mb-2"><i class="fas fa-paper-plane text-blue-400"></i></div>
          <p class="text-2xl font-black text-white" id="kpiContacted">0</p>
          <p class="text-xs text-gray-500">Contacted</p>
        </div>
        <div class="glass-card rounded-xl p-4 text-center">
          <div class="w-10 h-10 mx-auto rounded-lg bg-green-500/20 flex items-center justify-center mb-2"><i class="fas fa-handshake text-green-400"></i></div>
          <p class="text-2xl font-black text-white" id="kpiClosed">0</p>
          <p class="text-xs text-gray-500">Deals Closed</p>
        </div>
      </div>

      <!-- Revenue + Recent Leads -->
      <div class="grid md:grid-cols-2 gap-6">
        <div class="glass-card rounded-xl p-5">
          <h3 class="text-sm font-bold text-gold mb-4"><i class="fas fa-coins mr-2"></i>Revenue Tracker</h3>
          <div class="text-center py-8">
            <p class="text-xs text-gray-500 uppercase tracking-widest">Total Revenue</p>
            <p class="text-4xl font-black gradient-text mt-2" id="totalRevDisplay">Rp 0</p>
            <p class="text-xs text-gray-500 mt-2">Target: Rp 7.800.000 ($500 USD)</p>
            <div class="w-full bg-dark-900 rounded-full h-3 mt-4 overflow-hidden">
              <div id="revenueBar" class="h-full rounded-full bg-gradient-to-r from-red-500 via-amber-500 to-gold transition-all duration-1000" style="width:0%"></div>
            </div>
          </div>
        </div>
        <div class="glass-card rounded-xl p-5">
          <h3 class="text-sm font-bold text-gold mb-4"><i class="fas fa-clock mr-2"></i>Recent Activity</h3>
          <div id="recentActivity" class="space-y-3 max-h-64 overflow-y-auto">
            <div class="text-center py-8 text-gray-600">
              <i class="fas fa-ghost text-3xl mb-2"></i>
              <p class="text-xs">Belum ada aktivitas. Mulai scanning bisnis!</p>
            </div>
          </div>
        </div>
      </div>

      <!-- Quick Action -->
      <div class="mt-6 glass-card rounded-xl p-5 border-gold/20">
        <h3 class="text-sm font-bold text-gold mb-3"><i class="fas fa-bolt mr-2"></i>Quick Action: Hunting Hari Ini</h3>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
          <button onclick="switchTab('scanner')" class="bg-red-600/20 hover:bg-red-600/30 border border-red-500/30 rounded-xl p-4 text-center transition-all">
            <i class="fas fa-search text-red-400 text-xl mb-2"></i>
            <p class="text-xs font-semibold text-red-300">Scan Bisnis Baru</p>
          </button>
          <button onclick="switchTab('scripts')" class="bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/30 rounded-xl p-4 text-center transition-all">
            <i class="fas fa-magic text-amber-400 text-xl mb-2"></i>
            <p class="text-xs font-semibold text-amber-300">Generate Script</p>
          </button>
          <button onclick="switchTab('pipeline')" class="bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 rounded-xl p-4 text-center transition-all">
            <i class="fas fa-tasks text-blue-400 text-xl mb-2"></i>
            <p class="text-xs font-semibold text-blue-300">Manage Pipeline</p>
          </button>
          <button onclick="switchTab('arsenal')" class="bg-green-600/20 hover:bg-green-600/30 border border-green-500/30 rounded-xl p-4 text-center transition-all">
            <i class="fas fa-store text-green-400 text-xl mb-2"></i>
            <p class="text-xs font-semibold text-green-300">Service Arsenal</p>
          </button>
        </div>
      </div>
    </div>

    <!-- ===== SCANNER TAB ===== -->
    <div id="tab-scanner" class="tab-content hidden slide-in">
      <div class="grid md:grid-cols-5 gap-6">
        <!-- Scanner Form -->
        <div class="md:col-span-2">
          <div class="glass-card rounded-xl p-5">
            <h3 class="text-sm font-bold text-gold mb-4"><i class="fas fa-crosshairs mr-2"></i>Business Intel Scanner</h3>
            <p class="text-xs text-gray-500 mb-4">Masukkan data bisnis dari Google Maps. AI akan menganalisis potensi lead dan generate script outreach.</p>
            <form id="scannerForm" class="space-y-3">
              <div>
                <label class="text-xs text-gray-400 mb-1 block">Nama Bisnis *</label>
                <input type="text" id="bizName" placeholder="e.g. Cafe Kopi Nusantara" class="w-full px-3 py-2 rounded-lg text-sm" required>
              </div>
              <div>
                <label class="text-xs text-gray-400 mb-1 block">Kategori *</label>
                <select id="bizCategory" class="w-full px-3 py-2 rounded-lg text-sm">
                  <option value="Restoran/Cafe">Restoran / Cafe</option>
                  <option value="Barbershop/Salon">Barbershop / Salon</option>
                  <option value="Klinik Kecantikan">Klinik Kecantikan</option>
                  <option value="Bengkel/Otomotif">Bengkel / Otomotif</option>
                  <option value="Toko Retail">Toko Retail</option>
                  <option value="Jasa Aqiqah/Catering">Jasa Aqiqah / Catering</option>
                  <option value="Properti/Agen">Properti / Agen</option>
                  <option value="Toko Mebel">Toko Mebel</option>
                  <option value="Laundry">Laundry</option>
                  <option value="Gym/Fitness">Gym / Fitness</option>
                  <option value="Pet Shop">Pet Shop</option>
                  <option value="Lainnya">Lainnya</option>
                </select>
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="text-xs text-gray-400 mb-1 block">Rating</label>
                  <input type="number" id="bizRating" placeholder="4.5" min="1" max="5" step="0.1" class="w-full px-3 py-2 rounded-lg text-sm">
                </div>
                <div>
                  <label class="text-xs text-gray-400 mb-1 block">Total Reviews</label>
                  <input type="number" id="bizReviews" placeholder="120" class="w-full px-3 py-2 rounded-lg text-sm">
                </div>
              </div>
              <div>
                <label class="text-xs text-gray-400 mb-1 block">Alamat</label>
                <input type="text" id="bizAddress" placeholder="Jl. Sudirman No. 10, Jakarta" class="w-full px-3 py-2 rounded-lg text-sm">
              </div>
              <div>
                <label class="text-xs text-gray-400 mb-1 block">No. Telepon / WhatsApp</label>
                <input type="text" id="bizPhone" placeholder="08123456789" class="w-full px-3 py-2 rounded-lg text-sm">
              </div>
              <div>
                <label class="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
                  <input type="checkbox" id="bizHasWeb" class="rounded" onchange="document.getElementById('bizWebUrl').classList.toggle('hidden', !this.checked)">
                  Punya Website?
                </label>
                <input type="text" id="bizWebUrl" placeholder="https://..." class="hidden w-full px-3 py-2 rounded-lg text-sm mt-2">
              </div>
              <button type="submit" class="w-full bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-2">
                <i class="fas fa-crosshairs"></i> SCAN & ANALYZE
              </button>
            </form>
          </div>
        </div>

        <!-- Analysis Result -->
        <div class="md:col-span-3">
          <div id="scanResult" class="glass-card rounded-xl p-5 min-h-[500px]">
            <h3 class="text-sm font-bold text-gold mb-4"><i class="fas fa-brain mr-2"></i>AI Analysis Result</h3>
            <div id="scanResultContent" class="flex items-center justify-center h-96">
              <div class="text-center text-gray-600">
                <i class="fas fa-satellite-dish text-5xl mb-4"></i>
                <p class="text-sm">Masukkan data bisnis dan klik SCAN untuk mendapatkan analisis AI.</p>
                <p class="text-xs mt-2 text-gray-700">Powered by Groq AI (Llama-3.3-70b)</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ===== PIPELINE CRM TAB ===== -->
    <div id="tab-pipeline" class="tab-content hidden slide-in">
      <div class="flex items-center justify-between mb-4">
        <h3 class="text-sm font-bold text-gold"><i class="fas fa-columns mr-2"></i>Sales Pipeline</h3>
        <button onclick="refreshLeads()" class="text-xs bg-dark-800 hover:bg-dark-700 px-3 py-1.5 rounded-lg border border-gray-700 transition-all">
          <i class="fas fa-sync-alt mr-1"></i> Refresh
        </button>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
        <!-- New Leads -->
        <div class="glass-card rounded-xl p-4 pipeline-col">
          <div class="flex items-center gap-2 mb-3 pb-2 border-b border-gray-800">
            <div class="w-2 h-2 rounded-full bg-gray-400"></div>
            <p class="text-xs font-bold text-gray-400 uppercase tracking-wider">New Leads</p>
            <span id="countNew" class="ml-auto text-xs bg-gray-800 px-2 py-0.5 rounded-full">0</span>
          </div>
          <div id="pipeNew" class="space-y-2"></div>
        </div>
        <!-- Contacted -->
        <div class="glass-card rounded-xl p-4 pipeline-col">
          <div class="flex items-center gap-2 mb-3 pb-2 border-b border-blue-900/50">
            <div class="w-2 h-2 rounded-full bg-blue-400"></div>
            <p class="text-xs font-bold text-blue-400 uppercase tracking-wider">Contacted</p>
            <span id="countContacted" class="ml-auto text-xs bg-blue-900/50 px-2 py-0.5 rounded-full text-blue-300">0</span>
          </div>
          <div id="pipeContacted" class="space-y-2"></div>
        </div>
        <!-- Follow Up -->
        <div class="glass-card rounded-xl p-4 pipeline-col">
          <div class="flex items-center gap-2 mb-3 pb-2 border-b border-amber-900/50">
            <div class="w-2 h-2 rounded-full bg-amber-400"></div>
            <p class="text-xs font-bold text-amber-400 uppercase tracking-wider">Follow Up</p>
            <span id="countFollowUp" class="ml-auto text-xs bg-amber-900/50 px-2 py-0.5 rounded-full text-amber-300">0</span>
          </div>
          <div id="pipeFollowUp" class="space-y-2"></div>
        </div>
        <!-- Closed/Won -->
        <div class="glass-card rounded-xl p-4 pipeline-col">
          <div class="flex items-center gap-2 mb-3 pb-2 border-b border-green-900/50">
            <div class="w-2 h-2 rounded-full bg-green-400"></div>
            <p class="text-xs font-bold text-green-400 uppercase tracking-wider">Closed / Won</p>
            <span id="countClosed" class="ml-auto text-xs bg-green-900/50 px-2 py-0.5 rounded-full text-green-300">0</span>
          </div>
          <div id="pipeClosed" class="space-y-2"></div>
        </div>
      </div>
    </div>

    <!-- ===== AI SCRIPTS TAB ===== -->
    <div id="tab-scripts" class="tab-content hidden slide-in">
      <div class="grid md:grid-cols-2 gap-6">
        <div class="glass-card rounded-xl p-5">
          <h3 class="text-sm font-bold text-gold mb-4"><i class="fas fa-robot mr-2"></i>AI Script Generator</h3>
          <p class="text-xs text-gray-500 mb-4">Generate script WhatsApp yang personal dan high-converting untuk outreach ke prospect.</p>
          <form id="scriptForm" class="space-y-3">
            <div>
              <label class="text-xs text-gray-400 mb-1 block">Nama Bisnis Target</label>
              <input type="text" id="scriptBizName" placeholder="e.g. Barbershop Pak Budi" class="w-full px-3 py-2 rounded-lg text-sm">
            </div>
            <div>
              <label class="text-xs text-gray-400 mb-1 block">Kategori Bisnis</label>
              <select id="scriptCategory" class="w-full px-3 py-2 rounded-lg text-sm">
                <option value="Restoran/Cafe">Restoran / Cafe</option>
                <option value="Barbershop/Salon">Barbershop / Salon</option>
                <option value="Klinik Kecantikan">Klinik Kecantikan</option>
                <option value="Bengkel/Otomotif">Bengkel / Otomotif</option>
                <option value="Toko Retail">Toko Retail</option>
                <option value="Properti/Agen">Properti / Agen</option>
                <option value="Lainnya">Lainnya</option>
              </select>
            </div>
            <div>
              <label class="text-xs text-gray-400 mb-1 block">Jasa yang Ditawarkan</label>
              <select id="scriptService" class="w-full px-3 py-2 rounded-lg text-sm">
                <option value="Landing Page (Rp 250K)">Landing Page (Rp 250K)</option>
                <option value="Website Bisnis 5 Halaman (Rp 750K)">Website Bisnis 5 Halaman (Rp 750K)</option>
                <option value="WhatsApp Auto-Reply Bot (Rp 400K)">WA Auto-Reply Bot (Rp 400K)</option>
                <option value="Google Maps Optimization (Rp 150K)">Google Maps Optimization (Rp 150K)</option>
                <option value="AI Content Calendar 1 Bulan (Rp 300K)">AI Content Calendar (Rp 300K)</option>
                <option value="E-Catalog WhatsApp (Rp 200K)">E-Catalog WA (Rp 200K)</option>
                <option value="Full Package Digital Presence (Rp 1.5M)">Full Package Digital (Rp 1.5M)</option>
              </select>
            </div>
            <div>
              <label class="text-xs text-gray-400 mb-1 block">Tone</label>
              <select id="scriptTone" class="w-full px-3 py-2 rounded-lg text-sm">
                <option value="Professional & Friendly">Professional & Friendly</option>
                <option value="Casual & Santai">Casual & Santai</option>
                <option value="Urgent & Persuasive">Urgent & Persuasive</option>
                <option value="Humble & Helpful">Humble & Helpful</option>
              </select>
            </div>
            <button type="submit" class="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-2">
              <i class="fas fa-magic"></i> GENERATE SCRIPTS
            </button>
          </form>
        </div>
        <div id="scriptResults" class="glass-card rounded-xl p-5 min-h-[400px]">
          <h3 class="text-sm font-bold text-gold mb-4"><i class="fas fa-scroll mr-2"></i>Generated Scripts</h3>
          <div id="scriptResultContent" class="flex items-center justify-center h-80">
            <div class="text-center text-gray-600">
              <i class="fas fa-wand-magic-sparkles text-4xl mb-3"></i>
              <p class="text-sm">Isi form dan generate untuk mendapatkan 3 versi script WhatsApp.</p>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ===== SERVICE ARSENAL TAB ===== -->
    <div id="tab-arsenal" class="tab-content hidden slide-in">
      <h3 class="text-sm font-bold text-gold mb-4"><i class="fas fa-box-open mr-2"></i>Service Arsenal - Jasa yang Bisa Kamu Tawarkan</h3>
      <p class="text-xs text-gray-500 mb-6">Daftar jasa dengan harga & estimasi waktu kerja. Klik untuk copy template penawaran ke clipboard.</p>
      <div class="grid md:grid-cols-3 gap-4">
        ${getServiceCards()}
      </div>
      
      <!-- Pricing Guide -->
      <div class="mt-8 glass-card rounded-xl p-5 border-gold/20">
        <h3 class="text-sm font-bold text-gold mb-3"><i class="fas fa-calculator mr-2"></i>Revenue Calculator</h3>
        <p class="text-xs text-gray-500 mb-4">Hitung berapa deal yang dibutuhkan untuk mencapai target $500 USD (Rp 7.8M)</p>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div class="text-center p-3 bg-dark-900/50 rounded-xl">
            <p class="text-xs text-gray-500">Landing Page @Rp250K</p>
            <p class="text-2xl font-black text-white">32</p>
            <p class="text-[10px] text-gray-600">deals needed</p>
          </div>
          <div class="text-center p-3 bg-dark-900/50 rounded-xl">
            <p class="text-xs text-gray-500">Website @Rp750K</p>
            <p class="text-2xl font-black text-white">11</p>
            <p class="text-[10px] text-gray-600">deals needed</p>
          </div>
          <div class="text-center p-3 bg-dark-900/50 rounded-xl">
            <p class="text-xs text-gray-500">Full Package @Rp1.5M</p>
            <p class="text-2xl font-black text-white">6</p>
            <p class="text-[10px] text-gray-600">deals needed</p>
          </div>
          <div class="text-center p-3 bg-dark-900/50 rounded-xl">
            <p class="text-xs text-gray-500">Mixed Avg @Rp500K</p>
            <p class="text-2xl font-black text-amber-400 font-black">16</p>
            <p class="text-[10px] text-gray-600">deals needed</p>
          </div>
        </div>
      </div>
    </div>
  </main>

  <!-- MODAL for Lead Details -->
  <div id="leadModal" class="fixed inset-0 z-50 hidden">
    <div class="modal-overlay absolute inset-0" onclick="closeModal()"></div>
    <div class="relative z-10 max-w-lg mx-auto mt-20 glass rounded-2xl p-6 m-4 border border-gold/20">
      <div class="flex justify-between items-center mb-4">
        <h3 class="text-sm font-bold text-gold"><i class="fas fa-user-tie mr-2"></i>Lead Details</h3>
        <button onclick="closeModal()" class="text-gray-500 hover:text-white"><i class="fas fa-times"></i></button>
      </div>
      <div id="modalContent"></div>
    </div>
  </div>

  <!-- TOAST -->
  <div id="toast" class="fixed bottom-4 right-4 z-50 hidden">
    <div class="glass rounded-xl px-4 py-3 border-gold/30 flex items-center gap-2">
      <i class="fas fa-check-circle text-green-400"></i>
      <span id="toastMsg" class="text-sm"></span>
    </div>
  </div>

  <script>
  // ============================================================
  // STATE
  // ============================================================
  let allLeads = [];
  let currentStats = {};

  // ============================================================
  // TAB SWITCHING
  // ============================================================
  function switchTab(tab) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
    document.querySelectorAll('.tab-btn').forEach(el => { el.classList.remove('active'); el.classList.add('text-gray-400'); });
    const tabEl = document.getElementById('tab-' + tab);
    if (tabEl) { tabEl.classList.remove('hidden'); tabEl.classList.add('slide-in'); }
    const btns = document.querySelectorAll('.tab-btn');
    btns.forEach(b => { if (b.textContent.toLowerCase().includes(tab === 'dashboard' ? 'dashboard' : tab === 'scanner' ? 'scanner' : tab === 'pipeline' ? 'pipeline' : tab === 'scripts' ? 'scripts' : 'arsenal')) { b.classList.add('active'); b.classList.remove('text-gray-400'); }});
    event?.target?.closest('.tab-btn')?.classList.add('active');
    event?.target?.closest('.tab-btn')?.classList.remove('text-gray-400');
  }

  // ============================================================
  // SCANNER
  // ============================================================
  document.getElementById('scannerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Analyzing...';
    btn.disabled = true;

    const data = {
      businessName: document.getElementById('bizName').value,
      category: document.getElementById('bizCategory').value,
      rating: parseFloat(document.getElementById('bizRating').value) || 4.0,
      totalReviews: parseInt(document.getElementById('bizReviews').value) || 0,
      hasWebsite: document.getElementById('bizHasWeb').checked,
      websiteUrl: document.getElementById('bizWebUrl').value,
      address: document.getElementById('bizAddress').value,
      phone: document.getElementById('bizPhone').value
    };

    try {
      const resp = await fetch('/api/ai/analyze-business', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      const result = await resp.json();
      if (result.success && result.analysis) {
        renderAnalysis(result.analysis, data);
      } else {
        document.getElementById('scanResultContent').innerHTML = '<div class="text-red-400 text-sm p-4"><i class="fas fa-exclamation-triangle mr-2"></i>' + (result.error || 'Analysis failed') + '</div>';
      }
    } catch (err) {
      document.getElementById('scanResultContent').innerHTML = '<div class="text-red-400 text-sm p-4"><i class="fas fa-exclamation-triangle mr-2"></i>Error: ' + err.message + '</div>';
    }

    btn.innerHTML = '<i class="fas fa-crosshairs"></i> SCAN & ANALYZE';
    btn.disabled = false;
  });

  function renderAnalysis(a, bizData) {
    const scoreColor = a.score >= 70 ? 'text-green-400' : a.score >= 40 ? 'text-amber-400' : 'text-red-400';
    const verdictClass = a.verdict === 'HOT_LEAD' ? 'hot' : a.verdict === 'WARM_LEAD' ? 'warm' : 'cold';
    
    document.getElementById('scanResultContent').innerHTML = \`
      <div class="space-y-4">
        <!-- Score & Verdict -->
        <div class="flex items-center gap-4 p-4 bg-dark-900/50 rounded-xl">
          <div class="text-center">
            <p class="text-4xl font-black \${scoreColor}">\${a.score || '??'}</p>
            <p class="text-[10px] text-gray-500">SCORE</p>
          </div>
          <div class="flex-1">
            <span class="status-badge \${verdictClass}">\${a.verdict || 'UNKNOWN'}</span>
            <p class="text-xs text-gray-400 mt-2">\${a.suggestedService || ''}</p>
            <p class="text-xs text-gold font-semibold">\${a.suggestedPrice || ''}</p>
          </div>
          <button onclick="saveAsLead()" class="bg-gold/20 hover:bg-gold/30 border border-gold/30 text-gold px-4 py-2 rounded-lg text-xs font-bold transition-all">
            <i class="fas fa-plus mr-1"></i> Save Lead
          </button>
        </div>

        <!-- Pain Points -->
        \${a.painPoints ? \`<div class="p-3 bg-red-900/10 rounded-xl border border-red-900/20">
          <p class="text-xs font-bold text-red-400 mb-2"><i class="fas fa-heart-broken mr-1"></i> Pain Points</p>
          <ul class="space-y-1">\${a.painPoints.map(p => '<li class="text-xs text-gray-300 flex gap-2"><i class="fas fa-angle-right text-red-500 mt-0.5"></i>' + p + '</li>').join('')}</ul>
        </div>\` : ''}

        <!-- Opportunities -->
        \${a.opportunities ? \`<div class="p-3 bg-green-900/10 rounded-xl border border-green-900/20">
          <p class="text-xs font-bold text-green-400 mb-2"><i class="fas fa-lightbulb mr-1"></i> Opportunities</p>
          <ul class="space-y-1">\${a.opportunities.map(o => '<li class="text-xs text-gray-300 flex gap-2"><i class="fas fa-check text-green-500 mt-0.5"></i>' + o + '</li>').join('')}</ul>
        </div>\` : ''}

        <!-- WhatsApp Script -->
        \${a.whatsappScript ? \`<div class="p-3 bg-emerald-900/10 rounded-xl border border-emerald-900/20">
          <div class="flex justify-between items-center mb-2">
            <p class="text-xs font-bold text-emerald-400"><i class="fab fa-whatsapp mr-1"></i> WhatsApp Script</p>
            <button onclick="copyText(this.parentElement.nextElementSibling.textContent)" class="text-[10px] bg-emerald-800/30 hover:bg-emerald-800/50 px-2 py-1 rounded text-emerald-300 transition-all"><i class="fas fa-copy mr-1"></i>Copy</button>
          </div>
          <p class="text-xs text-gray-300 whitespace-pre-wrap leading-relaxed">\${a.whatsappScript}</p>
        </div>\` : ''}

        <!-- Closing Tips -->
        \${a.closingTips ? \`<div class="p-3 bg-amber-900/10 rounded-xl border border-amber-900/20">
          <p class="text-xs font-bold text-amber-400 mb-1"><i class="fas fa-trophy mr-1"></i> Closing Tips</p>
          <p class="text-xs text-gray-300">\${a.closingTips}</p>
        </div>\` : ''}

        <!-- Urgency Angle -->
        \${a.urgencyAngle ? \`<div class="p-3 bg-purple-900/10 rounded-xl border border-purple-900/20">
          <p class="text-xs font-bold text-purple-400 mb-1"><i class="fas fa-clock mr-1"></i> Urgency Angle</p>
          <p class="text-xs text-gray-300">\${a.urgencyAngle}</p>
        </div>\` : ''}
      </div>
    \`;

    // Store current analysis for saving
    window._currentAnalysis = a;
    window._currentBizData = bizData;
  }

  async function saveAsLead() {
    const a = window._currentAnalysis;
    const b = window._currentBizData;
    if (!a || !b) return;

    const lead = {
      business_name: b.businessName,
      category: b.category,
      rating: b.rating,
      total_reviews: b.totalReviews,
      has_website: b.hasWebsite,
      website_url: b.websiteUrl,
      address: b.address,
      phone: b.phone,
      score: a.score || 0,
      verdict: a.verdict || 'UNKNOWN',
      suggested_service: a.suggestedService || '',
      suggested_price: a.suggestedPrice || '',
      whatsapp_script: a.whatsappScript || '',
      status: 'new',
      deal_value: 0,
      notes: JSON.stringify({ painPoints: a.painPoints, opportunities: a.opportunities, closingTips: a.closingTips })
    };

    try {
      const resp = await fetch('/api/leads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(lead) });
      const result = await resp.json();
      if (result.success) {
        showToast('Lead saved to pipeline!');
        refreshLeads();
        loadStats();
      } else {
        // Fallback: save locally
        allLeads.push({ id: Date.now(), ...lead, created_at: new Date().toISOString() });
        localStorage.setItem('huntingLeads', JSON.stringify(allLeads));
        showToast('Lead saved locally!');
        renderPipeline();
        updateDashboard();
      }
    } catch {
      allLeads.push({ id: Date.now(), ...lead, created_at: new Date().toISOString() });
      localStorage.setItem('huntingLeads', JSON.stringify(allLeads));
      showToast('Lead saved locally!');
      renderPipeline();
      updateDashboard();
    }
  }

  // ============================================================
  // SCRIPTS GENERATOR
  // ============================================================
  document.getElementById('scriptForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Generating...';
    btn.disabled = true;

    try {
      const resp = await fetch('/api/ai/generate-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: document.getElementById('scriptBizName').value,
          category: document.getElementById('scriptCategory').value,
          service: document.getElementById('scriptService').value,
          tone: document.getElementById('scriptTone').value
        })
      });
      const result = await resp.json();
      if (result.success && result.scripts) {
        renderScripts(result.scripts);
      }
    } catch (err) {
      document.getElementById('scriptResultContent').innerHTML = '<div class="text-red-400 p-4 text-sm">Error: ' + err.message + '</div>';
    }

    btn.innerHTML = '<i class="fas fa-magic"></i> GENERATE SCRIPTS';
    btn.disabled = false;
  });

  function renderScripts(s) {
    const scriptTypes = [
      { key: 'coldIntro', label: 'Cold Intro', icon: 'fa-paper-plane', color: 'blue' },
      { key: 'followUp', label: 'Follow Up', icon: 'fa-redo', color: 'amber' },
      { key: 'closingPush', label: 'Closing Push', icon: 'fa-handshake', color: 'green' }
    ];
    
    let html = '<div class="space-y-4">';
    scriptTypes.forEach(t => {
      if (s[t.key]) {
        html += \`
          <div class="p-3 bg-\${t.color}-900/10 rounded-xl border border-\${t.color}-900/20">
            <div class="flex justify-between items-center mb-2">
              <p class="text-xs font-bold text-\${t.color}-400"><i class="fas \${t.icon} mr-1"></i> \${t.label}</p>
              <button onclick="copyText(this.closest('.rounded-xl').querySelector('.script-text').textContent)" class="text-[10px] bg-\${t.color}-800/30 hover:bg-\${t.color}-800/50 px-2 py-1 rounded text-\${t.color}-300 transition-all"><i class="fas fa-copy mr-1"></i>Copy</button>
            </div>
            <p class="text-xs text-gray-300 whitespace-pre-wrap leading-relaxed script-text">\${s[t.key]}</p>
          </div>
        \`;
      }
    });
    if (s.tips) {
      html += \`<div class="p-3 bg-purple-900/10 rounded-xl border border-purple-900/20">
        <p class="text-xs font-bold text-purple-400 mb-1"><i class="fas fa-lightbulb mr-1"></i> Tips</p>
        <p class="text-xs text-gray-300">\${s.tips}</p>
      </div>\`;
    }
    html += '</div>';
    document.getElementById('scriptResultContent').innerHTML = html;
  }

  // ============================================================
  // PIPELINE CRM
  // ============================================================
  async function refreshLeads() {
    try {
      const resp = await fetch('/api/leads');
      const result = await resp.json();
      if (result.success && Array.isArray(result.data)) {
        allLeads = result.data;
      } else {
        allLeads = JSON.parse(localStorage.getItem('huntingLeads') || '[]');
      }
    } catch {
      allLeads = JSON.parse(localStorage.getItem('huntingLeads') || '[]');
    }
    renderPipeline();
    updateDashboard();
  }

  function renderPipeline() {
    const statuses = {
      new: { el: 'pipeNew', count: 'countNew' },
      contacted: { el: 'pipeContacted', count: 'countContacted' },
      follow_up: { el: 'pipeFollowUp', count: 'countFollowUp' },
      closed: { el: 'pipeClosed', count: 'countClosed' }
    };

    Object.values(statuses).forEach(s => { document.getElementById(s.el).innerHTML = ''; });

    const grouped = { new: [], contacted: [], follow_up: [], closed: [] };
    allLeads.forEach(lead => {
      const s = lead.status || 'new';
      if (grouped[s]) grouped[s].push(lead);
      else grouped.new.push(lead);
    });

    Object.entries(grouped).forEach(([status, leads]) => {
      const container = document.getElementById(statuses[status].el);
      document.getElementById(statuses[status].count).textContent = leads.length;

      leads.forEach(lead => {
        const verdictClass = lead.verdict === 'HOT_LEAD' ? 'hot' : lead.verdict === 'WARM_LEAD' ? 'warm' : 'cold';
        const card = document.createElement('div');
        card.className = 'bg-dark-900/50 rounded-lg p-3 border border-gray-800/50 hover:border-gold/20 cursor-pointer transition-all';
        card.onclick = () => showLeadModal(lead);
        card.innerHTML = \`
          <div class="flex items-center justify-between mb-1">
            <p class="text-xs font-bold text-white truncate flex-1">\${lead.business_name || 'Unknown'}</p>
            <span class="status-badge \${verdictClass} ml-2">\${(lead.verdict || '').replace('_LEAD','')}</span>
          </div>
          <p class="text-[10px] text-gray-500">\${lead.category || ''}</p>
          <div class="flex items-center justify-between mt-2">
            <span class="text-[10px] text-gray-600">\${lead.suggested_service || ''}</span>
            <span class="text-[10px] font-bold text-gold">\${lead.score || 0}/100</span>
          </div>
        \`;
        container.appendChild(card);
      });
    });
  }

  function showLeadModal(lead) {
    const notes = lead.notes ? (typeof lead.notes === 'string' ? JSON.parse(lead.notes) : lead.notes) : {};
    document.getElementById('modalContent').innerHTML = \`
      <div class="space-y-3">
        <div class="flex items-center gap-3">
          <div class="w-12 h-12 rounded-xl bg-gradient-to-br from-red-600 to-amber-500 flex items-center justify-center">
            <i class="fas fa-store text-white"></i>
          </div>
          <div>
            <p class="font-bold text-white">\${lead.business_name}</p>
            <p class="text-xs text-gray-400">\${lead.category} | Score: \${lead.score}/100</p>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2 text-xs">
          <div class="bg-dark-900/50 p-2 rounded-lg"><span class="text-gray-500">Rating:</span> <span class="text-white">\${lead.rating || '-'}/5</span></div>
          <div class="bg-dark-900/50 p-2 rounded-lg"><span class="text-gray-500">Reviews:</span> <span class="text-white">\${lead.total_reviews || 0}</span></div>
          <div class="bg-dark-900/50 p-2 rounded-lg"><span class="text-gray-500">Phone:</span> <span class="text-white">\${lead.phone || '-'}</span></div>
          <div class="bg-dark-900/50 p-2 rounded-lg"><span class="text-gray-500">Website:</span> <span class="text-white">\${lead.has_website ? 'Yes' : 'No'}</span></div>
        </div>
        \${lead.address ? '<p class="text-xs text-gray-400"><i class="fas fa-map-marker-alt text-red-400 mr-1"></i>' + lead.address + '</p>' : ''}
        \${lead.suggested_service ? '<p class="text-xs"><span class="text-gold font-semibold">Suggested:</span> ' + lead.suggested_service + ' (' + (lead.suggested_price || '') + ')</p>' : ''}
        
        \${lead.whatsapp_script ? \`<div class="bg-emerald-900/10 p-3 rounded-xl border border-emerald-900/20">
          <div class="flex justify-between mb-1">
            <p class="text-xs font-bold text-emerald-400"><i class="fab fa-whatsapp mr-1"></i> WA Script</p>
            <button onclick="copyText(document.getElementById('modalScript').textContent)" class="text-[10px] bg-emerald-800/30 px-2 py-1 rounded text-emerald-300"><i class="fas fa-copy mr-1"></i>Copy</button>
          </div>
          <p id="modalScript" class="text-xs text-gray-300 whitespace-pre-wrap">\${lead.whatsapp_script}</p>
        </div>\` : ''}

        <div class="flex gap-2">
          <select id="modalStatus" class="flex-1 px-3 py-2 rounded-lg text-xs">
            <option value="new" \${lead.status==='new'?'selected':''}>New</option>
            <option value="contacted" \${lead.status==='contacted'?'selected':''}>Contacted</option>
            <option value="follow_up" \${lead.status==='follow_up'?'selected':''}>Follow Up</option>
            <option value="closed" \${lead.status==='closed'?'selected':''}>Closed/Won</option>
          </select>
          <input type="number" id="modalDealValue" placeholder="Deal Value (Rp)" value="\${lead.deal_value || ''}" class="flex-1 px-3 py-2 rounded-lg text-xs">
        </div>
        <div class="flex gap-2">
          <button onclick="updateLead('\${lead.id}')" class="flex-1 bg-gold/20 hover:bg-gold/30 border border-gold/30 text-gold py-2 rounded-lg text-xs font-bold transition-all">
            <i class="fas fa-save mr-1"></i> Update
          </button>
          <button onclick="deleteLead('\${lead.id}')" class="bg-red-600/20 hover:bg-red-600/30 border border-red-500/30 text-red-400 py-2 px-4 rounded-lg text-xs font-bold transition-all">
            <i class="fas fa-trash mr-1"></i>
          </button>
          \${lead.phone ? \`<a href="https://wa.me/\${lead.phone.replace(/[^0-9]/g,'').replace(/^0/,'62')}" target="_blank" class="bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-400 py-2 px-4 rounded-lg text-xs font-bold transition-all">
            <i class="fab fa-whatsapp mr-1"></i> WA
          </a>\` : ''}
        </div>
      </div>
    \`;
    document.getElementById('leadModal').classList.remove('hidden');
  }

  async function updateLead(id) {
    const updates = {
      status: document.getElementById('modalStatus').value,
      deal_value: parseInt(document.getElementById('modalDealValue').value) || 0
    };

    try {
      await fetch('/api/leads/' + id, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(updates) });
    } catch {
      // Local fallback
      const idx = allLeads.findIndex(l => l.id == id);
      if (idx !== -1) { Object.assign(allLeads[idx], updates); localStorage.setItem('huntingLeads', JSON.stringify(allLeads)); }
    }
    closeModal();
    showToast('Lead updated!');
    refreshLeads();
    loadStats();
  }

  async function deleteLead(id) {
    if (!confirm('Delete this lead?')) return;
    try {
      await fetch('/api/leads/' + id, { method: 'DELETE' });
    } catch {
      allLeads = allLeads.filter(l => l.id != id);
      localStorage.setItem('huntingLeads', JSON.stringify(allLeads));
    }
    closeModal();
    showToast('Lead deleted');
    refreshLeads();
    loadStats();
  }

  function closeModal() { document.getElementById('leadModal').classList.add('hidden'); }

  // ============================================================
  // DASHBOARD
  // ============================================================
  async function loadStats() {
    try {
      const resp = await fetch('/api/stats');
      const result = await resp.json();
      if (result.success) currentStats = result.stats;
    } catch {
      // Calculate from local
      currentStats = {
        totalLeads: allLeads.length,
        hotLeads: allLeads.filter(l => l.verdict === 'HOT_LEAD').length,
        warmLeads: allLeads.filter(l => l.verdict === 'WARM_LEAD').length,
        coldLeads: allLeads.filter(l => l.verdict === 'COLD_LEAD').length,
        contacted: allLeads.filter(l => ['contacted','follow_up','closed'].includes(l.status)).length,
        closed: allLeads.filter(l => l.status === 'closed').length,
        totalRevenue: allLeads.filter(l => l.status === 'closed').reduce((s, l) => s + (l.deal_value || 0), 0)
      };
    }
    updateDashboard();
  }

  function updateDashboard() {
    const s = currentStats;
    if (!s.totalLeads && s.totalLeads !== 0) return;

    // KPIs
    document.getElementById('kpiLeads').textContent = s.totalLeads || 0;
    document.getElementById('kpiHot').textContent = s.hotLeads || 0;
    document.getElementById('kpiContacted').textContent = s.contacted || 0;
    document.getElementById('kpiClosed').textContent = s.closed || 0;

    // Header stats
    document.getElementById('statLeads').textContent = s.totalLeads || 0;
    document.getElementById('statHot').textContent = s.hotLeads || 0;
    document.getElementById('statClosed').textContent = s.closed || 0;
    document.getElementById('statRevenue').textContent = (s.totalRevenue || 0).toLocaleString('id-ID');

    // Revenue
    const rev = s.totalRevenue || 0;
    const target = 7800000;
    const pct = Math.min((rev / target) * 100, 100);
    document.getElementById('totalRevDisplay').textContent = 'Rp ' + rev.toLocaleString('id-ID');
    document.getElementById('revenueBar').style.width = pct + '%';
    document.getElementById('progressPct').textContent = Math.round(pct) + '%';
    
    // Progress ring
    const ring = document.getElementById('progressRing');
    const offset = 220 - (220 * pct / 100);
    ring.style.strokeDashoffset = offset;

    // Recent activity
    if (allLeads.length > 0) {
      const recent = allLeads.slice(0, 5);
      document.getElementById('recentActivity').innerHTML = recent.map(l => \`
        <div class="flex items-center gap-3 p-2 rounded-lg bg-dark-900/30 hover:bg-dark-900/50 transition-all cursor-pointer" onclick="switchTab('pipeline')">
          <div class="w-8 h-8 rounded-lg bg-\${l.verdict==='HOT_LEAD'?'red':l.verdict==='WARM_LEAD'?'amber':'blue'}-500/20 flex items-center justify-center flex-shrink-0">
            <i class="fas fa-store text-\${l.verdict==='HOT_LEAD'?'red':l.verdict==='WARM_LEAD'?'amber':'blue'}-400 text-xs"></i>
          </div>
          <div class="flex-1 min-w-0">
            <p class="text-xs font-semibold text-white truncate">\${l.business_name}</p>
            <p class="text-[10px] text-gray-500">\${l.category} | \${l.status}</p>
          </div>
          <span class="text-xs font-bold text-gold">\${l.score}/100</span>
        </div>
      \`).join('');
    }
  }

  // ============================================================
  // UTILITIES
  // ============================================================
  function copyText(text) {
    navigator.clipboard.writeText(text).then(() => showToast('Copied to clipboard!'));
  }

  function showToast(msg) {
    document.getElementById('toastMsg').textContent = msg;
    const toast = document.getElementById('toast');
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 3000);
  }

  // ============================================================
  // INIT
  // ============================================================
  refreshLeads();
  loadStats();
  </script>
</body>
</html>`;
}

function getServiceCards(): string {
  const services = [
    { name: 'Instant Landing Page', price: 'Rp 250.000', time: '1 Jam', icon: 'fa-globe', color: 'blue', desc: 'Landing page mobile-friendly dengan CTA WhatsApp. Perfect untuk UMKM yang butuh "Kartu Nama Digital".', template: 'Halo Kak [Nama]! Saya lihat bisnis Kakak bagus banget ratingnya di Maps. Sayang belum ada landing page yang keren. Saya bisa buatkan dalam 1 jam, cuma Rp 250rb. Mau saya kasih preview dulu?' },
    { name: 'Website Bisnis 5 Page', price: 'Rp 750.000', time: '1-2 Hari', icon: 'fa-laptop-code', color: 'purple', desc: 'Website profesional 5 halaman: Home, About, Services, Gallery, Contact. SEO-friendly & mobile-responsive.', template: 'Halo Kak [Nama]! Website bisnis profesional itu penting banget di era digital. Saya bisa buatkan website lengkap 5 halaman dengan harga terjangkau Rp 750rb. Sudah include SEO dasar & mobile-friendly. Mau lihat contohnya?' },
    { name: 'WA Auto-Reply Bot', price: 'Rp 400.000', time: '2 Jam', icon: 'fa-robot', color: 'emerald', desc: 'Bot WhatsApp yang auto-reply FAQ, info produk, harga, dan jam buka. Hemat waktu CS sampai 80%.', template: 'Halo Kak [Nama]! Capek jawab pertanyaan yang sama terus di WA? Saya bisa setting bot auto-reply yang jawab FAQ, info harga, jam buka, dll. Cuma Rp 400rb setup sekali. Mau saya demo?' },
    { name: 'Google Maps Optimize', price: 'Rp 150.000', time: '30 Menit', icon: 'fa-map-marker-alt', color: 'red', desc: 'Optimasi profil Google Maps agar muncul di pencarian lokal. Include foto, deskripsi, keyword, dan review strategy.', template: 'Halo Kak [Nama]! Saya cek di Google Maps, profil bisnis Kakak belum optimal. Dengan optimasi yang tepat, bisnis Kakak bisa muncul di urutan atas pencarian lokal. Cuma Rp 150rb. Mau saya bantu?' },
    { name: 'AI Content Calendar', price: 'Rp 300.000', time: '1 Jam', icon: 'fa-calendar-alt', color: 'pink', desc: 'Konten plan Instagram/TikTok 30 hari: caption, hashtag, ide foto/video, jadwal posting. All AI-generated.', template: 'Halo Kak [Nama]! Feed IG bisnis Kakak bisa lebih rame lagi. Saya bisa buatkan content calendar 30 hari lengkap: caption, hashtag, ide foto, jadwal posting. AI-powered, cuma Rp 300rb/bulan. Mau sample?' },
    { name: 'E-Catalog WhatsApp', price: 'Rp 200.000', time: '1-2 Jam', icon: 'fa-shopping-bag', color: 'amber', desc: 'Katalog digital produk yang bisa di-share via WhatsApp. Include foto, harga, deskripsi, dan tombol order.', template: 'Halo Kak [Nama]! Daripada kirim foto produk satu-satu, mending punya katalog digital yang rapi. Customer tinggal klik link, lihat semua produk, langsung order. Cuma Rp 200rb. Mau lihat contoh?' },
    { name: 'Full Digital Package', price: 'Rp 1.500.000', time: '3-5 Hari', icon: 'fa-crown', color: 'gold', desc: 'BUNDLE: Landing Page + WA Bot + Google Maps + Content Calendar + E-Catalog. Hemat Rp 800K!', template: 'Halo Kak [Nama]! Saya punya paket lengkap untuk digitalisasi bisnis: Website + WA Bot + Google Maps + Content Calendar + E-Catalog. Normalnya Rp 2.3M, sekarang promo Rp 1.5M aja. Mau saya jelaskan detailnya?' },
    { name: 'Digital Invitation', price: 'Rp 50-200K', time: '1-2 Jam', icon: 'fa-envelope-open-text', color: 'rose', desc: 'Undangan digital untuk pernikahan, aqiqah, syukuran, dll. Interaktif, bisa RSVP, maps, dan galeri foto.', template: 'Halo Kak [Nama]! Mau bikin undangan digital yang keren untuk acara? Interaktif, ada RSVP, maps lokasi, galeri foto, music. Mulai dari Rp 50rb aja. Mau lihat template?' },
    { name: 'QRIS & Bio Link Setup', price: 'Rp 150.000', time: '30 Menit', icon: 'fa-qrcode', color: 'cyan', desc: 'Setup QRIS pembayaran + halaman bio link profesional (seperti Linktree tapi custom). Terima pembayaran lebih mudah.', template: 'Halo Kak [Nama]! Supaya customer bayar lebih gampang, saya bisa setup QRIS + bio link profesional. Semua link bisnis (WA, Maps, IG, Katalog) dalam 1 halaman. Cuma Rp 150rb. Mau?' }
  ];

  return services.map(s => `
    <div class="glass-card rounded-xl p-4 hover:border-${s.color}-500/30 group cursor-pointer" onclick="copyText(\`${s.template.replace(/`/g, '\\`')}\`)">
      <div class="flex items-start gap-3 mb-3">
        <div class="w-10 h-10 rounded-lg bg-${s.color}-500/20 flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
          <i class="fas ${s.icon} text-${s.color}-400"></i>
        </div>
        <div>
          <p class="text-sm font-bold text-white">${s.name}</p>
          <div class="flex items-center gap-2 mt-0.5">
            <span class="text-xs font-bold text-gold">${s.price}</span>
            <span class="text-[10px] text-gray-500">| ${s.time}</span>
          </div>
        </div>
      </div>
      <p class="text-xs text-gray-400 leading-relaxed">${s.desc}</p>
      <div class="mt-3 flex items-center gap-1 text-[10px] text-gray-600 group-hover:text-gold transition-colors">
        <i class="fas fa-copy"></i> Klik untuk copy template WA
      </div>
    </div>
  `).join('');
}

export default app
