import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://trnmtpwrpujdotanvowc.supabase.co'
const supabaseKey = 'sb_publishable_a-cjcP1_T741ECX7lvG73A_6cSjvoEn'

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
})
