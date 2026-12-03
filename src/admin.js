import './style.css'
import { getTeamProfiles } from './team-content.js'
import { supabase, supabaseConfigError } from './supabase-client.js'
import { WORKS } from './work-data.js'

const $ = (id) => document.getElementById(id)
const status = $('admin-status')
const loginForm = $('login-form')
const otpPanel = $('otp-panel')
const otpForm = $('otp-form')
const editor = $('profile-editor')
const profileForm = $('profile-form')
const profileSelect = $('profile-select')
const photoPreview = $('photo-preview')
const submitButtons = [...document.querySelectorAll('#admin-app button[type="submit"]')]
const otpCooldownMs = 60 * 1000
const photoExtensions = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}
class InputValidationError extends Error {}

let profiles = {}
let activeUserId = ''
let handlingSession = false
let pendingEmail = ''
let currentProfileSlug = ''
let hasUnsavedChanges = false
let isCreatingProfile = false
let manuallyEditedSlug = false
let otpCooldownUntil = 0
let otpCooldownInterval = null

function setStatus(message) {
  status.textContent = message
}

function setBusy(busy) {
  submitButtons.forEach((button) => { button.disabled = busy })
  if (!busy) updateOtpCooldown()
}

function updateOtpCooldown() {
  const secondsLeft = Math.max(0, Math.ceil((otpCooldownUntil - Date.now()) / 1000))
  const sendButton = $('send-code-button')
  const resendButton = $('resend-code')

  sendButton.disabled = secondsLeft > 0
  sendButton.textContent = secondsLeft > 0 ? `Send code in ${secondsLeft}s` : 'Send email code'
  resendButton.disabled = !pendingEmail || secondsLeft > 0
  resendButton.textContent = secondsLeft > 0 ? `Resend code in ${secondsLeft}s` : 'Resend code'

  if (secondsLeft === 0 && otpCooldownInterval) {
    clearInterval(otpCooldownInterval)
    otpCooldownInterval = null
  }
}

function startOtpCooldown() {
  otpCooldownUntil = Date.now() + otpCooldownMs
  updateOtpCooldown()
  if (!otpCooldownInterval) otpCooldownInterval = setInterval(updateOtpCooldown, 1000)
}

function setProfile(profile) {
  if (!profile) return
  hasUnsavedChanges = false
  $('profile-photo').value = ''
  $('profile-name').value = profile.name || ''
  $('profile-role').value = profile.role || ''
  $('profile-bio').value = profile.bio || ''
  $('profile-quote').value = profile.quote || ''
  $('profile-skills').value = (profile.skills || []).join('\n')
  $('profile-learned').value = (profile.learned || []).join('\n')
  $('profile-stats').value = (profile.stats || [])
    .map(({ n, s = '', l = '' }) => `${n} | ${s} | ${l}`)
    .join('\n')
  $('profile-projects').value = (profile.projects || []).join('\n')
  $('profile-project-links').value = (profile.projectLinks || [])
    .map(({ title, url }) => `${title} | ${url}`)
    .join('\n')
  $('profile-instagram').value = profile.social?.instagram || ''
  $('profile-github').value = profile.social?.github || ''
  $('profile-x').value = profile.social?.x || ''
  if (profile.photo) {
    photoPreview.src = profile.photo
    photoPreview.hidden = false
  } else {
    photoPreview.removeAttribute('src')
    photoPreview.hidden = true
  }
}

function setCreateMode(enabled) {
  isCreatingProfile = enabled
  $('profile-picker-field').hidden = enabled
  profileSelect.disabled = enabled
  $('profile-slug-field').hidden = !enabled
  $('profile-slug').disabled = !enabled
  $('profile-slug').required = enabled
  $('save-profile').textContent = enabled ? 'Publish profile' : 'Save changes'
  $('discard-profile').hidden = enabled
  $('add-profile').hidden = enabled
  $('cancel-new-profile').hidden = !enabled
  $('profile-editor').querySelector('.admin-editor-head h2').textContent =
    enabled ? 'Add visionary' : 'Edit profile'
}

function slugifyName(value) {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 63)
    .replace(/-+$/g, '')
}

