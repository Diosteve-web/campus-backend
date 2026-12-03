import bcrypt from "bcryptjs";
import { createHash, randomBytes, randomInt, timingSafeEqual } from "crypto";
import { getAuth } from "firebase-admin/auth";
import User from "../model/User.model.js";
import { generateToken, attachTokenCookie, clearTokenCookie } from "../config/jwt.js";
import { firebaseApp } from "../config/firebase.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { sendEmail } from "../services/email.service.js";
import { sendPushToUser } from "../services/notification.service.js";
import { getPrimaryClientOrigin } from "../config/cors.js";

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const welcomeEmailTemplate = (fullname) => {
  const firstName = fullname?.trim().split(/\s+/)[0] || "there";
  const safeFirstName = escapeHtml(firstName);

  return `
<!doctype html>
<html>
  <body style="margin:0;background:#f4f7fb;font-family:Arial,sans-serif;color:#17233c;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="background:#17233c;padding:28px;text-align:center;">
                <div style="color:#ffffff;font-size:24px;font-weight:bold;">CampusOAU</div>
              </td>
            </tr>
            <tr>
              <td style="padding:40px 36px;">
                <h1 style="margin:0 0 16px;font-size:28px;color:#17233c;">Welcome, ${safeFirstName}! 🎉</h1>
                <p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#4b5568;">Your CampusOAU account is ready.</p>
                <p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:#4b5568;">Discover upcoming events, register for activities you are interested in, and stay connected with your campus community.</p>
                <a href="${getPrimaryClientOrigin() || "#"}" style="display:inline-block;padding:14px 24px;border-radius:8px;background:#17233c;color:#ffffff;text-decoration:none;font-weight:bold;">Explore CampusOAU</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
};

// ─── 1. REGISTER ─────────────────────────────────────────────────────────────
export const register = asyncHandler(async (req, res) => {
  const { fullname, matricNumber, email, password } = req.body;

  const existingMatric = await User.findOne({ matricNumber });
  if (existingMatric) throw new ApiError(409, "A user with this matric number already exists.");

  if (email) {
    const existingEmail = await User.findOne({ email });
    if (existingEmail) throw new ApiError(409, "A user with this email already exists.");
  }

  // Generate a 6-digit verification code right away
  const code = String(randomInt(100000, 1000000));

  const user = await User.create({ 
    fullname, 
    matricNumber, 
    email, 
    password,
    verificationCode: code,
    verificationCodeExpires: Date.now() + 10 * 60 * 1000 // 10 mins
  });

  const token = generateToken(user._id);
  attachTokenCookie(res, token);

  // Keep the new account recoverable if the verification email cannot be sent.
  if (user.email) {
    const emailResult = await sendEmail({
      to: user.email,
      subject: "Verify your CampusOAU Account",
      html: `<h2>Your Verification Code</h2><p>Enter this code in the app: <strong>${code}</strong></p><p>It expires in 10 minutes.</p>`,
    });
    if (!emailResult.success) {
      await user.deleteOne();
      throw new ApiError(503, "We could not send your verification email. Please try again later.");
    }
  }

  res.status(201).json({
    success: true,
    message: "Account created. Please check your email for the verification code.",
    data: { user: user.toSafeObject(), token },
  });
});

// ─── 2. SEND VERIFICATION CODE (Resend) ──────────────────────────────────────
export const sendVerificationCode = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email });
  if (!user) throw new ApiError(404, "User not found.");
  if (user.isVerified) throw new ApiError(400, "Email is already verified.");

  const code = String(randomInt(100000, 1000000));
  user.verificationCode = code;
  user.verificationCodeExpires = Date.now() + 10 * 60 * 1000;
  await user.save({ validateBeforeSave: false });

  const emailResult = await sendEmail({
    to: user.email,
    subject: "Your CampusOAU Verification Code",
    html: `<h2>Your Verification Code</h2><p>Enter this code in the app: <strong>${code}</strong></p><p>It expires in 10 minutes.</p>`,
  });
  if (!emailResult.success) {
    throw new ApiError(503, "We could not send your verification email. Please try again later.");
  }

  res.status(200).json({ success: true, message: "Verification code sent." });
});

// ─── 3. VERIFY EMAIL ─────────────────────────────────────────────────────────
export const verifyEmailCode = asyncHandler(async (req, res) => {
  const { email, code } = req.body;
  const user = await User.findOne({ email });
  if (!user) throw new ApiError(404, "User not found.");

  if (user.verificationCode !== code) {
    throw new ApiError(400, "Invalid verification code.");
  }
  if (user.verificationCodeExpires < Date.now()) {
    throw new ApiError(400, "Verification code expired.");
  }

  user.isVerified = true;
  user.verificationCode = undefined;
  user.verificationCodeExpires = undefined;
  await user.save();

  // Send welcome email now that they are verified!
  sendEmail({
    to: user.email,
    subject: "Welcome to CampusOAU! 🎉",
    html: welcomeEmailTemplate(user.fullname),
  }).catch(err => console.error("Email failed:", err));

  res.status(200).json({ success: true, message: "Email verified! Welcome to CampusOAU." });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const email = req.body.email.trim().toLowerCase();
  const user = await User.findOne({ email, isBanned: false });

  if (user) {
    const code = String(randomInt(100000, 1000000));
    user.passwordResetCodeHash = createHash("sha256").update(code).digest("hex");
    user.passwordResetCodeExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
    user.passwordResetAttempts = 0;
    await user.save({ validateBeforeSave: false });

    const result = await sendEmail({
      to: email,
      subject: "Reset your CampusOAU password",
      html: `<div style="font-family:Arial,sans-serif;background:#f4f7fb;padding:32px;color:#17233c"><div style="max-width:520px;margin:auto;background:#fff;border-radius:16px;padding:36px"><h1 style="margin-top:0">CampusOAU</h1><h2>Password reset code</h2><p>Enter this code to reset your password:</p><p style="font-size:32px;font-weight:bold;letter-spacing:8px;color:#4338ca">${code}</p><p>This code expires in 10 minutes. If you did not request a reset, you can ignore this email.</p></div></div>`,
    });
    if (!result.success) {
      console.error("Password reset email could not be delivered.");
      user.passwordResetCodeHash = undefined;
      user.passwordResetCodeExpiresAt = undefined;
      user.passwordResetAttempts = 0;
      await user.save({ validateBeforeSave: false });
    }
  }

  res.status(200).json({
    success: true,
    message: "If an account exists for that email, a password reset code has been sent.",
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const email = req.body.email.trim().toLowerCase();
  const user = await User.findOne({ email, isBanned: false }).select(
    "+passwordResetCodeHash +passwordResetCodeExpiresAt +passwordResetAttempts"
  );
  const suppliedHash = createHash("sha256").update(req.body.code).digest();
  const storedHash = user?.passwordResetCodeHash
    ? Buffer.from(user.passwordResetCodeHash, "hex")
    : null;
  const validCode =
    storedHash?.length === suppliedHash.length &&
    timingSafeEqual(storedHash, suppliedHash);

  if (
    !user ||
    !user.passwordResetCodeExpiresAt ||
    user.passwordResetCodeExpiresAt.getTime() <= Date.now() ||
    user.passwordResetAttempts >= 5
  ) {
    throw new ApiError(400, "The reset code is invalid or has expired.");
  }

  if (!validCode) {
    await User.updateOne(
      {
        _id: user._id,
        passwordResetCodeHash: user.passwordResetCodeHash,
        passwordResetAttempts: { $lt: 5 },
      },
      { $inc: { passwordResetAttempts: 1 } }
    );
    throw new ApiError(400, "The reset code is invalid or has expired.");
  }

  if (!req.body.password) {
    res.status(200).json({ success: true, message: "Reset code verified." });
    return;
  }

  const passwordHash = await bcrypt.hash(req.body.password, 12);
  const updated = await User.updateOne(
    {
      _id: user._id,
      passwordResetCodeHash: user.passwordResetCodeHash,
      passwordResetCodeExpiresAt: { $gt: new Date() },
      passwordResetAttempts: { $lt: 5 },
    },
    {
      $set: { password: passwordHash },
      $unset: {
        passwordResetCodeHash: "",
        passwordResetCodeExpiresAt: "",
        passwordResetAttempts: "",
      },
    }
  );
  if (!updated.modifiedCount) {
    throw new ApiError(400, "The reset code is invalid or has expired.");
  }

  res.status(200).json({
    success: true,
    message: "Password reset successfully. You can now sign in.",
  });
});

// ─── 4. LOGIN ────────────────────────────────────────────────────────────────
export const login = asyncHandler(async (req, res) => {
  const { identifier, password } = req.body;

  const isEmail = /^\S+@\S+\.\S+$/.test(identifier);
  const query = isEmail
    ? { email: identifier.toLowerCase() }
    : { matricNumber: identifier.toUpperCase() };

  const user = await User.findOne(query).select("+password");
  if (!user) throw new ApiError(401, "Invalid credentials.");

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) throw new ApiError(401, "Invalid credentials.");

  if (user.isBanned) throw new ApiError(403, "Your account has been banned.");

  // ⬇️ BLOCK LOGIN IF NOT VERIFIED
  if (!user.isVerified && user.email) {
    throw new ApiError(403, "Please verify your email address first. Check your inbox for the code.");
  }

  const token = generateToken(user._id);
  attachTokenCookie(res, token);

  void sendPushToUser(user._id, {
    title: "Welcome back!",
    body: `You're signed in to CampusOAU, ${user.fullname.split(" ")[0]}.`,
    data: { type: "login", userId: String(user._id) },
  });

  res.status(200).json({
    success: true,
    message: "Logged in successfully.",
    data: { user: user.toSafeObject(), token },
  });
});

