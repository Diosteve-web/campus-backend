import { Router } from "express";
import { protect } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middlware.js";
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  becomeOrganizerSchema,
} from "../vaildators/auth.validator.js";
import {
  register,
  login,
  googleLogin,
  logout,
  getCurrentUser,
  becomeOrganizer,
  sendVerificationCode,
  verifyEmailCode,
  forgotPassword,
  resetPassword,
} from "../controller/auth.controller.js";

const router = Router();

router.post("/register", validate(registerSchema), register);
router.post("/login", validate(loginSchema), login);
router.post("/google", googleLogin);
router.post("/logout", protect, logout);
router.get("/me", protect, getCurrentUser);
router.post("/become-organizer", protect, validate(becomeOrganizerSchema), becomeOrganizer);

// ⬇️ NEW ROUTES FOR EMAIL VERIFICATION
router.post("/send-verification", sendVerificationCode);
router.post("/verify-email", verifyEmailCode);
router.post("/forgot-password", validate(forgotPasswordSchema), forgotPassword);
router.post("/reset-password", validate(resetPasswordSchema), resetPassword);

export default router;