function readLines(id) {
  return $(id).value.split('\n').map((line) => line.trim()).filter(Boolean)
}

function parseStats() {
  const lines = readLines('profile-stats')
  if (lines.length > 10) throw new InputValidationError('A profile can have at most 10 stats.')

  return lines.map((line) => {
    const parts = line.split('|').map((part) => part.trim())
    const n = Number(parts[0])
    const s = parts[1] || ''
    const l = parts[2] || ''
    if (
      parts.length !== 3 || !/^\d+$/.test(parts[0]) || !Number.isInteger(n) || n < 0 || n > 1000000
      || s.length > 8 || !l || l.length > 80
    ) {
      throw new InputValidationError('Enter each stat as: number | suffix | label.')
    }
    return { n, s, l }
  })
}

function parseProjectLinks() {
  const lines = readLines('profile-project-links')
  if (lines.length > 20) throw new InputValidationError('A profile can have at most 20 external project links.')

  return lines.map((line) => {
    const parts = line.split('|').map((part) => part.trim())
    if (parts.length !== 2 || !parts[0] || parts[0].length > 100 || parts[1].length > 2048) {
      throw new InputValidationError('Enter each external project as: title | https://example.com.')
    }

    let url
    try {
      url = new URL(parts[1])
    } catch {
      throw new InputValidationError('Enter a valid HTTPS URL for each external project.')
    }
    if (url.protocol !== 'https:' || url.username || url.password) {
      throw new InputValidationError('External project links must use HTTPS and cannot include login credentials.')
    }
    return { title: parts[0], url: url.href }
  })
}

function readSocialUrl(id, allowedHosts) {
  const value = $(id).value.trim()
  if (!value) return ''

  let url
  try {
    url = new URL(value)
  } catch {
    throw new InputValidationError('Enter a valid social profile URL.')
  }
  if (url.protocol !== 'https:' || !allowedHosts.includes(url.hostname.toLowerCase())) {
    throw new InputValidationError('Use an HTTPS URL from the matching social platform.')
  }
  return url.href
}

async function hasImageSignature(file) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const startsWith = (signature) => signature.every((byte, index) => bytes[index] === byte)
  if (file.type === 'image/jpeg') return startsWith([0xff, 0xd8, 0xff])
  if (file.type === 'image/png') return startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  return file.type === 'image/webp'
    && startsWith([0x52, 0x49, 0x46, 0x46])
    && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
}

async function loadProfiles() {
  setCreateMode(false)
  $('add-profile').disabled = false
  profiles = await getTeamProfiles({ includeUnpublished: true })
  const slugs = Object.keys(profiles)
  profileSelect.replaceChildren()

  for (const slug of slugs) {
    const option = document.createElement('option')
    option.value = slug
    option.textContent = profiles[slug].name
    profileSelect.append(option)
  }

  if (!slugs.length) {
    editor.hidden = true
    setStatus('No profiles found. Confirm the migration has been applied to a development project.')
    return
  }

  profileSelect.value = slugs[0]
  currentProfileSlug = slugs[0]
  setProfile(profiles[slugs[0]])
  editor.hidden = false
  setStatus('Signed in. Profile edits are ready.')
}

async function authorizeAdmin(session) {
  const { data, error } = await supabase
    .from('visionary_admins')
    .select('user_id')
    .eq('user_id', session.user.id)
    .maybeSingle()

  if (error) {
    await supabase.auth.signOut()
    loginForm.hidden = false
    otpPanel.hidden = true
    editor.hidden = true
    setStatus('Could not verify owner access. Check the migration and project settings.')
    return
  }

  if (!data) {
    await supabase.auth.signOut()
    loginForm.hidden = false
    otpPanel.hidden = true
    editor.hidden = true
    activeUserId = ''
    setStatus('This account is not allowlisted for profile editing.')
    return
  }

  loginForm.hidden = true
  otpPanel.hidden = true
  await loadProfiles()
  activeUserId = session.user.id
}

