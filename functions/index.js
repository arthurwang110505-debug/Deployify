const { onCall, onRequest } = require('firebase-functions/v2/https')
const { initializeApp } = require('firebase-admin/app')
const { FieldValue, getFirestore } = require('firebase-admin/firestore')
const { getStorage } = require('firebase-admin/storage')
const { getAuth: getAdminAuth } = require('firebase-admin/auth')
const AdmZip = require('adm-zip')
const crypto = require('crypto')
const dns = require('node:dns/promises')

const projectId = process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT_ID || process.env.PROJECT_ID
const storageBucket = process.env.FIREBASE_STORAGE_BUCKET || (projectId ? `${projectId}.appspot.com` : undefined)

initializeApp({ storageBucket })
const db = getFirestore()

const MAX_FILES = 500
const MAX_FILE_SIZE = 10 * 1024 * 1024
const MAX_TOTAL_SIZE = 50 * 1024 * 1024

const MIME_TYPES = {
  html: 'text/html; charset=utf-8',
  htm: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'application/javascript; charset=utf-8',
  mjs: 'application/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  ico: 'image/x-icon',
  webp: 'image/webp',
  woff: 'font/woff',
  woff2: 'font/woff2',
  ttf: 'font/ttf',
  txt: 'text/plain; charset=utf-8',
  xml: 'application/xml; charset=utf-8',
  pdf: 'application/pdf',
}

function contentTypeFor(path) {
  const extension = path.split('.').pop()?.toLowerCase()
  return MIME_TYPES[extension] || 'application/octet-stream'
}

function setCors(req, res) {
  res.set('Access-Control-Allow-Origin', '*')
  res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-site-name, x-site-slug')
  res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  if (req.method === 'OPTIONS') {
    res.status(204).send('')
    return true
  }
  return false
}

function sendJson(res, status, body) {
  return res.status(status).json(body)
}

function functionsOrigin(req) {
  if (process.env.PUBLIC_FUNCTIONS_URL) return process.env.PUBLIC_FUNCTIONS_URL.replace(/\/+$/, '')
  const protocol = process.env.FUNCTIONS_EMULATOR ? req.protocol : 'https'
  return `${protocol}://${req.get('host')}`
}

function cleanRelativePath(value) {
  const path = String(value || '').replace(/\\/g, '/').replace(/^\/+/, '')
  if (!path || path.includes('\0') || path.split('/').includes('..')) {
    throw new Error(`Unsafe file path: ${value}`)
  }
  return path
}

function validSlug(slug) {
  return typeof slug === 'string' && /^[a-z0-9-]+$/i.test(slug)
}

