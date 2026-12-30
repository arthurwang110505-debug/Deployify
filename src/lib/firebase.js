import { getApp, getApps, initializeApp } from 'firebase/app'
import {
  createUserWithEmailAndPassword,
  getAuth,
  getRedirectResult,
  GithubAuthProvider,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  updatePassword,
} from 'firebase/auth'
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  query,
  serverTimestamp,
  Timestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import {
  deleteObject,
  getBytes,
  getMetadata,
  getStorage,
  listAll,
  ref as storageRef,
  uploadBytes,
} from 'firebase/storage'
import { getFunctions, httpsCallable } from 'firebase/functions'

const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID || ''
const functionsRegion = import.meta.env.VITE_FIREBASE_FUNCTIONS_REGION || 'us-central1'
const storageBucket = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || (projectId ? `${projectId}.appspot.com` : undefined)

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId,
  storageBucket,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
}

export const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig)
export const auth = getAuth(firebaseApp)
export const db = getFirestore(firebaseApp)
export const storage = storageBucket ? getStorage(firebaseApp, storageBucket) : null
export const functions = getFunctions(firebaseApp, functionsRegion)

export const firebaseFunctionsUrl = (
  import.meta.env.VITE_FIREBASE_FUNCTIONS_URL ||
  (projectId ? `https://${functionsRegion}-${projectId}.cloudfunctions.net` : '')
).replace(/\/+$/, '')

export function getFunctionsUrl(name) {
  if (!firebaseFunctionsUrl) {
    throw new Error('Firebase Functions is not configured. Set VITE_FIREBASE_FUNCTIONS_URL or VITE_FIREBASE_PROJECT_ID.')
  }
  return `${firebaseFunctionsUrl}/${name}`
}

export function getSiteBaseUrl(slug) {
  return `${getFunctionsUrl('serveSite')}/${encodeURIComponent(slug)}/`
}

export function getDeploymentBaseUrl(slug, deploymentId) {
  return `${getSiteBaseUrl(slug)}__deployment__/${encodeURIComponent(deploymentId)}/`
}

export function getStorageObjectUrl(path) {
  if (!storageBucket) throw new Error('Firebase Storage is not configured.')
  return `https://firebasestorage.googleapis.com/v0/b/${storageBucket}/o/${encodeURIComponent(path)}?alt=media`
}

export function getPublicUrl(slug, filePath = 'index.html') {
  const encodedPath = String(filePath).split('/').map(encodeURIComponent).join('/')
  return `${getSiteBaseUrl(slug)}${encodedPath}`
}

const GITHUB_TOKEN_KEY = 'deployify_github_access_token'

function saveGitHubToken(result) {
  if (!result || typeof window === 'undefined') return
  const credential = GithubAuthProvider.credentialFromResult(result)
  if (credential?.accessToken) {
    window.sessionStorage.setItem(GITHUB_TOKEN_KEY, credential.accessToken)
  }
}

export function getGitHubAccessToken() {
  if (typeof window === 'undefined') return null
  return window.sessionStorage.getItem(GITHUB_TOKEN_KEY)
}

let firebaseRedirectPromise

export function handleFirebaseRedirect() {
  if (!firebaseRedirectPromise) {
    firebaseRedirectPromise = (async () => {
      try {
        const result = await getRedirectResult(auth)
        if (result) saveGitHubToken(result)
        return result
      } catch (error) {
        console.error('Firebase redirect sign-in failed:', error)
        return null
      }
    })()
  }
  return firebaseRedirectPromise
}

async function signInWithProvider(provider, isGitHub = false) {
  try {
    const result = await signInWithPopup(auth, provider)
    if (isGitHub) saveGitHubToken(result)
    return { data: result, error: null }
  } catch (error) {
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'].includes(error.code)) {
      try {
        await signInWithRedirect(auth, provider)
        return { data: null, error: null }
      } catch (redirectError) {
        return { data: null, error: redirectError }
      }
    }
    return { data: null, error }
  }
}

export function signInWithGoogle() {
  return signInWithProvider(new GoogleAuthProvider())
}

export function signInWithGithub() {
  const provider = new GithubAuthProvider()
  provider.addScope('repo')
  provider.addScope('read:user')
  return signInWithProvider(provider, true)
}

export async function signInWithEmail(email, password) {
  try {
    const result = await signInWithEmailAndPassword(auth, email, password)
    return { data: { user: result.user }, error: null }
  } catch (error) {
    return { data: null, error }
  }
}

