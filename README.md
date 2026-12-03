## Firebase FCM

- Set `FIREBASE_PROJECT_ID` to `event-63391`.
- For local development, place your service-account file at `config/firebase-service-account.json` (or set `FIREBASE_SERVICE_ACCOUNT_PATH` to its path). This file is ignored by Git; never commit it.
- For Render, Railway, or VPS deployment, set `FIREBASE_SERVICE_ACCOUNT` to the raw JSON string in the host's secret environment settings. Do not put its contents in `.env.example` or source code. When set, it takes precedence over the local file.
- `services/notification.service.js` sends FCM pushes through the client initialized in `config/firebase.js`, so both credential sources are handled automatically.
- The service account needs permission to send Firebase Cloud Messaging messages.
- The backend reads FCM registration tokens from each user's `fcmTokens` array. The mobile app or web dashboard must register its token with `POST /api/notifications/register-token`.
