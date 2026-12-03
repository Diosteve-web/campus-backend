import { initializeApp, cert, getApps, getApp } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import { existsSync, readFileSync } from "fs";
import { fileURLToPath } from "url";
import path from "path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..");

const loadServiceAccount = () => {
  // 1. Production (Render): Base64-encoded service-account JSON from env
  if (process.env.FIREBASE_SERVICE_ACCOUNT_BASE64) {
    console.log("🔑 Firebase: loading credentials from FIREBASE_SERVICE_ACCOUNT_BASE64");
    const decoded = Buffer.from(
      process.env.FIREBASE_SERVICE_ACCOUNT_BASE64.trim(),
      "base64"
    ).toString("utf8");
    const parsed = JSON.parse(decoded);

    if (!parsed?.project_id || !parsed?.private_key || !parsed?.client_email) {
      throw new Error("Decoded FIREBASE_SERVICE_ACCOUNT_BASE64 is missing required fields.");
    }
    return parsed;
  }

  // 2. Local development fallback: read ./config/firebase-service-account.json
  const relativePath =
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH || "./config/firebase-service-account.json";
  const localPath = path.isAbsolute(relativePath)
    ? relativePath
    : path.resolve(PROJECT_ROOT, relativePath);

  if (existsSync(localPath)) {
    console.log(`🔑 Firebase: loading credentials from local file (${localPath})`);
    const parsed = JSON.parse(readFileSync(localPath, "utf8"));

    if (!parsed?.project_id || !parsed?.private_key || !parsed?.client_email) {
      throw new Error(`Service account file at ${localPath} is missing required fields.`);
    }
    return parsed;
  }

  throw new Error(
    "Missing Firebase credentials. Set FIREBASE_SERVICE_ACCOUNT_BASE64 in production or place ./config/firebase-service-account.json for local development."
  );
};

let app;

try {
  if (getApps().length > 0) {
    app = getApp();
  } else {
    const serviceAccount = loadServiceAccount();
    const projectId = process.env.FIREBASE_PROJECT_ID || serviceAccount.project_id;

    app = initializeApp({
      credential: cert(serviceAccount),
      projectId,
    });
  }

  console.log(`✅ Firebase initialized (projectId: ${getApp().options.projectId})`);
} catch (error) {
  console.error(`❌ Firebase initialization failed: ${error.message}`);
  process.exit(1);
}

export const firebaseApp = app;
export const getFirebaseProjectId = () => getApp().options.projectId || null;
export const getMessagingClient = () => getMessaging(app);
export const messaging = getMessagingClient();