export async function signUpWithEmail(email, password) {
  try {
    const result = await createUserWithEmailAndPassword(auth, email, password)
    return { data: { user: result.user }, error: null }
  } catch (error) {
    return { data: null, error }
  }
}

export async function resetPasswordForEmail(email) {
  try {
      // Firebase generates the oobCode reset link automatically. The app handles
    // that link on /reset-password; keep its current URL as the continue URL.
    const actionCodeSettings = typeof window !== 'undefined'
      ? { url: `${window.location.origin}/reset-password`, handleCodeInApp: true }
      : undefined
    await sendPasswordResetEmail(auth, email, actionCodeSettings)
    return { data: null, error: null }
  } catch (error) {
    return { data: null, error }
  }
}

export async function updateUserPassword(password) {
  if (!auth.currentUser) return { error: new Error('You must be signed in to update your password.') }
  try {
    await updatePassword(auth.currentUser, password)
    return { error: null }
  } catch (error) {
    return { error }
  }
}

export const signOut = () => firebaseSignOut(auth)

export async function deleteAccount() {
  const result = await httpsCallable(functions, 'deleteAccount')({})
  return result.data
}

export function getUser() {
  return { data: { user: auth.currentUser }, error: null }
}

// Firestore helpers ---------------------------------------------------------

function sanitize(value) {
  if (value === undefined) return undefined
  if (Array.isArray(value)) return value.map(sanitize).filter((item) => item !== undefined)
  if (value && typeof value === 'object') {
    // Preserve Firestore timestamps and serverTimestamp sentinels.
    if (typeof value.toDate === 'function' || value._methodName) return value
    const result = {}
    Object.entries(value).forEach(([key, item]) => {
      const cleaned = sanitize(item)
      if (cleaned !== undefined) result[key] = cleaned
    })
    return result
  }
  return value
}

function serialize(value) {
  if (value && typeof value.toDate === 'function') return value.toDate().toISOString()
  if (Array.isArray(value)) return value.map(serialize)
  if (value && typeof value === 'object') {
    const result = {}
    Object.entries(value).forEach(([key, item]) => { result[key] = serialize(item) })
    return result
  }
  return value
}

function snapshotData(snapshot) {
  return { id: snapshot.id, ...serialize(snapshot.data()) }
}

async function getCollection(name, filters = []) {
  const snapshot = await getDocs(query(collection(db, name), ...filters))
  return snapshot.docs.map(snapshotData)
}

async function getDocument(name, id) {
  const snapshot = await getDoc(doc(db, name, id))
  if (!snapshot.exists()) throw new Error(`${name}/${id} was not found.`)
  return snapshotData(snapshot)
}

async function createDocument(name, data) {
  const reference = await addDoc(collection(db, name), sanitize({ ...data, created_at: serverTimestamp() }))
  return getDocument(name, reference.id)
}

async function updateDocument(name, id, updates) {
  await updateDoc(doc(db, name, id), sanitize({ ...updates, updated_at: serverTimestamp() }))
  return getDocument(name, id)
}

function sortRows(rows, key = 'created_at', ascending = false) {
  return [...rows].sort((a, b) => {
    const aTime = a[key] ? new Date(a[key]).getTime() || 0 : 0
    const bTime = b[key] ? new Date(b[key]).getTime() || 0 : 0
    return ascending ? aTime - bTime : bTime - aTime
  })
}

function groupBy(rows, key) {
  return rows.reduce((result, row) => {
    const value = row[key]
    if (!result[value]) result[value] = []
    result[value].push(row)
    return result
  }, {})
}

export async function getSites(userId) {
  const [sites, deployments, envVars, domains] = await Promise.all([
    getCollection('sites', [where('user_id', '==', userId)]),
    getCollection('deployments', [where('user_id', '==', userId)]),
    getCollection('env_vars', [where('user_id', '==', userId)]),
    getCollection('domains', [where('user_id', '==', userId)]),
  ])
  const deploymentsBySite = groupBy(deployments, 'site_id')
  const envVarsBySite = groupBy(envVars, 'site_id')
  const domainsBySite = groupBy(domains, 'site_id')
  return sortRows(sites).map((site) => ({
    ...site,
    deployments: sortRows(deploymentsBySite[site.id] || []),
    env_vars: envVarsBySite[site.id] || [],
    domains: domainsBySite[site.id] || [],
  }))
}