export const googleLogin = asyncHandler(async (req, res) => {
  const { token } = req.body || {};
  if (typeof token !== "string" || !token.trim()) {
    throw new ApiError(400, "A Firebase ID token is required.");
  }

  let decodedToken;
  try {
    decodedToken = await getAuth(firebaseApp).verifyIdToken(token);
  } catch (error) {
    if (error.code?.startsWith("auth/")) {
      throw new ApiError(401, "Invalid or expired Google sign-in token.");
    }
    throw error;
  }

  const email = decodedToken.email?.trim().toLowerCase();
  if (
    decodedToken.firebase?.sign_in_provider !== "google.com" ||
    !decodedToken.email_verified ||
    !email
  ) {
    throw new ApiError(401, "A verified Google account is required.");
  }

  let user = await User.findOne({ email });
  let created = false;

  if (!user) {
    const matricSuffix = createHash("sha256")
      .update(decodedToken.uid)
      .digest("hex")
      .slice(0, 32);
    const fullname = decodedToken.name?.trim() || email.split("@")[0];

    try {
      user = await User.create({
        fullname,
        email,
        password: randomBytes(32).toString("hex"),
        matricNumber: `GOOGLE-${matricSuffix}`,
        role: "student",
        isVerified: true,
      });
      created = true;
    } catch (error) {
      if (error.code !== 11000) throw error;
      user = await User.findOne({ email });
      if (!user) throw error;
    }
  }

  if (user.isBanned) throw new ApiError(403, "Your account has been banned.");

  if (created && user.email) {
    sendEmail({
      to: user.email,
      subject: "Welcome to CampusOAU! 🎉",
      html: welcomeEmailTemplate(user.fullname),
    }).catch((error) => console.error("Email failed:", error));
  }

  const jwtToken = generateToken(user._id);
  attachTokenCookie(res, jwtToken);

  void sendPushToUser(user._id, {
    title: "Welcome back!",
    body: `You're signed in to CampusOAU, ${user.fullname.split(" ")[0]}.`,
    data: { type: "login", userId: String(user._id) },
  });

  res.status(200).json({
    success: true,
    message: "Logged in with Google successfully.",
    data: { user: user.toSafeObject(), token: jwtToken },
  });
});

export const logout = (_req, res) => {
  clearTokenCookie(res);
  res.status(200).json({ success: true, message: "Logged out successfully." });
};

export const getCurrentUser = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: { user: req.user.toSafeObject() },
  });
});

export const becomeOrganizer = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) throw new ApiError(404, "User not found.");

  if (user.role === "organizer" || user.role === "admin") {
    throw new ApiError(400, "You are already an organizer.");
  }

  const { organizationName, description, socialHandle } = req.body;

  user.role = "organizer";
  user.organizerProfile = {
    organizationName: organizationName || "Individual",
    description: description || "",
    socialHandle: socialHandle || "",
    becameOrganizerAt: new Date(),
  };

  await user.save();

  res.status(200).json({
    success: true,
    message: "🎉 You are now an organizer. You can start creating events!",
    data: { user: user.toSafeObject() },
  });
});