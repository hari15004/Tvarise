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
  setSkillLevels(profile.skills || [], profile.levels || [])
  $('profile-learned').value = (profile.learned || []).join('\n')
  $('profile-stats').value = (profile.stats || [])
    .map(({ n, s = '', l = '' }) => `${n} | ${s} | ${l}`)
    .join('\n')
  $('profile-projects').value = (profile.projects || []).join('\n')
  setProjectLinks(profile.projectLinks || [])
  $('profile-instagram').value = profile.social?.instagram || ''
  $('profile-github').value = profile.social?.github || ''
  $('profile-x').value = profile.social?.x || ''
  $('profile-portfolio').value = profile.social?.portfolio || ''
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

function setSkillLevels(skills, levels) {
  const list = $('skills-list')
  list.replaceChildren()
  const entries = Array.isArray(skills) ? skills : []
  if (!entries.length) {
    addSkillRow('', 70)
  } else {
    entries.slice(0, 20).forEach((skill, index) => {
      const savedLevel = Number(levels?.[index])
      addSkillRow(String(skill), Number.isFinite(savedLevel) ? savedLevel : 70)
    })
  }
  updateSkillButtons()
}

function addSkillRow(name = '', level = 70) {
  const list = $('skills-list')
  if (list.children.length >= 20) return

  const row = document.createElement('div')
  row.className = 'skill-row'

  const nameInput = document.createElement('input')
  nameInput.type = 'text'
  nameInput.className = 'skill-name'
  nameInput.maxLength = 80
  nameInput.placeholder = 'Skill name'
  nameInput.value = name
  nameInput.setAttribute('aria-label', 'Skill name')

  const levelInput = document.createElement('input')
  levelInput.type = 'range'
  levelInput.className = 'skill-level'
  levelInput.min = '0'
  levelInput.max = '100'
  levelInput.step = '1'
  levelInput.value = String(Math.max(0, Math.min(100, Number(level) || 0)))
  levelInput.setAttribute('aria-label', `Skill grade for ${name || 'new skill'}`)

  const levelOutput = document.createElement('output')
  levelOutput.className = 'skill-level-output'
  levelOutput.textContent = `${levelInput.value}%`
  levelInput.addEventListener('input', () => {
    levelOutput.textContent = `${levelInput.value}%`
  })

  const removeButton = document.createElement('button')
  removeButton.type = 'button'
  removeButton.className = 'admin-secondary skill-remove'
  removeButton.textContent = 'Remove'

  row.append(nameInput, levelInput, levelOutput, removeButton)
  list.append(row)
  updateSkillButtons()
}

function updateSkillButtons() {
  const list = $('skills-list')
  const rows = [...list.children]
  $('add-skill').disabled = rows.length >= 20
  rows.forEach((row) => {
    const removeButton = row.querySelector('.skill-remove')
    removeButton.disabled = rows.length === 1
  })
}

function parseSkills() {
  const rows = [...$('skills-list').querySelectorAll('.skill-row')]
  const entries = rows.map((row) => ({
    name: row.querySelector('.skill-name').value.trim(),
    level: Math.max(0, Math.min(100, Number(row.querySelector('.skill-level').value))),
  })).filter((entry) => entry.name)

  if (entries.length > 20) throw new InputValidationError('A profile can have at most 20 skills.')
  return {
    skills: entries.map((entry) => entry.name),
    levels: entries.map((entry) => entry.level),
  }
}

function setProjectLinks(entries) {
  const list = $('project-links-list')
  list.replaceChildren()
  const links = Array.isArray(entries) ? entries : []
  for (const entry of links) {
    addProjectLinkRow(entry.title || '', entry.url || '')
  }
  if (!links.length) addProjectLinkRow()
  updateProjectLinkButtons()
}

function addProjectLinkRow(title = '', url = '') {
  const list = $('project-links-list')
  if (list.children.length >= 20) return

  const row = document.createElement('div')
  row.className = 'project-link-row'

  const titleInput = document.createElement('input')
  titleInput.type = 'text'
  titleInput.className = 'project-link-title'
  titleInput.maxLength = 100
  titleInput.placeholder = 'Project name'
  titleInput.value = title
  titleInput.setAttribute('aria-label', 'Project name')

  const urlInput = document.createElement('input')
  urlInput.type = 'url'
  urlInput.className = 'project-link-url'
  urlInput.maxLength = 2048
  urlInput.placeholder = 'https://example.com'
  urlInput.value = url
  urlInput.setAttribute('aria-label', 'Project URL')

  const removeButton = document.createElement('button')
  removeButton.type = 'button'
  removeButton.className = 'admin-secondary project-link-remove'
  removeButton.textContent = 'Remove'

  row.append(titleInput, urlInput, removeButton)
  list.append(row)
  updateProjectLinkButtons()
}

