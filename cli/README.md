# Deployify CLI 🚀

The official command-line interface for [Deployify](https://deployify-wheat.vercel.app). Deploy static websites from your terminal using the Firebase backend.

## Installation

```bash
npx deployify-cli-official <command>
```

Or install it globally:

```bash
npm install -g deployify-cli-official
```

## Configuration

Set the base URL of your deployed Firebase Functions before deploying:

```bash
export DEPLOYIFY_API_URL="https://us-central1-YOUR_PROJECT_ID.cloudfunctions.net"
```

You can instead add an `apiUrl` field to `deployify.json` or enter the URL during CLI login.

## Quick Start

### 1. Login

Authenticate your CLI with the API token created in Deployify Settings:

```bash
deployify login
```

### 2. Deploy

Prepare a `deployify.json` file interactively, then upload your build:

```bash
deployify deploy --dir=dist
```

The CLI sends a ZIP archive to the Firebase `deploy` function. The function validates the API token, extracts the archive, writes the files to Firebase Storage, and creates the site and deployment records in Firestore.

For GitHub Actions or another CI provider, authenticate with environment variables instead of an interactive login:

```bash
export DEPLOYIFY_TOKEN="your-api-token"
export DEPLOYIFY_API_URL="https://us-central1-YOUR_PROJECT_ID.cloudfunctions.net"
npx deployify-cli-official deploy --dir=dist
```

Keep `deployify.json` in the repository with the site's `name`, `slug`, and `directory`.

## Commands

| Command | Description |
| --- | --- |
| `login` | Authenticate the CLI with your personal API token. |
| `deploy [--dir=dist]` | Zip and upload a project through Firebase Functions. |

## Required Firebase setup

Deploy the Functions in `functions/`, enable Firebase Authentication and Firestore, and configure Firebase Storage. See the root `README.md` and the included `firestore.rules` and `storage.rules` files.

## License

MIT © [Deployify](https://deployify-wheat.vercel.app)