async function handleSession(session) {
  if (!session) {
    activeUserId = ''
    loginForm.hidden = false
    otpPanel.hidden = true
    editor.hidden = true
    return
  }
  if (activeUserId === session.user.id || handlingSession) return

  handlingSession = true
  try {
    await authorizeAdmin(session)
  } catch {
    console.error('Admin authorization step failed.')
    setStatus('Sign-in could not be completed. Check Auth settings and try again.')
  } finally {
    handlingSession = false
  }
}

async function sendEmailCode(event) {
  event.preventDefault()
  if (Date.now() < otpCooldownUntil) {
    updateOtpCooldown()
    return
  }
  setBusy(true)
  startOtpCooldown()
  try {
    const email = $('admin-email').value.trim()
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false },
    })
    if (error) throw error
    pendingEmail = email
    loginForm.hidden = true
    otpPanel.hidden = false
    updateOtpCooldown()
    $('email-code').focus()
    setStatus('If this email is invited, a verification code has been sent.')
  } catch {
    console.error('Admin email code could not be sent.')
    setStatus('Could not send the code. Check the email and Auth settings.')
  } finally {
    setBusy(false)
  }
}

async function verifyEmailCode(event) {
  event.preventDefault()
  if (!pendingEmail) {
    setStatus('Request a new email code first.')
    return
  }

  setBusy(true)
  try {
    const { data, error } = await supabase.auth.verifyOtp({
      email: pendingEmail,
      token: $('email-code').value.trim(),
      type: 'email',
    })
    if (error) throw error

    $('email-code').value = ''
    await handleSession(data.session)
  } catch {
    console.error('Email code verification failed.')
    setStatus('That code could not be verified. Check it and try again.')
  } finally {
    setBusy(false)
  }
}

async function resendEmailCode() {
  if (!pendingEmail || Date.now() < otpCooldownUntil) {
    updateOtpCooldown()
    return
  }

  setBusy(true)
  startOtpCooldown()
  try {
    const { error } = await supabase.auth.signInWithOtp({
      email: pendingEmail,
      options: { shouldCreateUser: false },
    })
    if (error) throw error
    setStatus('A new verification code has been requested.')
  } catch {
    console.error('Admin email code could not be resent.')
    setStatus('Could not resend the code. Wait for the timer and try again.')
  } finally {
    setBusy(false)
  }
}

function changeEmail() {
  pendingEmail = ''
  $('email-code').value = ''
  otpPanel.hidden = true
  loginForm.hidden = false
  updateOtpCooldown()
  $('admin-email').focus()
}

function startNewProfile() {
  if (hasUnsavedChanges && !window.confirm('Discard unsaved changes and start a new profile?')) return
  profileForm.reset()
  photoPreview.removeAttribute('src')
  photoPreview.hidden = true
  manuallyEditedSlug = false
  hasUnsavedChanges = false
  setCreateMode(true)
  setStatus('Add the profile details, then publish it to the public site.')
  $('profile-name').focus()
}

function cancelNewProfile() {
  if (hasUnsavedChanges && !window.confirm('Discard this new profile?')) return
  $('profile-photo').value = ''
  setCreateMode(false)
  profileSelect.value = currentProfileSlug
  setProfile(profiles[currentProfileSlug])
  setStatus('New profile discarded.')
}

