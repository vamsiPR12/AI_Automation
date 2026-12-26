import { Router } from "express";
import { registerUser, loginUser, createAndSendVerificationCode, verifyUserEmail, completeBusinessOnboarding } from "../services/auth.service.js";
import { authenticateToken, type AuthenticatedRequest } from "../middleware/auth.middleware.js";
import { prisma } from "../lib/prisma.js";

const router = Router();

router.post("/register", async (req, res) => {
  try {
    const { fullName, businessName, email, phone, password } = req.body;
    if (!fullName || !businessName || !email || !password) {
      return res.status(400).json({ success: false, message: "Required fields are missing" });
    }
    if (
      typeof fullName !== "string" || typeof businessName !== "string" ||
      typeof email !== "string" || typeof password !== "string" ||
      (phone !== undefined && typeof phone !== "string")
    ) {
      return res.status(400).json({ success: false, message: "Invalid input types" });
    }
    if (password.length < 8) {
      return res.status(400).json({ success: false, message: "Password must contain at least 8 characters" });
    }

    const session = await registerUser({ fullName, businessName, email, phone: phone ?? "", password });
    let verificationEmailSent = true;
    try {
      await createAndSendVerificationCode(session.user.id);
    } catch (emailError) {
      verificationEmailSent = false;
      console.error("Verification email could not be sent:", emailError);
    }

    return res.status(201).json({
      success: true,
      data: session,
      message: verificationEmailSent
        ? "Account created. A verification code has been sent to your email."
        : "Account created, but the verification email could not be sent. Configure the email service and use Resend code.",
      verificationEmailSent,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Registration failed";
    if (message === "Email is already registered") {
      return res.status(409).json({ success: false, message });
    }
    console.error("Registration error:", error);
    return res.status(500).json({ success: false, message: "Registration failed" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
      return res.status(400).json({ success: false, message: "Email and password are required" });
    }
    const session = await loginUser({ email, password });
    return res.status(200).json({ success: true, data: session });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Login failed";
    if (message === "Invalid email or password") {
      return res.status(401).json({ success: false, message });
    }
    console.error("Login error:", error);
    return res.status(500).json({ success: false, message: "Login failed" });
  }
});

router.post("/verify-email", authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const { code } = req.body;
    if (typeof code !== "string" || !/^\d{6}$/.test(code)) {
      return res.status(400).json({ success: false, message: "Enter a valid 6-digit verification code." });
    }
    const session = await verifyUserEmail(req.user!.userId, code);
    return res.status(200).json({ success: true, data: session, message: "Email verified successfully." });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Email verification failed";
    if (
      message === "Verification code not found. Request a new code." ||
      message === "Verification code has expired. Request a new code." ||
      message === "Too many incorrect attempts. Request a new code." ||
      message === "Invalid verification code."
    ) {
      return res.status(400).json({ success: false, message });
    }
    console.error("Email verification error:", error);
    return res.status(500).json({ success: false, message: "Email verification failed" });
  }
});

router.post("/resend-verification", authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    await createAndSendVerificationCode(req.user!.userId);
    return res.status(200).json({ success: true, message: "A new verification code has been sent." });
  } catch (error) {
    console.error("Resend verification error:", error);
    const message = error instanceof Error ? error.message : "Unable to resend verification code";
    return res.status(503).json({ success: false, message });
  }
});

router.post("/business/onboarding", authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (req.user!.role !== "business_owner") {
      return res.status(403).json({ success: false, message: "Only the company Master Admin can complete business onboarding." });
    }
    const { business, employees, salesExecutives, operatingCity, propertyCategories } = req.body ?? {};
    if (
      !business || typeof business !== "object" ||
      typeof business.name !== "string" || !business.name.trim() ||
      typeof business.type !== "string" || !business.type.trim() ||
      typeof business.email !== "string" || !business.email.trim() ||
      typeof business.phone !== "string" || !business.phone.trim() ||
      typeof business.website !== "string" ||
      typeof business.address !== "string" || !business.address.trim() ||
      typeof business.city !== "string" || !business.city.trim() ||
      typeof business.state !== "string" || !business.state.trim() ||
      typeof employees !== "string" || !employees ||
      typeof salesExecutives !== "string" || !salesExecutives ||
      typeof operatingCity !== "string" || !operatingCity.trim() ||
      !Array.isArray(propertyCategories) || propertyCategories.length === 0 ||
      !propertyCategories.every((item: unknown) => typeof item === "string" && item.trim())
    ) {
      return res.status(400).json({ success: false, message: "Please provide all required business onboarding details." });
    }
    const session = await completeBusinessOnboarding(req.user!.userId, {
      name: business.name,
      type: business.type,
      email: business.email,
      phone: business.phone,
      website: business.website,
      address: business.address,
      city: business.city,
      state: business.state,
      employees,
      salesExecutives,
      operatingCity,
      propertyCategories,
    });
    return res.status(200).json({ success: true, data: session, message: "Business onboarding completed." });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to complete onboarding";
    if (message === "Verify your email before completing onboarding" || message === "User not found or inactive") {
      return res.status(403).json({ success: false, message });
    }
    console.error("Business onboarding error:", error);
    return res.status(500).json({ success: false, message: "Unable to complete onboarding" });
  }
});

router.get("/me", authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId }, include: { business: true },
    });
    if (!user || !user.active) {
      return res.status(401).json({ success: false, message: "User not found or inactive" });
    }
    return res.status(200).json({
      success: true,
      data: {
        user: {
          id: user.id, fullName: user.fullName, email: user.email,
          phone: user.phone ?? "", role: user.role, emailVerified: user.emailVerified,
        },
        business: {
          id: user.business.id, name: user.business.name, type: user.business.industry,
          email: user.business.email ?? user.email,
          phone: user.business.phone ?? user.phone ?? "",
          website: user.business.website ?? "",
          address: user.business.address ?? "",
          city: user.business.city ?? "",
          state: user.business.state ?? "",
          employees: user.business.employees ?? "",
          salesExecutives: user.business.salesExecutives ?? "",
          propertyCategories: user.business.propertyCategories,
          onboardingCompleted: user.business.onboardingCompleted,
        },
      },
    });
  } catch (error) {
    console.error("Get session error:", error);
    return res.status(500).json({ success: false, message: "Unable to retrieve session" });
  }
});

router.post("/logout", (_req, res) =>
  res.status(200).json({ success: true, message: "Logged out successfully" }),
);

export default router;