function siteRequest(req) {
  const urlPath = req.originalUrl.split('?')[0]
  const marker = '/serveSite/'
  const markerIndex = urlPath.indexOf(marker)
  const rawPath = markerIndex >= 0
    ? urlPath.slice(markerIndex + marker.length)
    : urlPath.replace(/^\/+/, '').replace(/^serveSite\//, '')
  const [rawSlug, ...initialParts] = rawPath.split('/').filter(Boolean)
  let rawParts = initialParts
  const slug = decodeURIComponent(rawSlug || '')
  let deploymentId = null
  if (rawParts[0] === '__deployment__') {
    deploymentId = decodeURIComponent(rawParts[1] || '')
    rawParts = rawParts.slice(2)
  }
  if (deploymentId !== null && !deploymentId) throw new Error('Invalid deployment ID.')
  const filePath = rawParts.length
    ? rawParts.map(decodeURIComponent).join('/')
    : 'index.html'
  if (!validSlug(slug)) throw new Error('Invalid site slug.')
  return { slug, filePath: cleanRelativePath(filePath), deploymentId }
}

function injectSiteHtml(html, slug, req, deploymentId = null) {
  const origin = functionsOrigin(req)
  const deploymentPath = deploymentId ? `__deployment__/${encodeURIComponent(deploymentId)}/` : ''
  const baseUrl = `${origin}/serveSite/${encodeURIComponent(slug)}/${deploymentPath}`
  const trackingUrl = `${origin}/trackPageView`
  const baseTag = `<base href="${baseUrl}">`
  const trackingScript = `<script>
  window.addEventListener('load', () => {
    fetch(${JSON.stringify(trackingUrl)}, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ site_slug: ${JSON.stringify(slug)}, url: window.location.href, user_agent: navigator.userAgent })
    }).catch(() => {});
  });
</script>`
  if (/<head>/i.test(html)) return html.replace(/<head>/i, `<head>\n${baseTag}\n${trackingScript}`)
  return `${baseTag}\n${trackingScript}\n${html}`
}

async function downloadSiteFile(slug, filePath, requestedDeploymentId = null) {
  const siteSnapshot = await db.collection('sites').doc(slug).get()
  if (!siteSnapshot.exists) {
    const error = new Error('Site not found.')
    error.statusCode = 404
    throw error
  }

  let prefix = `sites/${slug}`
  const deploymentId = requestedDeploymentId || siteSnapshot.data().current_deployment_id
  if (deploymentId) {
    const deploymentSnapshot = await db.collection('deployments').doc(deploymentId).get()
    if (requestedDeploymentId && (!deploymentSnapshot.exists || deploymentSnapshot.data().site_id !== slug)) {
      const error = new Error('Deployment not found for this site.')
      error.statusCode = 404
      throw error
    }
    const storagePrefix = deploymentSnapshot.data()?.storage_prefix
    if (storagePrefix) {
      const safePrefix = cleanRelativePath(storagePrefix)
      if (!safePrefix.startsWith(`sites/${slug}/`)) throw new Error('Invalid deployment storage prefix.')
      prefix = safePrefix
    }
  }

  try {
    return await getStorage().bucket().file(`${prefix}/${filePath}`).download()
  } catch (error) {
    if (error.code === 404 || error.message.includes('not found')) {
      error.statusCode = 404
    }
    throw error
  }
}

exports.serveSite = onRequest(async (req, res) => {
  if (setCors(req, res)) return
  try {
    const { slug, filePath, deploymentId } = siteRequest(req)
    const [contents] = await downloadSiteFile(slug, filePath, deploymentId)
    const contentType = contentTypeFor(filePath)
    res.set('Content-Type', contentType)
    res.set('Cache-Control', 'public, max-age=60')
    if (filePath === 'index.html' && contentType.includes('text/html') && req.query.preview !== '1') {
      return res.send(injectSiteHtml(contents.toString('utf8'), slug, req, deploymentId))
    }
    return res.send(contents)
  } catch (error) {
    return sendJson(res, error.statusCode === 404 || error.message.includes('not found') ? 404 : 400, { error: error.message })
  }
})

exports.trackPageView = onRequest(async (req, res) => {
  if (setCors(req, res)) return
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' })
  try {
    const { site_slug: siteSlug, url, user_agent: userAgent } = req.body || {}
    if (!validSlug(siteSlug)) return sendJson(res, 400, { error: 'Invalid site slug.' })
    const sites = await db.collection('sites').where('slug', '==', siteSlug).limit(1).get()
    if (sites.empty) return sendJson(res, 404, { error: 'Site not found.' })
    const site = sites.docs[0].data()
    await db.collection('page_views').add({
      site_slug: siteSlug,
      user_id: site.user_id,
      url: String(url || '').slice(0, 2048),
      user_agent: String(userAgent || '').slice(0, 512),
      created_at: FieldValue.serverTimestamp(),
    })
    return sendJson(res, 201, { success: true })
  } catch (error) {
    return sendJson(res, 500, { error: error.message })
  }
})

exports.deploy = onRequest(async (req, res) => {
  if (setCors(req, res)) return
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' })
  try {
    const authorization = req.get('authorization') || ''
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : ''
    if (!token) return sendJson(res, 401, { error: 'Missing API token.' })
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex')
    const tokens = await db.collection('api_tokens').where('token_hash', '==', tokenHash).limit(1).get()
    if (tokens.empty) return sendJson(res, 401, { error: 'Invalid API token.' })
    const userId = tokens.docs[0].data().user_id

    const siteName = req.get('x-site-name')
    const siteSlug = req.get('x-site-slug')
    if (!siteName || !validSlug(siteSlug)) return sendJson(res, 400, { error: 'Invalid site name or slug.' })
    if (!String(req.get('content-type') || '').includes('application/zip')) {
      return sendJson(res, 400, { error: 'Expected application/zip content type.' })
    }
    const zipBuffer = req.rawBody
    if (!Buffer.isBuffer(zipBuffer) || !zipBuffer.length) return sendJson(res, 400, { error: 'Missing ZIP body.' })

    const tokenData = tokens.docs[0].data()
    const expiresAt = tokenData.expires_at?.toDate?.() || (tokenData.expires_at ? new Date(tokenData.expires_at) : null)
    if (expiresAt && expiresAt.getTime() < Date.now()) {
      return sendJson(res, 401, { error: 'This API token has expired.' })
    }
    await tokens.docs[0].ref.update({ last_used_at: FieldValue.serverTimestamp() })

    const siteReference = db.collection('sites').doc(siteSlug)
    const existingSite = await siteReference.get()
    if (existingSite.exists && existingSite.data().user_id !== userId) {
      return sendJson(res, 403, { error: 'This slug belongs to another user.' })
    }

    const zip = new AdmZip(zipBuffer)
    const entries = zip.getEntries().filter((entry) => !entry.isDirectory)
    if (!entries.length) return sendJson(res, 400, { error: 'The ZIP archive is empty.' })
    if (entries.length > MAX_FILES) return sendJson(res, 413, { error: 'Too many files.' })

    const normalizedPaths = entries.map((entry) => cleanRelativePath(entry.entryName))
    const topDirectories = new Set(normalizedPaths.map((path) => path.split('/')[0]))
    const stripPrefix = topDirectories.size === 1 && normalizedPaths.every((path) => path.includes('/'))
      ? `${[...topDirectories][0]}/`
      : ''

    const deploymentReference = db.collection('deployments').doc()
    const storagePrefix = `sites/${siteSlug}/deployments/${deploymentReference.id}`
    const deployUrl = `${functionsOrigin(req)}/serveSite/${encodeURIComponent(siteSlug)}/index.html`
    await siteReference.set({
      user_id: userId,
      name: siteName,
      slug: siteSlug,
      ...(!existingSite.exists ? { status: 'building', created_at: FieldValue.serverTimestamp() } : {}),
      updated_at: FieldValue.serverTimestamp(),
    }, { merge: true })
    await deploymentReference.set({
      site_id: siteSlug,
      user_id: userId,
      status: 'building',
      deploy_url: null,
      storage_prefix: storagePrefix,
      log: ['Deployment started via Firebase CLI function'],
      created_at: FieldValue.serverTimestamp(),
    })

    try {
      let totalSize = 0
      for (const [index, entry] of entries.entries()) {
        const normalizedPath = normalizedPaths[index]
        const relativePath = stripPrefix && normalizedPath.startsWith(stripPrefix)
          ? normalizedPath.slice(stripPrefix.length)
          : normalizedPath
        if (!relativePath) continue
        totalSize += entry.header.size
        if (entry.header.size > MAX_FILE_SIZE || totalSize > MAX_TOTAL_SIZE) {
          const error = new Error('Deployment is too large.')
          error.statusCode = 413
          throw error
        }
        const contents = entry.getData()
        const destination = getStorage().bucket().file(`${storagePrefix}/${relativePath}`)
        await destination.save(contents, {
          resumable: false,
          metadata: { contentType: contentTypeFor(relativePath) },
        })
      }

      await deploymentReference.update({
        status: 'published',
        deploy_url: deployUrl,
        log: ['Deployment successful via Firebase CLI function'],
        updated_at: FieldValue.serverTimestamp(),
      })
      await siteReference.set({
        status: 'published',
        current_deployment_id: deploymentReference.id,
        deploy_url: deployUrl,
        last_deployed_at: FieldValue.serverTimestamp(),
        updated_at: FieldValue.serverTimestamp(),
      }, { merge: true })
      return sendJson(res, 200, {
        success: true,
        siteId: siteSlug,
        deploymentId: deploymentReference.id,
        url: deployUrl,
      })
    } catch (error) {
      await deploymentReference.update({
        status: 'failed',
        log: [`Deployment failed: ${error.message}`],
        updated_at: FieldValue.serverTimestamp(),
      }).catch(() => {})
      throw error
    }
  } catch (error) {
    return sendJson(res, error.statusCode || 400, { error: error.message })
  }
})

exports.githubWebhook = onRequest(async (req, res) => {
  if (setCors(req, res)) return
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' })
  try {
    const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body || {}))
    const signature = req.get('x-hub-signature-256') || ''
    const secret = process.env.GITHUB_WEBHOOK_SECRET || ''
    if (!secret) return sendJson(res, 500, { error: 'GitHub webhook secret is not configured.' })
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex')
    const actual = signature.replace(/^sha256=/, '')
    const expectedBuffer = Buffer.from(expected)
    const actualBuffer = Buffer.from(actual)
    if (expectedBuffer.length !== actualBuffer.length || !crypto.timingSafeEqual(expectedBuffer, actualBuffer)) {
      return sendJson(res, 401, { error: 'Invalid signature.' })
    }
    const payload = JSON.parse(rawBody.toString('utf8'))
    if (payload.ref !== 'refs/heads/main') return sendJson(res, 200, { message: 'Not main branch, skipping.' })
    if (!payload.repository?.full_name || !payload.after) return sendJson(res, 400, { error: 'Invalid GitHub push payload.' })
    const sites = await db.collection('sites').where('github_repo', '==', payload.repository.full_name).limit(1).get()
    if (sites.empty) return sendJson(res, 404, { error: 'Site not found.' })
    const site = sites.docs[0].data()
    const deployment = await db.collection('deployments').add({
      site_id: sites.docs[0].id,
      user_id: site.user_id,
      status: 'building',
      commit_hash: String(payload.after || '').slice(0, 7),
      log: ['Webhook received: Triggering automated build...'],
      created_at: FieldValue.serverTimestamp(),
    })
    if (!process.env.GITHUB_ACCESS_TOKEN) {
      await deployment.update({ status: 'failed', log: ['GitHub access token is not configured.'] }).catch(() => {})
      return sendJson(res, 500, { error: 'GitHub access token is not configured.' })
    }
    const githubResponse = await fetch(`https://api.github.com/repos/${payload.repository.full_name}/dispatches`, {
      method: 'POST',
      headers: {
        Authorization: `token ${process.env.GITHUB_ACCESS_TOKEN}`,
        Accept: 'application/vnd.github.v3+json',
      },
      body: JSON.stringify({
        event_type: 'deployify_build',
        client_payload: { site_id: sites.docs[0].id, deployment_id: deployment.id, slug: site.slug },
      }),
    })
    if (!githubResponse.ok) {
      await deployment.update({ status: 'failed', log: [`GitHub dispatch failed: ${githubResponse.status}`] }).catch(() => {})
      return sendJson(res, 502, { error: `GitHub dispatch failed: ${githubResponse.status}` })
    }
    await deployment.update({ status: 'queued', log: ['GitHub build dispatched.'] }).catch(() => {})
    return sendJson(res, 200, { success: true, dispatch: githubResponse.status })
  } catch (error) {
    return sendJson(res, 500, { error: error.message })
  }
})

