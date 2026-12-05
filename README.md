## Firebase FCM

- The service account and `FIREBASE_PROJECT_ID` must both belong to `event-63391`.
- For local development, put the Firebase Admin JSON file at `config/firebase-service-account.json`. The ignored `.env` should set `FIREBASE_SERVICE_ACCOUNT_PATH=./config/firebase-service-account.json` and `FIREBASE_PROJECT_ID=event-63391`. Start the backend from `campus-backend` with `npm run dev`. The credential file is ignored by Git; never commit it.
- For Render, open the backend Web Service's **Environment** settings and add `FIREBASE_SERVICE_ACCOUNT` with the complete raw JSON from the Firebase Admin service-account file, plus `FIREBASE_PROJECT_ID=event-63391`. The value must be the JSON contents, not a local file path. Save and redeploy. Do not put credential contents in `.env.example`, source code, or chat.
- Never use or commit `firebase-base64.txt`; revoke any service-account key that was committed or shared, then create a replacement.
- `services/notification.service.js` sends FCM pushes through the client initialized in `config/firebase.js`, so both credential sources are handled automatically.
- The service account needs permission to send Firebase Cloud Messaging messages.
- The backend reads FCM registration tokens from each user's `fcmTokens` array. The mobile app or web dashboard must register its token with `POST /api/notifications/register-token`.

## Event review and dashboard AI

- Organizers create events with `approvalStatus: "pending"`; those events are not published until an admin approves them. Admin-created events are published immediately unless `saveDraft: true` is sent.
- An organizer edit returns the event to pending review and hides it from the public directory until it is approved again. Existing events without an `approvalStatus` remain compatible: published events are treated as approved and unpublished events as drafts.
- Admin event review uses `GET /api/admin/events?status=pending` and `PATCH /api/admin/events/:id/review` with `{ "action": "approve" }` or `{ "action": "reject", "note": "..." }`.
- Admins can verify an organizer separately from verifying their email with `PATCH /api/admin/users/:id/verify` and `{ "verified": true }`. Organizer verification does not alter email verification or login access.
- `POST /api/ai/rag` is available to organizers and admins. It retrieves current events and venue data from MongoDB before asking the model to answer. Organizers receive only their own event records; admins receive dashboard-wide event and organizer summaries.
- `POST /api/ai/describe` generates an event description from the organizer's supplied title and notes. Both AI routes require `OPENAI_API_KEY` and use `OPENAI_MODEL` when configured.
