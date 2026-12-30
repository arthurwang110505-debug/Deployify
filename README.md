<p align="center">
  <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-18.2-blue?logo=react" alt="React" /></a>
  <a href="https://vitejs.dev/"><img src="https://img.shields.io/badge/Vite-5.0-purple?logo=vite" alt="Vite" /></a>
  <a href="https://firebase.google.com/"><img src="https://img.shields.io/badge/Firebase-Authentication%20%7C%20Firestore%20%7C%20Storage-ffca28?logo=firebase" alt="Firebase" /></a>
  <a href="https://www.npmjs.com/package/deployify-cli-official"><img src="https://img.shields.io/npm/v/deployify-cli-official?logo=npm" alt="npm version" /></a>
</p>

<h1 align="center">Deployify</h1>

<p align="center"><strong>Deploy static sites from your dashboard or terminal.</strong></p>

Deployify is a React + Vite application backed by Firebase Authentication, Cloud Firestore, Firebase Storage, and Firebase Functions. It includes project management, ZIP/folder deployment, deployment history, analytics, API tokens, and a CLI.

## Features

- Email, Google, and GitHub authentication with Firebase Auth
- Firestore collections for sites, deployments, environment variables, domains, API tokens, page views, teams, and contact messages
- Firebase Storage with immutable deployment prefixes for version rollback and public site files
- Firebase Functions for site serving, analytics tracking, CLI deployments, GitHub webhooks, DNS verification, team invitations, and email
- Responsive dashboard, domains, organizations, and public marketing pages
- CLI deployment through `npx deployify-cli-official`

## Local development

```bash
npm install
npm run dev
```

Set the Firebase web configuration in `.env.local` (do not commit it):

```bash
VITE_FIREBASE_API_KEY=your-web-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project-id.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
VITE_FIREBASE_APP_ID=your-app-id
VITE_FIREBASE_MEASUREMENT_ID=your-measurement-id
VITE_DOMAIN_CNAME_TARGET=cname.deployify.app

# Optional when Functions use another region or a custom hostname
VITE_FIREBASE_FUNCTIONS_REGION=us-central1
VITE_FIREBASE_FUNCTIONS_URL=https://us-central1-your-project-id.cloudfunctions.net
```

`VITE_FIREBASE_STORAGE_BUCKET` can be omitted for projects using the traditional `<project-id>.appspot.com` default. Set it explicitly if your project uses a different bucket, including a `.firebasestorage.app` bucket.

## Firebase setup

1. Create a Firebase web app and enable Email/Password, Google, and GitHub providers in Authentication. Add `deployify-wheat.vercel.app` and any custom preview domains under Authentication → Settings → Authorized domains so OAuth and password-reset links work.
2. Create a Firestore database and Firebase Storage bucket.
3. Add the included `firestore.rules` and `storage.rules` to the project. The rules restrict user data to its owner and make deployed site files publicly readable.
4. Deploy the Functions in `functions/` and the rules with the Firebase CLI:

   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use YOUR_PROJECT_ID
   firebase deploy --only firestore:rules,firestore:indexes,storage,functions
   ```

5. Configure the Functions environment:
   - `FIREBASE_STORAGE_BUCKET` if it differs from the default bucket
   - `PUBLIC_FUNCTIONS_URL` if the public Functions hostname differs from the request host
   - `GITHUB_WEBHOOK_SECRET` and `GITHUB_ACCESS_TOKEN` for GitHub webhooks
   - `RESEND_API_KEY` and `EMAIL_FROM` for email delivery; `SUPPORT_EMAIL` enables contact-form delivery
   - `PUBLIC_APP_URL` for team-invitation links
   - `DOMAIN_CNAME_TARGET` for DNS verification (keep it in sync with `VITE_DOMAIN_CNAME_TARGET`)

Copy `.env.example` and `functions/.env.example` as starting points; never commit real values. The frontend derives the default Functions URL from `VITE_FIREBASE_PROJECT_ID` and `VITE_FIREBASE_FUNCTIONS_REGION`. Set `VITE_FIREBASE_FUNCTIONS_URL` when using a custom Functions hostname.

Custom domains are recorded and DNS-checked by Firebase Functions. To route a custom hostname and issue its certificate, configure that hostname as a Firebase Hosting custom domain as well; deploying Functions alone does not provision SSL.

## CLI

```bash
export DEPLOYIFY_API_URL="https://us-central1-YOUR_PROJECT_ID.cloudfunctions.net"
npx deployify-cli-official login
npx deployify-cli-official deploy --dir=dist
```

The CLI stores your API token in `~/.deployifyrc`. For CI, set `DEPLOYIFY_TOKEN` and `DEPLOYIFY_API_URL` instead of logging in interactively. See `cli/README.md` for details.

## Production build

```bash
npm run build
npm run preview
```

The Vercel deployment uses the same `VITE_FIREBASE_*` variables. After changing environment variables, create a new deployment so Vite embeds the updated values.
