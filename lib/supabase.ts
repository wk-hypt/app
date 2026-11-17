import AsyncStorage from '@react-native-async-storage/async-storage'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://aojfkhjswmykatddxkcb.supabase.co'
const supabasePublishableKey = 'sb_publishable_sYGProxQoI7JqzdN-LTbIQ_evysCIRC'

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    storage: AsyncStorage as any,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
})