async function saveProfile(event) {
  event.preventDefault()
  const creating = isCreatingProfile
  const slug = creating ? $('profile-slug').value.trim() : profileSelect.value
  const profile = profiles[slug]
  if (!creating && !profile) return

  if (creating && !/^[a-z0-9][a-z0-9-]{0,62}$/.test(slug)) {
    setStatus('Use a profile ID with lowercase letters, numbers, and hyphens.')
    return
  }
  if (creating && Object.hasOwn(profiles, slug)) {
    setStatus('That profile ID is already in use. Choose another.')
    return
  }

  const skills = $('profile-skills').value
    .split('\n')
    .map((skill) => skill.trim())
    .filter(Boolean)
  const learned = readLines('profile-learned')
  const projects = readLines('profile-projects')

  if (skills.length > 20) {
    setStatus('A profile can have at most 20 skills.')
    return
  }
  if (learned.length > 20) {
    setStatus('A profile can have at most 20 learned technologies.')
    return
  }
  if (projects.length > 20) {
    setStatus('A profile can have at most 20 internal projects.')
    return
  }
  if (projects.some((project) => !Object.hasOwn(WORKS, project)) || new Set(projects).size !== projects.length) {
    setStatus('Use each valid project slug once. Valid slugs: roomslider, tvarise, spreeda.')
    return
  }

  const file = $('profile-photo').files[0]
  if (file && (!photoExtensions[file.type] || file.size > 5 * 1024 * 1024 || file.size === 0)) {
    setStatus('Choose a non-empty JPEG, PNG, or WebP image up to 5 MB.')
    return
  }

  setBusy(true)
  let uploadedPath = ''
  let profileSaved = false
  try {
    const stats = parseStats()
    const projectLinks = parseProjectLinks()
    const payload = {
      name: $('profile-name').value.trim(),
      role: $('profile-role').value.trim(),
      bio: $('profile-bio').value.trim(),
      quote: $('profile-quote').value.trim(),
      skills,
      learned,
      stats,
      projects,
      project_links: projectLinks,
      social_links: {
        instagram: readSocialUrl('profile-instagram', ['instagram.com', 'www.instagram.com']),
        github: readSocialUrl('profile-github', ['github.com', 'www.github.com']),
        x: readSocialUrl('profile-x', ['x.com', 'www.x.com', 'twitter.com', 'www.twitter.com']),
      },
      levels: skills.map((_, index) => {
        const level = Number(profile?.levels?.[index] ?? 70)
        return Math.max(0, Math.min(100, Number.isFinite(level) ? level : 70))
      }),
      updated_at: new Date().toISOString(),
    }

    if (!payload.name) {
      setStatus('Name is required.')
      return
    }

    if (creating) {
      payload.sort_order = Math.max(
        0,
        ...Object.values(profiles).map(({ sortOrder }) => Number(sortOrder) || 0),
      ) + 1
    }

    if (file) {
      if (!(await hasImageSignature(file))) {
        setStatus('The selected file does not match its JPEG, PNG, or WebP type.')
        return
      }
      const extension = photoExtensions[file.type]
      uploadedPath = `${slug}/${crypto.randomUUID()}.${extension}`
      const { error: uploadError } = await supabase.storage
        .from('visionary-photos')
        .upload(uploadedPath, file, { contentType: file.type, upsert: false })
      if (uploadError) throw uploadError
      payload.photo_path = uploadedPath
    }

    const { data, error } = creating
      ? await supabase
        .from('visionary_profiles')
        .insert({ ...payload, slug })
        .select('slug')
        .single()
      : await supabase
        .from('visionary_profiles')
        .update(payload)
        .eq('slug', slug)
        .eq('updated_at', profile.updatedAt)
        .select('slug')
        .maybeSingle()
    if (error) throw error
    if (!creating && !data) {
      if (uploadedPath) {
        const { error: cleanupError } = await supabase.storage
          .from('visionary-photos')
          .remove([uploadedPath])
        if (cleanupError) {
          console.error('Unattached profile photo cleanup failed.')
          setStatus('Profile changed elsewhere; the uploaded photo needs cleanup.')
          return
        }
      }
      setStatus('This profile changed in another session. Reload before saving.')
      return
    }
    profileSaved = true

    const oldPhotoPath = profile?.photo_path
    profiles = await getTeamProfiles({ includeUnpublished: true })
    if (creating) {
      const option = document.createElement('option')
      option.value = slug
      option.textContent = profiles[slug]?.name || payload.name
      profileSelect.append(option)
      setCreateMode(false)
    }
    profileSelect.value = slug
    currentProfileSlug = slug
    if (!profiles[slug]) throw new Error('Created profile was not returned after saving.')
    setProfile(profiles[slug])
    $('profile-photo').value = ''

    if (uploadedPath && oldPhotoPath && oldPhotoPath !== uploadedPath) {
      const { error: removeError } = await supabase.storage
        .from('visionary-photos')
        .remove([oldPhotoPath])
      if (removeError) {
        console.error('Previous profile photo cleanup failed.')
        setStatus('Profile saved, but the previous photo could not be removed.')
        return
      }
    }

    setStatus(creating ? 'Profile created and published.' : 'Profile saved.')
  } catch (error) {
    console.error('Profile update failed.')
    if (error instanceof InputValidationError) {
      setStatus(error.message)
      return
    }
    if (profileSaved) {
      if (creating) {
        setCreateMode(false)
        $('add-profile').disabled = true
        setStatus('Profile created and published, but the list could not refresh. Reload before adding another.')
      } else {
        setStatus('Profile saved, but it could not be refreshed. Reload the page to confirm the update.')
      }
      return
    }
    if (uploadedPath && !profileSaved) {
      const { error: cleanupError } = await supabase.storage
        .from('visionary-photos')
        .remove([uploadedPath])
      if (cleanupError) {
        console.error('Unattached profile photo cleanup failed.')
        setStatus('Save failed and the uploaded photo needs cleanup.')
        return
      }
    }
    setStatus(error?.code === '23505'
      ? 'That profile ID is already in use. Choose another.'
      : 'Profile could not be saved. Check access, image limits, and try again.')
  } finally {
    setBusy(false)
  }
}