async function deleteInChunks(documents) {
  for (let index = 0; index < documents.length; index += 400) {
    const batch = db.batch()
    documents.slice(index, index + 400).forEach((document) => batch.delete(document.ref))
    await batch.commit()
  }
}

exports.deleteAccount = onCall(async (data, context) => {
  if (!context.auth) throw new Error('Authentication required.')
  const userId = context.auth.uid
  const email = String(context.auth.token.email || '').toLowerCase()
  const siteSnapshot = await db.collection('sites').where('user_id', '==', userId).get()

  // Remove deployed files before removing the site documents that identify them.
  try {
    const bucket = getStorage().bucket()
    for (const site of siteSnapshot.docs) {
      const [files] = await bucket.getFiles({ prefix: `sites/${site.id}/` })
      await Promise.all(files.map((file) => file.delete()))
    }
  } catch (error) {
    console.error('Account storage cleanup failed:', error.message)
  }

  const documents = []
  for (const collectionName of ['sites', 'deployments', 'env_vars', 'domains', 'api_tokens', 'page_views', 'contact_messages']) {
    const snapshot = await db.collection(collectionName).where('user_id', '==', userId).get()
    documents.push(...snapshot.docs)
  }
  const ownedTeams = await db.collection('teams').where('owner_id', '==', userId).get()
  documents.push(...ownedTeams.docs)
  await deleteInChunks(documents)

  // Remove this user's membership from teams they did not own.
  if (email && context.auth.token.email_verified === true) {
    const invitedTeams = await db.collection('teams').where('member_emails', 'array-contains', email).get()
    for (const team of invitedTeams.docs) {
      if (team.data().owner_id === userId) continue
      await team.ref.update({
        members: (team.data().members || []).filter((member) => String(member.email).toLowerCase() !== email),
        member_emails: FieldValue.arrayRemove(email),
      })
    }
  }

  await getAdminAuth().deleteUser(userId)
  return { success: true }
})

