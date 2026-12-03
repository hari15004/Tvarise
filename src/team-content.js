import { TEAM } from './team-data.js'
import { supabase, supabaseConfigError } from './supabase-client.js'

const PROFILE_COLUMNS = [
  'slug',
  'name',
  'role',
  'photo_path',
  'bio',
  'quote',
  'skills',
  'levels',
  'learned',
  'stats',
  'projects',
  'project_links',
  'social_links',
  'published',
  'sort_order',
  'updated_at',
].join(',')

function mapProfile(row) {
  const fallback = TEAM[row.slug] || {}
  const photo = row.photo_path
    ? supabase.storage.from('visionary-photos').getPublicUrl(row.photo_path).data.publicUrl
    : fallback.photo || ''

  return {
    ...fallback,
    name: row.name,
    role: row.role,
    photo,
    bio: row.bio,
    quote: row.quote,
    skills: Array.isArray(row.skills) ? row.skills : [],
    levels: Array.isArray(row.levels) ? row.levels : [],
    learned: Array.isArray(row.learned) ? row.learned : [],
    stats: Array.isArray(row.stats) ? row.stats : [],
    projects: Array.isArray(row.projects) ? row.projects : [],
    projectLinks: Array.isArray(row.project_links) ? row.project_links : [],
    social: row.social_links && typeof row.social_links === 'object'
      ? row.social_links
      : {},
    published: row.published,
    sortOrder: row.sort_order,
    updatedAt: row.updated_at,
  }
}

export async function getTeamProfiles({ includeUnpublished = false } = {}) {
  if (!supabase) {
    if (supabaseConfigError) throw new Error(supabaseConfigError)
    return TEAM
  }

  let query = supabase
    .from('visionary_profiles')
    .select(PROFILE_COLUMNS)
    .order('sort_order')
    .limit(50)

  if (!includeUnpublished) query = query.eq('published', true)

  const { data, error } = await query
  if (error) throw new Error('Unable to load visionary profiles.')

  return Object.fromEntries((data || []).map((row) => [row.slug, mapProfile(row)]))
}