export async function createSite({ userId, name, slug, ...extra }) {
  const reference = doc(db, 'sites', slug)
  const existing = await getDoc(reference)
  if (existing.exists()) throw new Error('A site with this slug already exists.')
  await setDoc(reference, sanitize({
    user_id: userId,
    name,
    slug,
    status: 'inactive',
    ...extra,
    created_at: serverTimestamp(),
  }))
  return getDocument('sites', slug)
}

export async function updateSite(id, updates) {
  return updateDocument('sites', id, updates)
}

export async function updateSiteSlug(siteId, oldSlug, newSlug) {
  const userId = auth.currentUser?.uid
  if (!userId) throw new Error('You must be signed in to rename a site.')
  if (!/^[a-z0-9-]+$/.test(newSlug)) throw new Error('Use only letters, numbers, and hyphens in the site slug.')
  if (oldSlug !== siteId) throw new Error('The old site slug does not match the site document.')
  const site = await getDocument('sites', siteId)
  const newReference = doc(db, 'sites', newSlug)
  if ((await getDoc(newReference)).exists()) throw new Error('A site with this slug already exists.')
  const { id, ...siteData } = site
  await setDoc(newReference, sanitize({
    ...siteData,
    slug: newSlug,
    deploy_url: site.status === 'published' ? getPublicUrl(newSlug) : site.deploy_url,
    updated_at: serverTimestamp(),
  }))

  const relatedCollections = ['deployments', 'env_vars', 'domains']
  await Promise.all(relatedCollections.map(async (name) => {
    const rows = await getCollection(name, [
      where('user_id', '==', userId),
      where('site_id', '==', siteId),
    ])
    await Promise.all(rows.map((row) => updateDoc(doc(db, name, row.id), {
      site_id: newSlug,
      ...(name === 'deployments' && row.deploy_url ? { deploy_url: getPublicUrl(newSlug) } : {}),
    })))
  }))

  const views = await getCollection('page_views', [
    where('user_id', '==', userId),
    where('site_slug', '==', oldSlug),
  ])
  await Promise.all(views.map((view) => updateDoc(doc(db, 'page_views', view.id), { site_slug: newSlug })))

  // Keep the old site document until Storage rules can authorize the move.
  await moveStorageFolder(oldSlug, newSlug)
  await deleteDoc(doc(db, 'sites', siteId))
  return getDocument('sites', newSlug)
}

export async function deleteSite(id) {
  const userId = auth.currentUser?.uid
  if (!userId) throw new Error('You must be signed in to delete a site.')
  const relatedCollections = ['deployments', 'env_vars', 'domains']
  await Promise.all(relatedCollections.map(async (name) => {
    const rows = await getCollection(name, [
      where('user_id', '==', userId),
      where('site_id', '==', id),
    ])
    await Promise.all(rows.map((row) => deleteDoc(doc(db, name, row.id))))
  }))
  const views = await getCollection('page_views', [
    where('user_id', '==', userId),
    where('site_slug', '==', id),
  ])
  await Promise.all(views.map((view) => deleteDoc(doc(db, 'page_views', view.id))))
  await deleteDoc(doc(db, 'sites', id))
}

export async function getPageViewsForSites(slugs, userId = auth.currentUser?.uid) {
  if (!slugs.length) return []
  if (!userId) throw new Error('You must be signed in to read analytics.')
  const rows = []
  for (let index = 0; index < slugs.length; index += 30) {
    const chunk = slugs.slice(index, index + 30)
    const snapshot = await getDocs(query(
      collection(db, 'page_views'),
      where('user_id', '==', userId),
      where('site_slug', 'in', chunk),
    ))
    rows.push(...snapshot.docs.map(snapshotData))
  }
  return rows.sort((a, b) => new Date(a.created_at || 0) - new Date(b.created_at || 0))
}

export async function getPageViews(siteSlug, userId = auth.currentUser?.uid) {
  const rows = await getPageViewsForSites([siteSlug], userId)
  return rows.length
}

export async function getPageViewsStats(siteSlug, userId = auth.currentUser?.uid) {
  const rows = await getPageViewsForSites([siteSlug], userId)
  const stats = {}
  rows.forEach((row) => {
    const date = row.created_at
      ? new Date(row.created_at).toLocaleDateString('zh-TW', { month: '2-digit', day: '2-digit' })
      : 'Unknown'
    stats[date] = (stats[date] || 0) + 1
  })
  return Object.entries(stats).map(([name, views]) => ({ name, views }))
}

