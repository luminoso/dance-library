<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/drive/your-app-id

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Deploy

`scripts/deploy.sh [server|web|all]` deploys the project, `all` by default. It type-checks, builds and tests both the site and the server first, then pushes the server to Cloud Run in europe-west1 and the site to Firebase Hosting. It expects the Google account you@example.com and prompts for a gcloud or Firebase login when one is missing.
