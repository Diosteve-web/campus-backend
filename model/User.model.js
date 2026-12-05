import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema(
  {
    fullname: {
      type: String,
      required: [true, "Full name is required."],
      trim: true,
    },
    matricNumber: {
      type: String,
      required: [true, "Matric number is required."],
      unique: true,
      uppercase: true,
      trim: true,
    },
    email: {
      type: String,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, "Password is required."],
      minlength: 6,
      select: false,
    },
    role: {
      type: String,
      enum: ["student", "organizer", "admin"],
      default: "student",
    },
    
    // ⬇️ ADDED: Email Verification Fields
    isVerified: {
      type: Boolean,
      default: false,
    },
    verificationCode: String,
    verificationCodeExpires: Date,
    passwordResetCodeHash: { type: String, select: false },
    passwordResetCodeExpiresAt: { type: Date, select: false },
    passwordResetAttempts: { type: Number, default: 0, select: false },

    organizerProfile: {
      organizationName: { type: String, trim: true },
      description: { type: String, trim: true, maxlength: 500 },
      socialHandle: { type: String, trim: true },
      becameOrganizerAt: { type: Date },
    },
    isOrganizerVerified: { type: Boolean, default: false },
    isBanned: { type: Boolean, default: false },
    fcmTokens: [
      {
        token: { type: String, required: true },
        platform: {
          type: String,
          enum: ["web", "android", "ios", "unknown"],
          default: "unknown",
        },
      },
    ],
  },
  { timestamps: true }
);

userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.password;
  delete obj.fcmTokens;
  delete obj.verificationCode; // Hide the code from API responses
  delete obj.verificationCodeExpires;
  delete obj.passwordResetCodeHash;
  delete obj.passwordResetCodeExpiresAt;
  delete obj.passwordResetAttempts;
  return obj;
};

const User = mongoose.model("User", userSchema);
export default User;