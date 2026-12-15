# Rhythm — Personal Productivity

Rhythm is a responsive React app for tasks, habits, goals, points, analytics, notifications, and account data management.

## Run locally

```powershell
npm.cmd install
npm.cmd run dev
```

Build the static production app:

```powershell
npm.cmd run build
npm.cmd run preview
```

## Data modes

Without Firebase environment variables, the app stays in local demo mode and uses `localStorage`.

When Firebase is configured, email/password authentication is required and each signed-in user reads and writes a private `users/{uid}` document.

### Firebase setup

1. Create a Firebase project and register a Web app.
2. Enable **Authentication > Sign-in method > Email/Password**.
3. Create a Firestore database.
4. Copy [.env.example](.env.example) to `.env.local`.
5. Fill the four `VITE_FIREBASE_*` values from the Firebase Web app configuration.
6. Deploy [firestore.rules](firestore.rules) to the project.
7. Restart `npm.cmd run dev`.
8. Create an account.
9. Choose either:
   - Start with an empty workspace, or
   - Import this browser's existing local state.

Example environment file:

```dotenv
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project
VITE_FIREBASE_APP_ID=...
VITE_USE_FIREBASE_EMULATORS=false
```

Do not put service-account private keys in the frontend. Firebase Web configuration values identify the project; access control must come from Authentication and Firestore rules.

## Implementation decisions

- Initial timezone: `Asia/Kolkata`
- Backdating grace period: 48 hours, configurable
- Maximum task repetitions: 1 by default
- Daily pending summary: 8:00 PM local time
- Habit milestone bonuses default to 5 / 10 / 20 points and are configurable per habit
- Broken-streak penalty: 50% of associated milestone bonus
- Task and milestone points are stored as append-only ledger entries
- Notification read and dismissed states remain separate from notification history
- Hard reset deletes local app data but does not affect an authentication account

## Current Firebase structure

The first integration phase stores one backward-compatible state object:

```text
users/{uid}
  schemaVersion
  state
  updatedAt
```

Rules restrict this document to its authenticated owner.

## Temporary security limitation

The current phase permits the authenticated browser to save the full state document. Therefore points and milestone bonuses are client-controlled and are suitable for personal/demo sync only. Before multi-user or competitive use, migrate point awards, reversal validation, milestone rewards, and hard reset to trusted Callable Cloud Functions, then deny direct client writes to those records.

## Firebase and cost notes

Firebase Authentication and Firestore can fit free-tier usage for a small personal app, but quotas and billing requirements can change. Confirm current Spark-plan limits in your Firebase console. Push messaging is optional and has not been enabled. Scheduled Cloud Functions and some deployment plans may require Blaze billing; this integration does not enable them.

## Deploy to Firebase Hosting

The repository is already configured for project `rhythm-e22e4`.

```powershell
npm.cmd run build
npx firebase-tools login
npx firebase-tools deploy --only hosting,firestore:rules
```

For a Hosting-only update:

```powershell
npm.cmd run build
npx firebase-tools deploy --only hosting
```

Firebase prints the production Hosting URL after deployment. Add that domain under **Authentication → Settings → Authorized domains** if it is not already present.

## PWA and offline behavior

The production build is installable as a PWA. The service worker precaches the app shell, while Firebase Auth and Firestore use their IndexedDB-backed state and queued-write behavior.

- First sign-in and account creation require internet access.
- Once loaded, signed-in users can continue editing while offline.
- Firebase queues pending writes and synchronizes them after reconnecting.
- `localStorage` remains a demo/migration cache, not the cloud source of truth.
- Updates download in the background. The app shows **Update now** and only reloads after the user confirms.
- Browsers expose installation differently. Android/desktop Chromium browsers show the in-app install action; iPhone users use Safari → Share → Add to Home Screen.

The current Firestore workspace is still one `users/{uid}` document. For multi-device conflict resistance, future work should split it into granular collections rather than overwriting the full state document.