async function signOut() {
  if (hasUnsavedChanges && !window.confirm('Discard your unsaved profile changes and sign out?')) return

  const { error } = await supabase.auth.signOut()
  if (error) {
    console.error('Admin sign-out failed.')
    setStatus('Sign-out failed. Close this tab and retry.')
    return
  }
  activeUserId = ''
  profiles = {}
  hasUnsavedChanges = false
  currentProfileSlug = ''
  loginForm.hidden = false
  otpPanel.hidden = true
  editor.hidden = true
  setStatus('Signed out.')
}

if (!supabase) {
  loginForm.hidden = true
  setStatus(supabaseConfigError || 'Set the Supabase project URL and publishable key in your local environment.')
} else {
  loginForm.addEventListener('submit', sendEmailCode)
  otpForm.addEventListener('submit', verifyEmailCode)
  $('change-email').addEventListener('click', changeEmail)
  $('resend-code').addEventListener('click', resendEmailCode)
  profileForm.addEventListener('submit', saveProfile)
  profileForm.addEventListener('input', (event) => {
    if (event.target === profileSelect) return
    if (event.target.id === 'profile-slug') manuallyEditedSlug = true
    if (isCreatingProfile && event.target.id === 'profile-name' && !manuallyEditedSlug) {
      $('profile-slug').value = slugifyName(event.target.value)
    }
    hasUnsavedChanges = true
    setStatus('Unsaved changes. Save or discard before leaving this profile.')
  })
  profileSelect.addEventListener('change', () => {
    const nextSlug = profileSelect.value
    if (hasUnsavedChanges && !window.confirm('Discard unsaved changes and switch profile?')) {
      profileSelect.value = currentProfileSlug
      return
    }
    currentProfileSlug = nextSlug
    setProfile(profiles[nextSlug])
    setStatus('Profile loaded.')
  })
  $('discard-profile').addEventListener('click', () => {
    setProfile(profiles[profileSelect.value])
    $('profile-photo').value = ''
    setStatus('Unsaved changes discarded.')
  })
  $('add-profile').addEventListener('click', startNewProfile)
  $('cancel-new-profile').addEventListener('click', cancelNewProfile)
  $('sign-out').addEventListener('click', signOut)
  $('profile-photo').addEventListener('change', () => {
    const file = $('profile-photo').files[0]
    if (!file || !photoExtensions[file.type]) return
    photoPreview.src = URL.createObjectURL(file)
    photoPreview.hidden = false
    hasUnsavedChanges = true
    setStatus('Unsaved changes. Save or discard before leaving this profile.')
  })

  supabase.auth.onAuthStateChange((_event, session) => {
    setTimeout(() => {
      handleSession(session).catch(() => {
        console.error('Admin session could not be checked.')
        setStatus('Session could not be verified. Sign in again.')
      })
    }, 0)
  })

  supabase.auth.getSession().then(({ data, error }) => {
    if (error) {
      setStatus('Could not read the current session. Sign in again.')
      return
    }
    if (data.session) return handleSession(data.session)
    loginForm.hidden = false
  }).catch(() => {
    console.error('Admin session could not be loaded.')
    setStatus('Could not load the current session. Sign in again.')
  })
}
