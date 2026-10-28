import AsyncStorage from '@react-native-async-storage/async-storage'
import { createClient } from '@supabase/supabase-js'
import { Platform } from 'react-native'

const supabaseUrl = 'https://trnmtpwrpujdotanvowc.supabase.co'
const supabaseKey = 'sb_publishable_a-cjcP1_T741ECX7lvG73A_6cSjvoEn'

// 针对 Web 端和服务端渲染的存储适配
const getStorage = () => {
  if (Platform.OS === 'web') {
    // 确保在 Web 浏览器环境下才安全使用 localStorage
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    return undefined;
  }
  // 移动端使用 AsyncStorage
  return AsyncStorage;
};

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    storage: getStorage(),
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === 'web', // 只在 Web 端开启 URL 状态检测
  },
})