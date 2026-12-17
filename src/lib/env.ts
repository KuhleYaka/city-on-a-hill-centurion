export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? ''
/** With no Supabase project set, the app runs on invented sample data and needs no sign-in. */
export const SAMPLE = !SUPABASE_URL || !SUPABASE_KEY