function updateProjectLinkButtons() {
  const list = $('project-links-list')
  const rows = [...list.children]
  $('add-project-link').disabled = rows.length >= 20
  rows.forEach((row) => {
    const removeButton = row.querySelector('.project-link-remove')
    removeButton.disabled = rows.length === 1
  })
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
  const rows = [...$('project-links-list').querySelectorAll('.project-link-row')]
  if (rows.length > 20) throw new InputValidationError('A profile can have at most 20 external project links.')

  return rows.map((row) => {
    const title = row.querySelector('.project-link-title').value.trim()
    const urlValue = row.querySelector('.project-link-url').value.trim()
    if (!title && !urlValue) return null
    if (!title || title.length > 100 || urlValue.length > 2048) {
      throw new InputValidationError('Enter both a project name and HTTPS URL.')
    }
    let url
    try {
      url = new URL(urlValue)
    } catch {
      throw new InputValidationError('Enter a valid HTTPS URL for each external project.')
    }
    if (url.protocol !== 'https:' || url.username || url.password) {
      throw new InputValidationError('External project links must use HTTPS and cannot include login credentials.')
    }
    return { title, url: url.href }
  }).filter(Boolean)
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

function readHttpsUrl(id) {
  const value = $(id).value.trim()
  if (!value) return ''
  let url
  try {
    url = new URL(value)
  } catch {
    throw new InputValidationError('Enter a valid personal portfolio URL.')
  }
  if (url.protocol !== 'https:' || url.username || url.password) {
    throw new InputValidationError('The personal portfolio link must use HTTPS and cannot include login credentials.')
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
    cmsEditor.hidden = true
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
  cmsEditor.hidden = false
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

  const { skills, levels } = parseSkills()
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
        portfolio: readHttpsUrl('profile-portfolio'),
      },
      levels,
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
  cmsEditor.hidden = true
  setStatus('Signed out.')
}

const cmsEditor = $('cms-editor')

function setCmsItems(items) {
  const list = $('cms-items-list')
  list.replaceChildren()
  const entries = Array.isArray(items) ? items : []
  entries.slice(0, 30).forEach((item) => addCmsItem({
    title: item.title || '',
    eyebrow: item.eyebrow || item.category || '',
    description: item.description || '',
    url: item.url || '',
  }))
  if (!entries.length) addCmsItem()
  updateCmsItemButtons()
}

function addCmsItem(item = {}) {
  const list = $('cms-items-list')
  if (list.children.length >= 30) return
  const row = document.createElement('div')
  row.className = 'cms-item-row'

  const fields = [
    ['title', 'Card title', 'text', item.title || '', ''],
    ['eyebrow', 'Small label', 'text', item.eyebrow || '', ''],
    ['description', 'Description', 'textarea', item.description || '', 'cms-item-description'],
    ['url', 'Card / project link', 'url', item.url || '', ''],
  ]

  for (const [key, labelText, type, value, extraClass] of fields) {
    const field = document.createElement(type === 'textarea' ? 'textarea' : 'input')
    field.className = `cms-item-${key}${extraClass ? ` ${extraClass}` : ''}`
    if (type !== 'textarea') field.type = type
    field.maxLength = key === 'description' ? 2000 : 300
    field.placeholder = labelText
    field.value = value
    field.setAttribute('aria-label', labelText)
    row.append(field)
  }

  const remove = document.createElement('button')
  remove.type = 'button'
  remove.className = 'admin-secondary cms-item-remove'
  remove.textContent = 'Remove'
  row.append(remove)
  list.append(row)
  updateCmsItemButtons()
}

function updateCmsItemButtons() {
  const rows = [...$('cms-items-list').children]
  $('cms-add-item').disabled = rows.length >= 30
  rows.forEach((row) => {
    row.querySelector('.cms-item-remove').disabled = rows.length === 1
  })
}

function parseCmsItems() {
  return [...$('cms-items-list').querySelectorAll('.cms-item-row')].map((row) => {
    const url = row.querySelector('.cms-item-url').value.trim()
    if (url) {
      if (!url.startsWith('#') && !url.startsWith('/')) {
        let parsed
        try {
          parsed = new URL(url)
        } catch {
          throw new InputValidationError('Each card link must use HTTPS or start with # or /.')
        }
        if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
          throw new InputValidationError('Each card link must use HTTPS.')
        }
      }
    }
    return {
      title: row.querySelector('.cms-item-title').value.trim(),
      eyebrow: row.querySelector('.cms-item-eyebrow').value.trim(),
      description: row.querySelector('.cms-item-description').value.trim(),
      url,
    }
  }).filter((item) => item.title || item.eyebrow || item.description || item.url)
}

