-- ============================================================
-- Devil Hunter Web v2.0 - Database Schema
-- Run this in Supabase SQL Editor: https://app.supabase.com/project/drhitwkbkdnnepnnqbmo/sql
-- ============================================================

-- Create hunting_leads table
CREATE TABLE IF NOT EXISTS public.hunting_leads (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  business_name text NOT NULL,
  category text,
  rating numeric,
  total_reviews integer DEFAULT 0,
  has_website boolean DEFAULT false,
  website_url text,
  address text,
  phone text,
  score integer DEFAULT 0,
  verdict text,
  suggested_service text,
  suggested_price text,
  whatsapp_script text,
  status text DEFAULT 'new',
  deal_value integer DEFAULT 0,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.hunting_leads ENABLE ROW LEVEL SECURITY;

-- Allow service role full access
DROP POLICY IF EXISTS "service_role_all" ON public.hunting_leads;
CREATE POLICY "service_role_all" ON public.hunting_leads 
  FOR ALL USING (true) WITH CHECK (true);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_hunting_leads_status ON public.hunting_leads(status);
CREATE INDEX IF NOT EXISTS idx_hunting_leads_verdict ON public.hunting_leads(verdict);
CREATE INDEX IF NOT EXISTS idx_hunting_leads_created ON public.hunting_leads(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_hunting_leads_score ON public.hunting_leads(score DESC);

-- Grant permissions  
GRANT ALL ON public.hunting_leads TO authenticated;
GRANT ALL ON public.hunting_leads TO service_role;
GRANT ALL ON public.hunting_leads TO anon;

