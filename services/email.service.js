import { Resend } from "resend";

let resendClient = null;
let cachedKey = null;

const getResendClient = () => {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return null;

  if (!resendClient || cachedKey !== apiKey) {
    resendClient = new Resend(apiKey);
    cachedKey = apiKey;
  }
  return resendClient;
};

export const isResendConfigured = () => Boolean(process.env.RESEND_API_KEY?.trim());

const getFromAddress = () => {
  const from = process.env.RESEND_FROM_EMAIL?.trim();
  if (from) return from;

  if (process.env.NODE_ENV === "production") {
    return null;
  }

  return "CampusOAU <onboarding@resend.dev>";
};

/**
 * Sends an email using Resend.
 * @param {object} options - Contains 'to', 'subject', and 'html'.
 */
export const sendEmail = async ({ to, subject, html }) => {
  try {
    const resend = getResendClient();
    if (!resend) {
      console.error("❌ Resend failed: RESEND_API_KEY is not configured.");
      return { success: false, error: "RESEND_API_KEY is not configured" };
    }

    const from = getFromAddress();
    if (!from) {
      console.error(
        "❌ Resend failed: RESEND_FROM_EMAIL must be set to a verified sender domain in production."
      );
      return { success: false, error: "RESEND_FROM_EMAIL is not configured" };
    }

    const recipients = Array.isArray(to) ? to : [to];
    const { data, error } = await resend.emails.send({
      from,
      to: recipients,
      subject,
      html,
    });

    if (error) {
      console.error("❌ Resend API error:", {
        name: error.name,
        statusCode: error.statusCode,
        message: error.message,
        from,
        to: recipients,
      });
      return { success: false, error };
    }

    console.log(`✅ Email sent (id: ${data?.id}, to: ${recipients.join(", ")})`);
    return { success: true, data };
  } catch (error) {
    console.error("❌ Email service exception:", {
      message: error.message,
      statusCode: error.statusCode,
      name: error.name,
    });
    return { success: false, error: error.message };
  }
};