async function deliverEmail({ to, subject, html, text }) {
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
    throw new Error('RESEND_API_KEY and EMAIL_FROM must be configured.')
  }
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to: [to],
      subject,
      html,
      text,
    }),
  })
  if (!response.ok) throw new Error(`Resend returned ${response.status}.`)
  return response.json().catch(() => ({}))
}

exports.inviteTeamMember = onCall(async (data, context) => {
  if (!context.auth) throw new Error('Authentication required.')
  const teamId = String(data?.teamId || '')
  const email = String(data?.email || '').trim().toLowerCase()
  const role = String(data?.role || 'Developer')
  if (!teamId || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('A valid team and email are required.')
  if (!['Admin', 'Developer', 'Viewer'].includes(role)) throw new Error('Invalid member role.')
  const reference = db.collection('teams').doc(teamId)
  const snapshot = await reference.get()
  if (!snapshot.exists || snapshot.data().owner_id !== context.auth.uid) throw new Error('Only the team owner can invite members.')
  const team = snapshot.data()
  const members = Array.isArray(team.members) ? team.members : []
  if (members.some((member) => String(member.email).toLowerCase() === email)) {
    throw new Error('This email is already a team member.')
  }
  await reference.update({
    member_emails: FieldValue.arrayUnion(email),
    members: [...members, { user_id: null, email, role, status: 'Pending' }],
    updated_at: FieldValue.serverTimestamp(),
  })

  if (process.env.RESEND_API_KEY && process.env.EMAIL_FROM && process.env.PUBLIC_APP_URL) {
    try {
      await deliverEmail({
        to: email,
        subject: `You were invited to ${team.name} on Deployify`,
        text: `Open ${process.env.PUBLIC_APP_URL}/teams to accept your invitation.`,
        html: `<p>You were invited to <strong>${escapeHtml(team.name)}</strong> on Deployify.</p><p><a href="${escapeHtml(process.env.PUBLIC_APP_URL)}/teams">Accept the invitation</a></p>`,
      })
    } catch (error) {
      console.error('Team invitation email failed:', error.message)
    }
  }
  return { success: true }
})

exports.acceptTeamInvitation = onCall(async (data, context) => {
  if (!context.auth) throw new Error('Authentication required.')
  if (context.auth.token.email_verified !== true) throw new Error('Verify your email before accepting an invitation.')
  const email = String(context.auth.token.email || '').toLowerCase()
  const teamId = String(data?.teamId || '')
  if (!email || !teamId) throw new Error('A signed-in email and team are required.')
  const reference = db.collection('teams').doc(teamId)
  const snapshot = await reference.get()
  if (!snapshot.exists || !(snapshot.data().member_emails || []).includes(email)) {
    throw new Error('Invitation not found for this email.')
  }
  let found = false
  const members = (snapshot.data().members || []).map((member) => {
    if (String(member.email).toLowerCase() !== email) return member
    found = true
    return { ...member, user_id: context.auth.uid, status: 'Active' }
  })
  if (!found) throw new Error('Invitation not found for this email.')
  await reference.update({ members, updated_at: FieldValue.serverTimestamp() })
  return { success: true }
})

exports.verifyDomain = onCall(async (data, context) => {
  if (!context.auth) throw new Error('Authentication required.')
  const domainId = String(data?.domainId || '')
  if (!domainId) throw new Error('A domain ID is required.')
  const reference = db.collection('domains').doc(domainId)
  const snapshot = await reference.get()
  if (!snapshot.exists || snapshot.data().user_id !== context.auth.uid) {
    throw new Error('Domain not found.')
  }

  const domain = snapshot.data().domain
  const expectedTarget = (process.env.DOMAIN_CNAME_TARGET || 'cname.deployify.app')
    .replace(/\.$/, '').toLowerCase()
  let records = []
  try {
    records = await dns.resolveCname(domain)
  } catch (error) {
    return { status: 'pending_verification', message: 'No CNAME record was found yet.' }
  }
  const normalizedRecords = records.map((record) => record.replace(/\.$/, '').toLowerCase())
  if (!normalizedRecords.includes(expectedTarget)) {
    return {
      status: 'pending_verification',
      message: `CNAME does not point to ${expectedTarget} yet.`,
    }
  }

  await reference.update({
    status: 'active',
    dns_verified_at: FieldValue.serverTimestamp(),
    updated_at: FieldValue.serverTimestamp(),
  })
  return { status: 'active', ssl: false, message: 'DNS verified. Configure the custom domain in Firebase Hosting to enable SSL.' }
})

exports.sendEmail = onCall(async (data, context) => {
  if (!context.auth) throw new Error('Authentication required.')
  const { to, subject, html, text } = data || {}
  if (!to || !subject) throw new Error('Recipient and subject are required.')
  await deliverEmail({ to, subject, html, text })
  return { success: true }
})

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character])
}

exports.sendContactMessage = onCall(async (data, context) => {
  const name = String(data?.name || '').trim().slice(0, 120)
  const email = String(data?.email || '').trim().slice(0, 254)
  const message = String(data?.message || '').trim().slice(0, 5000)
  if (!name || !email || !message) throw new Error('Name, email, and message are required.')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.')

  const reference = await db.collection('contact_messages').add({
    name,
    email,
    message,
    user_id: context.auth?.uid || null,
    status: 'new',
    created_at: FieldValue.serverTimestamp(),
  })

  let emailSent = false
  if (process.env.SUPPORT_EMAIL) {
    try {
      await deliverEmail({
        to: process.env.SUPPORT_EMAIL,
        subject: `Deployify contact: ${name}`,
        text: `From: ${name} <${email}>\n\n${message}`,
        html: `<p><strong>From:</strong> ${escapeHtml(name)} &lt;${escapeHtml(email)}&gt;</p><p>${escapeHtml(message).replace(/\n/g, '<br>')}</p>`,
      })
      emailSent = true
    } catch (error) {
      console.error('Contact email delivery failed:', error.message)
    }
  }
  return { success: true, id: reference.id, emailSent }
})
