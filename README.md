## Firebase FCM

- Set `FIREBASE_PROJECT_ID` to `event-63391`.
- For local development, place your service-account file at `config/firebase-service-account.json` (or set `FIREBASE_SERVICE_ACCOUNT_PATH` to its path). This file is ignored by Git; never commit it.
- For Render, Railway, or VPS deployment, configure either `FIREBASE_SERVICE_ACCOUNT` with the raw JSON string or `FIREBASE_SERVICE_ACCOUNT_BASE64` with base64-encoded JSON in the host's secret environment settings. `FIREBASE_SERVICE_ACCOUNT` takes precedence if both are set. Do not put credential contents in `.env.example`, source code, or chat.
- `services/notification.service.js` sends FCM pushes through the client initialized in `config/firebase.js`, so both credential sources are handled automatically.
- The service account needs permission to send Firebase Cloud Messaging messages.
- The backend reads FCM registration tokens from each user's `fcmTokens` array. The mobile app or web dashboard must register its token with `POST /api/notifications/register-token`.
