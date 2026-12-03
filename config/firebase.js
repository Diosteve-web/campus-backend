import { initializeApp, cert, getApps, getApp } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import { existsSync, readFileSync } from "fs";
import { fileURLToPath } from "url";
import path from "path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..");

const validateServiceAccount = (serviceAccount, source) => {
  if (
    !serviceAccount?.project_id ||
    !serviceAccount?.private_key ||
    !serviceAccount?.client_email
  ) {
    throw new Error(`${source} is missing required Firebase service-account fields.`);
  }

  return serviceAccount;
};

const parseServiceAccount = (value, source) => {
  let serviceAccount;
  try {
    serviceAccount = JSON.parse(value);
  } catch {
    throw new Error(`${source} must contain valid JSON.`);
  }
  return validateServiceAccount(serviceAccount, source);
};

const loadServiceAccount = () => {
  // Production secret: raw Firebase service-account JSON.
  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    console.log("🔑 Firebase: loading credentials from FIREBASE_SERVICE_ACCOUNT");
    return parseServiceAccount(
      process.env.FIREBASE_SERVICE_ACCOUNT,
      "FIREBASE_SERVICE_ACCOUNT"
    );
  }

  // Local development fallback: read ./config/firebase-service-account.json.
  const relativePath =
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH || "./config/firebase-service-account.json";
  const localPath = path.isAbsolute(relativePath)
    ? relativePath
    : path.resolve(PROJECT_ROOT, relativePath);

  if (existsSync(localPath)) {
    console.log(`🔑 Firebase: loading credentials from local file (${localPath})`);
    return parseServiceAccount(
      readFileSync(localPath, "utf8"),
      `Service account file at ${localPath}`
    );
  }

  throw new Error(
    "Missing Firebase credentials. In Render, set FIREBASE_SERVICE_ACCOUNT to the raw service-account JSON. Locally, place the credential file at ./config/firebase-service-account.json or set FIREBASE_SERVICE_ACCOUNT_PATH."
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