async function loadCmsSection(sectionKey) {
  const { data, error } = await supabase
    .from('site_content')
    .select('section_key,eyebrow,title,description,cta_text,cta_url,items')
    .eq('section_key', sectionKey)
    .maybeSingle()
  if (error) throw error

  $('cms-eyebrow').value = data?.eyebrow || ''
  $('cms-title').value = data?.title || ''
  $('cms-description').value = data?.description || ''
  $('cms-cta-text').value = data?.cta_text || ''
  $('cms-cta-url').value = data?.cta_url || ''
  setCmsItems(data?.items || [])
}

async function saveCmsSection() {
  try {
    const sectionKey = $('cms-section').value
    const ctaUrl = $('cms-cta-url').value.trim()
    if (ctaUrl && !ctaUrl.startsWith('#') && !ctaUrl.startsWith('/')) {
      let url
      try {
        url = new URL(ctaUrl)
      } catch {
        throw new InputValidationError('Use a valid HTTPS URL or a section link starting with #.')
      }
      if (url.protocol !== 'https:' || url.username || url.password) {
        throw new InputValidationError('Website links must use HTTPS.')
      }
    }

    const payload = {
      section_key: sectionKey,
      eyebrow: $('cms-eyebrow').value.trim(),
      title: $('cms-title').value.trim(),
      description: $('cms-description').value.trim(),
      cta_text: $('cms-cta-text').value.trim(),
      cta_url: ctaUrl,
      items: parseCmsItems(),
      updated_at: new Date().toISOString(),
    }
    const { error } = await supabase
      .from('site_content')
      .upsert(payload, { onConflict: 'section_key' })
      .select('section_key')
      .single()
    if (error) throw error
    setStatus(`${sectionKey} section saved.`)
  } catch (error) {
    setStatus(error instanceof SyntaxError
      ? 'Cards/items is not valid JSON.'
      : error?.message || 'Website section could not be saved.')
  }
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
  $('cms-section').addEventListener('change', () => {
    loadCmsSection($('cms-section').value).catch(() => {
      setStatus('Could not load that website section.')
    })
  })
  $('cms-save').addEventListener('click', saveCmsSection)
  $('cms-reset').addEventListener('click', () => {
    loadCmsSection($('cms-section').value).catch(() => {
      setStatus('Could not reset that website section.')
    })
  })
  $('cms-add-item').addEventListener('click', () => {
    addCmsItem()
  })
  $('cms-items-list').addEventListener('click', (event) => {
    const remove = event.target.closest('.cms-item-remove')
    if (!remove) return
    remove.closest('.cms-item-row').remove()
    updateCmsItemButtons()
  })
  loadCmsSection('hero').catch(() => {
    setStatus('Website CMS could not be loaded. Apply the CMS migration first.')
  })
  $('discard-profile').addEventListener('click', () => {
    setProfile(profiles[profileSelect.value])
    $('profile-photo').value = ''
    setStatus('Unsaved changes discarded.')
  })
  $('add-project-link').addEventListener('click', () => {
    addProjectLinkRow()
    hasUnsavedChanges = true
    setStatus('Unsaved changes. Save or discard before leaving this profile.')
  })
  $('project-links-list').addEventListener('click', (event) => {
    const removeButton = event.target.closest('.project-link-remove')
    if (!removeButton) return
    removeButton.closest('.project-link-row').remove()
    updateProjectLinkButtons()
    hasUnsavedChanges = true
    setStatus('Unsaved changes. Save or discard before leaving this profile.')
  })
  $('add-skill').addEventListener('click', () => {
    addSkillRow()
    hasUnsavedChanges = true
    setStatus('Unsaved changes. Save or discard before leaving this profile.')
  })
  $('skills-list').addEventListener('click', (event) => {
    const removeButton = event.target.closest('.skill-remove')
    if (!removeButton) return
    removeButton.closest('.skill-row').remove()
    updateSkillButtons()
    hasUnsavedChanges = true
    setStatus('Unsaved changes. Save or discard before leaving this profile.')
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
