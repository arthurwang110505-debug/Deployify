#!/usr/bin/env node
const axios = require('axios')
const fs = require('fs-extra')
const path = require('path')
const AdmZip = require('adm-zip')
const readline = require('readline')

const CONFIG_FILE = path.join(process.cwd(), 'deployify.json')
const AUTH_FILE = path.join(require('os').homedir(), '.deployifyrc')

async function getAuth() {
  if (process.env.DEPLOYIFY_TOKEN) {
    return {
      token: process.env.DEPLOYIFY_TOKEN,
      ...(process.env.DEPLOYIFY_API_URL ? { apiUrl: process.env.DEPLOYIFY_API_URL } : {}),
    }
  }
  if (!(await fs.pathExists(AUTH_FILE))) {
    console.error('❌ Not logged in. Run "npx deployify-cli-official login" first.')
    process.exit(1)
  }
  return fs.readJson(AUTH_FILE)
}

function askQuestion(query) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  return new Promise((resolve) => rl.question(query, (answer) => {
    rl.close()
    resolve(answer)
  }))
}

function getApiUrl(config = {}, auth = {}) {
  const apiUrl = process.env.DEPLOYIFY_API_URL || config.apiUrl || auth.apiUrl
  if (!apiUrl) {
    throw new Error('Set DEPLOYIFY_API_URL to your Firebase Functions URL, or add apiUrl to deployify.json.')
  }
  return apiUrl.replace(/\/+$/, '')
}

const cli = {
  login: async () => {
    console.log('Deployify CLI Login')
    const token = await askQuestion('Enter your API Key (inside the Deployify dashboard settings): ')
    if (!token) {
      console.log('❌ Login aborted.')
      return
    }
    const apiUrl = process.env.DEPLOYIFY_API_URL || await askQuestion('Firebase Functions URL (optional, can also be set with DEPLOYIFY_API_URL): ')
    await fs.writeJson(AUTH_FILE, { token, ...(apiUrl ? { apiUrl } : {}) }, { mode: 0o600 })
    console.log('✅ Logged in successfully!')
  },

  deploy: async (dirArg) => {
    const auth = await getAuth()
    let config

    if (!(await fs.pathExists(CONFIG_FILE))) {
      console.log('Deployify CLI 1.0.3')
      const dirName = path.basename(process.cwd())
      const setup = await askQuestion(`? Set up and deploy "${process.cwd()}"? [Y/n] `)
      if (setup.toLowerCase() === 'n') {
        console.log('Aborted.')
        return
      }

      const defaultName = dirName
      let name = await askQuestion(`? What's your project's name? (${defaultName}) `)
      name = name.trim() || defaultName
      const defaultSlug = name.toLowerCase().replace(/[^a-z0-9-]/g, '-')
      let slug = await askQuestion(`? What's your project's URL slug? (${defaultSlug}) `)
      slug = slug.trim() || defaultSlug
      const defaultDir = dirArg || 'dist'
      let dir = await askQuestion(`? In which directory is your code located? (${defaultDir}) `)
      dir = dir.trim() || defaultDir
      config = { name, slug, directory: dir }
      await fs.writeJson(CONFIG_FILE, config, { spaces: 2 })
      console.log(`✅ Linked to ${name} (created deployify.json)`)
    } else {
      config = await fs.readJson(CONFIG_FILE)
      console.log(`🔍 Inspecting project: ${config.name}...`)
    }

    const apiUrl = getApiUrl(config, auth)
    const deployDir = dirArg || config.directory || '.'
    const targetPath = path.resolve(process.cwd(), deployDir)
    if (!(await fs.pathExists(targetPath))) {
      console.error(`❌ Build directory "${deployDir}" does not exist. Did you forget to run "npm run build"?`)
      process.exit(1)
    }

    console.log('📦 Preparing files...')
    const zip = new AdmZip()
    const files = await fs.readdir(targetPath)
    for (const file of files) {
      if (file === 'node_modules' || file.startsWith('.')) continue
      const fullPath = path.join(targetPath, file)
      const stats = await fs.stat(fullPath)
      if (stats.isDirectory()) zip.addLocalFolder(fullPath, file)
      else zip.addLocalFile(fullPath)
    }
    const zipBuffer = zip.toBuffer()

    console.log('⏳ Uploading to Firebase...')
    try {
      const response = await axios.post(`${apiUrl}/deploy`, zipBuffer, {
        headers: {
          Authorization: `Bearer ${auth.token}`,
          'Content-Type': 'application/zip',
          'x-site-name': config.name,
          'x-site-slug': config.slug,
        },
      })
      if (response.data.error) throw new Error(response.data.error)
      console.log(`✅ Production: ${response.data.url || `${apiUrl}/serveSite/${encodeURIComponent(config.slug)}/index.html`}`)
    } catch (error) {
      console.error('❌ Deployment failed:', error.response?.data || error.message)
      process.exitCode = 1
    }
  },
}

const [, , cmd, ...args] = process.argv
let dirArg = null
args.forEach((argument) => {
  if (argument.startsWith('--dir=')) dirArg = argument.split('=').slice(1).join('=')
})

if (cmd === 'login') {
  cli.login().catch((error) => {
    console.error('❌ Login failed:', error.message)
    process.exitCode = 1
  })
} else if (cmd === 'deploy') {
  cli.deploy(dirArg).catch((error) => {
    console.error('❌ Deployment failed:', error.message)
    process.exitCode = 1
  })
} else {
  console.log(`
Deployify CLI v1.0.3

Usage:
  npx deployify-cli-official login                - Log in interactively
  npx deployify-cli-official deploy [--dir=dist]  - Deploy your project

Set DEPLOYIFY_API_URL to the Firebase Functions base URL before deploying.
  `)
}
