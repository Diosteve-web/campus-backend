import { getMessagingClient } from "../config/firebase.js";
import User from "../model/User.model.js";

// config/firebase.js initialises Firebase Admin from either the raw JSON in
// FIREBASE_SERVICE_ACCOUNT or a local service-account file. This service uses
// that client, so both credential sources work without any extra setup here.
const messaging = () => getMessagingClient();

const INVALID_TOKEN_CODES = new Set([
  "messaging/invalid-registration-token",
  "messaging/registration-token-not-registered",
]);

const stringifyData = (data = {}) =>
  Object.fromEntries(
    Object.entries(data)
      .filter(([, value]) => value !== undefined && value !== null)
      .map(([key, value]) => [key, String(value)])
  );

const chunk = (items, size) => {
  const chunks = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
};

/**
 * Send an FCM push to registration tokens.
 * @param {string[]} tokens FCM registration tokens
 * @param {{ title: string, body: string, data?: object }} payload
 * @returns {Promise<{ sent: number, failed: number, invalidTokens: string[] }>}
 */
export const sendFcmPush = async (tokens, { title, body, data = {} }) => {
  const uniqueTokens = [...new Set((tokens || []).filter(Boolean))];
  if (!uniqueTokens.length) return { sent: 0, failed: 0, invalidTokens: [] };

  const responses = await Promise.all(
    chunk(uniqueTokens, 500).map((batch) =>
      messaging().sendEachForMulticast({
        tokens: batch,
        notification: { title, body },
        data: stringifyData(data),
      })
    )
  );

  const invalidTokens = [];
  responses.forEach((response, batchIndex) => {
    response.responses.forEach((result, index) => {
      if (!result.success && INVALID_TOKEN_CODES.has(result.error?.code)) {
        invalidTokens.push(uniqueTokens[batchIndex * 500 + index]);
      }
    });
  });

  const sent = responses.reduce((total, r) => total + r.successCount, 0);
  const failed = responses.reduce((total, r) => total + r.failureCount, 0);
  console.log(`✅ Push: ${sent} sent, ${failed} failed`);

  return { sent, failed, invalidTokens };
};

/**
 * Send a push to every registered device of a user (optionally one platform).
 */
export const sendPushToUser = async (
  userId,
  { title, body, data = {} },
  platform = null
) => {
  try {
    const user = await User.findById(userId);
    if (!user?.fcmTokens?.length) return { sent: 0 };

    const entries = platform
      ? user.fcmTokens.filter((entry) => entry.platform === platform)
      : user.fcmTokens;

    const { sent, failed, invalidTokens } = await sendFcmPush(
      entries.map((entry) => entry.token),
      { title, body, data }
    );

    if (invalidTokens.length) {
      user.fcmTokens = user.fcmTokens.filter(
        (entry) => !invalidTokens.includes(entry.token)
      );
      await user.save();
    }

    return { sent, failed };
  } catch (error) {
    console.error("Push notification failed:", error);
    return { sent: 0, error: error.message };
  }
};

/**
 * Send a push to multiple users in one batched DB query + FCM multicast.
 */
export const sendPushToUsers = async (
  userIds,
  { title, body, data = {} },
  platform = null
) => {
  try {
    const uniqueUserIds = [...new Set((userIds || []).map(String).filter(Boolean))];
    if (!uniqueUserIds.length) return { sent: 0, failed: 0 };

    const users = await User.find({ _id: { $in: uniqueUserIds } })
      .select("fcmTokens")
      .lean();

    const tokens = [];
    for (const user of users) {
      for (const entry of user.fcmTokens || []) {
        if (!platform || entry.platform === platform) {
          tokens.push(entry.token);
        }
      }
    }

    const { sent, failed, invalidTokens } = await sendFcmPush(tokens, {
      title,
      body,
      data,
    });

    if (invalidTokens.length) {
      await User.updateMany(
        { _id: { $in: uniqueUserIds } },
        { $pull: { fcmTokens: { token: { $in: invalidTokens } } } }
      );
    }

    return { sent, failed };
  } catch (error) {
    console.error("Batch push notification failed:", error);
    return { sent: 0, failed: 0, error: error.message };
  }
};

/** Send a push to an FCM topic. */
export const sendPushToTopic = async (topic, { title, body, data = {} }) =>
  messaging().send({
    topic,
    notification: { title, body },
    data: stringifyData(data),
  });
