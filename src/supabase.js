
import { createClient } from '@supabase/supabase-js'
import { criarControloRecuperacao } from './controloRecuperacao'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const supabase = createClient(supabaseUrl, supabaseKey)
export const controloRecuperacao = criarControloRecuperacao(supabase.auth)
