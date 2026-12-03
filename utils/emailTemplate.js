import { getPrimaryClientOrigin } from "../config/cors.js";

// 1. FORGOT PASSWORD TEMPLATE
export const forgotPasswordTemplate = (resetLink) => {
  return `
    <div style="font-family: Arial, sans-serif; background-color: #f8fafc; padding: 20px;">
      <div style="max-width: 500px; margin: 0 auto; background: #ffffff; border-radius: 10px; padding: 30px; text-align: center;">
        <h1 style="color: #1e3a8a;">CampusOAU</h1>
        <h2 style="color: #0f172a;">Password Reset</h2>
        <p style="color: #475569;">You requested to reset your password. Click the button below to set a new one.</p>
        
        <a href="${resetLink}" style="display: inline-block; padding: 12px 24px; margin: 20px 0; background-color: #d97706; color: #ffffff; text-decoration: none; border-radius: 5px; font-weight: bold;">
          Reset Password
        </a>
        
        <p style="color: #94a3b8; font-size: 12px; margin-top: 30px;">
          If you didn't request this, please ignore this email. The link expires in 1 hour.
        </p>
      </div>
    </div>
  `;
};

// 2. VERIFICATION CODE (OTP) TEMPLATE
export const verifyCodeTemplate = (code) => {
  return `
    <div style="font-family: Arial, sans-serif; background-color: #f8fafc; padding: 20px;">
      <div style="max-width: 500px; margin: 0 auto; background: #ffffff; border-radius: 10px; padding: 30px; text-align: center;">
        <h1 style="color: #1e3a8a;">CampusOAU</h1>
        <h2 style="color: #0f172a;">Verify Your Email</h2>
        <p style="color: #475569;">Your verification code is:</p>
        
        <h1 style="color: #d97706; font-size: 40px; letter-spacing: 5px; margin: 20px 0;">
          ${code}
        </h1>
        
        <p style="color: #94a3b8; font-size: 12px; margin-top: 30px;">
          This code expires in 10 minutes. Do not share it with anyone.
        </p>
      </div>
    </div>
  `;
};

// utils/emailTemplates.js

export const welcomeTemplate = (fullname) => {
  // Get just their first name for a personal touch
  const firstName = fullname.split(" ")[0];

  return `
    <div style="font-family: Arial, sans-serif; background-color: #f8fafc; padding: 20px;">
      <div style="max-width: 500px; margin: 0 auto; background: #ffffff; border-radius: 10px; padding: 30px; text-align: center;">
        
        <!-- Logo / Header -->
        <h1 style="color: #1e3a8a; margin-bottom: 20px;">CampusOAU</h1>
        
        <!-- Main Message -->
        <h2 style="color: #0f172a;">Welcome to CampusOAU, ${firstName}! 🎉</h2>
        <p style="color: #475569; line-height: 1.6;">
          We're thrilled to have you on board. You can now browse events, register for tickets, and never miss out on what's happening around Obafemi Awolowo University.
        </p>
        
        <!-- Call to Action -->
        <a href="${getPrimaryClientOrigin() || "#"}" style="display: inline-block; padding: 12px 24px; margin: 20px 0; background-color: #d97706; color: #ffffff; text-decoration: none; border-radius: 5px; font-weight: bold;">
          Explore Events
        </a>
        
        <!-- Footer -->
        <p style="color: #94a3b8; font-size: 12px; margin-top: 30px; border-top: 1px solid #e2e8f0; padding-top: 20px;">
          If you have any questions, just reply to this email. We're always happy to help.
        </p>
      </div>
    </div>
  `;
};