export async function seedPageViews(siteSlug, userId = auth.currentUser?.uid) {
  if (!userId) throw new Error('You must be signed in to seed analytics.')
  const sites = await getCollection('sites', [
    where('user_id', '==', userId),
    where('slug', '==', siteSlug),
  ])
  if (!sites.length) throw new Error('Site not found.')
  const ownerId = sites[0].user_id
  const batch = writeBatch(db)
  const now = new Date()
  let count = 0
  for (let index = 0; index < 7; index += 1) {
    const date = new Date(now)
    date.setDate(now.getDate() - index)
    const views = Math.floor(Math.random() * 20) + 5
    for (let view = 0; view < views; view += 1) {
      const reference = doc(collection(db, 'page_views'))
      batch.set(reference, {
        site_slug: siteSlug,
        user_id: ownerId,
        url: `https://${siteSlug}.deployify.app/`,
        user_agent: 'Deployify seed data',
        created_at: Timestamp.fromDate(date),
      })
      count += 1
    }
  }
  await batch.commit()
  return count
}

export async function getEnvVars(siteId, userId = auth.currentUser?.uid) {
  if (!userId) throw new Error('You must be signed in to read environment variables.')
  return getCollection('env_vars', [
    where('user_id', '==', userId),
    where('site_id', '==', siteId),
  ])
}

export async function createEnvVar({ siteId, userId, key, value }) {
  return createDocument('env_vars', { site_id: siteId, user_id: userId, key, value })
}

export async function deleteEnvVar(id) {
  await deleteDoc(doc(db, 'env_vars', id))
}

export async function getDomains(siteId, userId = auth.currentUser?.uid) {
  if (!userId) throw new Error('You must be signed in to read domains.')
  return getCollection('domains', [
    where('user_id', '==', userId),
    where('site_id', '==', siteId),
  ])
}

export async function getAllDomains(userId = auth.currentUser?.uid) {
  if (!userId) throw new Error('You must be signed in to read domains.')
  return getCollection('domains', [where('user_id', '==', userId)])
}

export async function createDomain({ siteId, userId, domain }) {
  return createDocument('domains', {
    site_id: siteId,
    user_id: userId,
    domain,
    status: 'pending_verification',
    ssl: false,
  })
}

export async function updateDomain(id, updates) {
  return updateDocument('domains', id, updates)
}

export async function deleteDomain(id) {
  await deleteDoc(doc(db, 'domains', id))
}

export async function verifyDomain(domainId) {
  const result = await httpsCallable(functions, 'verifyDomain')({ domainId })
  return result.data
}

// Teams are stored as documents with an owner and an email-based membership
// list. Invitations can be accepted only by the signed-in matching email.
export async function getTeams(user) {
  if (!user?.id) throw new Error('You must be signed in to read teams.')
  const queries = [getCollection('teams', [where('owner_id', '==', user.id)])]
  const email = user.email?.toLowerCase()
  if (email) queries.push(getCollection('teams', [where('member_emails', 'array-contains', email)]))
  const results = await Promise.all(queries)
  const teams = new Map()
  results.flat().forEach((team) => teams.set(team.id, team))
  return sortRows([...teams.values()])
}

export async function createTeam({ userId, name, email }) {
  if (!email) throw new Error('An email address is required to create a team.')
  const normalizedEmail = email.toLowerCase()
  return createDocument('teams', {
    name,
    owner_id: userId,
    member_emails: [normalizedEmail],
    members: [{ user_id: userId, email: normalizedEmail, role: 'Owner', status: 'Active' }],
  })
}

export async function updateTeam(id, updates) {
  return updateDocument('teams', id, updates)
}

export async function deleteTeam(id) {
  await deleteDoc(doc(db, 'teams', id))
}

export async function inviteTeamMember({ teamId, email, role }) {
  const result = await httpsCallable(functions, 'inviteTeamMember')({ teamId, email, role })
  return result.data
}

export async function acceptTeamInvitation(teamId) {
  const result = await httpsCallable(functions, 'acceptTeamInvitation')({ teamId })
  return result.data
}

export async function getApiTokens(userId) {
  return sortRows(await getCollection('api_tokens', [where('user_id', '==', userId)]))
}

