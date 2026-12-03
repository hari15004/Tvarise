const projectUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || ''
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() || ''

let supabase = null
let supabaseConfigError = ''
let validProjectUrl = ''

if (projectUrl || publishableKey) {
  try {
    const parsedUrl = new URL(projectUrl)
    const isLocal = ['localhost', '127.0.0.1'].includes(parsedUrl.hostname)
    if (
      (!isLocal && parsedUrl.protocol !== 'https:')
      || (isLocal && !['http:', 'https:'].includes(parsedUrl.protocol))
      || parsedUrl.username || parsedUrl.password || parsedUrl.search || parsedUrl.hash
      || !['', '/'].includes(parsedUrl.pathname) || !publishableKey
    ) {
      throw new Error('Invalid Supabase configuration.')
    }
    validProjectUrl = parsedUrl.origin
  } catch {
    supabaseConfigError = 'Supabase URL and publishable key are missing or invalid.'
  }
}

if (validProjectUrl) {
  try {
    const { createClient } = await import('@supabase/supabase-js')
    supabase = createClient(validProjectUrl, publishableKey, {
      auth: { flowType: 'pkce' },
    })
  } catch {
    supabaseConfigError = 'The Supabase client could not be loaded.'
  }
}

export { supabase, supabaseConfigError }