export async function createApiToken({ userId, name, tokenHash, tokenPrefix }) {
  return createDocument('api_tokens', {
    user_id: userId,
    name,
    token_hash: tokenHash,
    token_prefix: tokenPrefix,
    scopes: ['deploy', 'read'],
  })
}

export async function deleteApiToken(id) {
  await deleteDoc(doc(db, 'api_tokens', id))
}

export async function getDeployments(userId) {
  const [deployments, sites] = await Promise.all([
    getCollection('deployments', [where('user_id', '==', userId)]),
    getCollection('sites', [where('user_id', '==', userId)]),
  ])
  const sitesById = new Map(sites.map((site) => [site.id, site]))
  return sortRows(deployments).map((deployment) => {
    const site = sitesById.get(deployment.site_id)
    return { ...deployment, sites: site ? { name: site.name, slug: site.slug } : null }
  })
}

export async function createDeployment({ siteId, userId, status, deployUrl, logLines, ...extra }) {
  return createDocument('deployments', {
    site_id: siteId,
    user_id: userId,
    status,
    deploy_url: deployUrl ?? null,
    log: logLines || [],
    ...extra,
  })
}

export async function updateDeployment(id, updates) {
  return updateDocument('deployments', id, updates)
}

export async function updateSiteStatus(siteId, status, deployUrl, deploymentId = null) {
  return updateDocument('sites', siteId, {
    status,
    deploy_url: deployUrl,
    ...(deploymentId ? { current_deployment_id: deploymentId } : {}),
    last_deployed_at: serverTimestamp(),
  })
}

export async function promoteDeployment(siteId, deployUrl, deploymentId = null) {
  return updateSiteStatus(siteId, 'published', deployUrl, deploymentId)
}

export async function rollbackToDeployment(siteId, deploymentId) {
  const deployment = await getDocument('deployments', deploymentId)
  if (deployment.site_id !== siteId) throw new Error('Deployment does not belong to this site.')
  await updateDocument('sites', siteId, {
    current_deployment_id: deploymentId,
    deploy_url: deployment.deploy_url || getPublicUrl(siteId),
    status: 'published',
    last_deployed_at: serverTimestamp(),
  })
  return getDocument('sites', siteId)
}

// Firebase Storage ----------------------------------------------------------

function getStorageReference(path) {
  if (!storage) throw new Error('Firebase Storage is not configured. Set VITE_FIREBASE_STORAGE_BUCKET.')
  return storageRef(storage, path)
}

function cleanStoragePath(path) {
  const value = String(path || '').replace(/\\/g, '/').replace(/^\/+/, '')
  if (!value || value.includes('\0') || value.split('/').includes('..')) {
    throw new Error(`Unsafe storage path: ${path}`)
  }
  return value
}

export async function uploadFileToStorage(slug, filePath, fileBuffer, contentType, deploymentId = null) {
  const safeSlug = cleanStoragePath(slug)
  const safeFilePath = cleanStoragePath(filePath)
  const path = deploymentId
    ? `sites/${safeSlug}/deployments/${cleanStoragePath(deploymentId)}/${safeFilePath}`
    : `sites/${safeSlug}/${safeFilePath}`
  await uploadBytes(getStorageReference(path), fileBuffer, { contentType })
  return { path }
}

async function listStorageFiles(prefix) {
  const result = await listAll(getStorageReference(prefix))
  const files = [...result.items]
  for (const folder of result.prefixes) {
    files.push(...await listStorageFiles(folder.fullPath))
  }
  return files
}

export async function deleteStorageSite(slug) {
  const prefix = `sites/${cleanStoragePath(slug)}/`
  const files = await listStorageFiles(prefix)
  await Promise.all(files.map((file) => deleteObject(file)))
}

async function moveStorageFolder(oldSlug, newSlug) {
  const oldPrefix = `sites/${cleanStoragePath(oldSlug)}/`
  const files = await listStorageFiles(oldPrefix)
  for (const file of files) {
    const relativePath = file.fullPath.slice(oldPrefix.length)
    const [bytes, metadata] = await Promise.all([getBytes(file), getMetadata(file)])
    const destination = getStorageReference(`sites/${cleanStoragePath(newSlug)}/${relativePath}`)
    await uploadBytes(destination, bytes, { contentType: metadata.contentType })
    await deleteObject(file)
  }
}
