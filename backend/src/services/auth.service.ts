import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { createHash, randomInt } from "node:crypto";
import { prisma } from "../lib/prisma.js";

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not configured");
  return secret;
};

const generateToken = (user: { id: string; businessId: string; role: string }) =>
  jwt.sign({ businessId: user.businessId, role: user.role }, getJwtSecret(), {
    subject: user.id,
    expiresIn: "7d",
  });

const formatSession = (
  user: {
    id: string; fullName: string; email: string; phone: string | null;
    role: string; emailVerified: boolean; businessId: string;
  },
  business: {
    id: string; name: string; industry: string; email: string | null; phone: string | null;
    website: string | null; address: string | null; city: string | null; state: string | null;
    employees: string | null; salesExecutives: string | null; propertyCategories: string[];
    onboardingCompleted: boolean;
  },
) => ({
  token: generateToken(user),
  user: {
    id: user.id, fullName: user.fullName, email: user.email,
    phone: user.phone ?? "", role: user.role, emailVerified: user.emailVerified,
  },
  business: {
    id: business.id, name: business.name, type: business.industry,
    email: business.email ?? user.email, phone: business.phone ?? user.phone ?? "",
    website: business.website ?? "", address: business.address ?? "",
    city: business.city ?? "", state: business.state ?? "",
    employees: business.employees ?? "", salesExecutives: business.salesExecutives ?? "",
    propertyCategories: business.propertyCategories, onboardingCompleted: business.onboardingCompleted,
  },
});

const hashCode = (code: string) => createHash("sha256").update(code).digest("hex");

async function sendVerificationEmail(email: string, fullName: string, code: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !from) throw new Error("Email service is not configured. Set RESEND_API_KEY and RESEND_FROM_EMAIL.");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject: "Verify your CRM account",
      html: `<div style="font-family:Arial,sans-serif;line-height:1.6"><h2>Verify your email</h2><p>Hello ${fullName.replace(/[&<>"]/g, "")},</p><p>Your CRM verification code is:</p><p style="font-size:28px;font-weight:bold;letter-spacing:6px">${code}</p><p>This code expires in 10 minutes. If you did not create this account, you can ignore this email.</p></div>`,
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    console.error("Resend email API error:", details);
    throw new Error("Unable to send verification email. Please try resending the code.");
  }
}

export async function createAndSendVerificationCode(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new Error("User not found");
  if (user.emailVerified) return;

  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await prisma.emailVerification.upsert({
    where: { userId },
    create: { userId, codeHash: hashCode(code), expiresAt, attempts: 0 },
    update: { codeHash: hashCode(code), expiresAt, attempts: 0 },
  });

  await sendVerificationEmail(user.email, user.fullName, code);
}

export async function verifyUserEmail(userId: string, code: string) {
  const record = await prisma.emailVerification.findUnique({ where: { userId } });
  if (!record) throw new Error("Verification code not found. Request a new code.");
  if (record.expiresAt.getTime() < Date.now()) {
    await prisma.emailVerification.delete({ where: { userId } });
    throw new Error("Verification code has expired. Request a new code.");
  }
  if (record.attempts >= 5) {
    await prisma.emailVerification.delete({ where: { userId } });
    throw new Error("Too many incorrect attempts. Request a new code.");
  }
  if (hashCode(code) !== record.codeHash) {
    await prisma.emailVerification.update({
      where: { userId },
      data: { attempts: { increment: 1 } },
    });
    throw new Error("Invalid verification code.");
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data: { emailVerified: true },
    include: { business: true },
  });
  await prisma.emailVerification.deleteMany({ where: { userId } });
  return formatSession(user, user.business);
}

export async function registerUser(data: {
  fullName: string; businessName: string; email: string; phone: string; password: string;
}) {
  const email = data.email.trim().toLowerCase();
  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) throw new Error("Email is already registered");
  const passwordHash = await bcrypt.hash(data.password, 12);

  const result = await prisma.$transaction(async (tx) => {
    const business = await tx.business.create({
      data: { name: data.businessName.trim(), industry: "Real Estate" },
    });
    const user = await tx.user.create({
      data: {
        fullName: data.fullName.trim(), email,
        phone: data.phone?.trim() || null, passwordHash,
        role: "business_owner", businessId: business.id,
      },
    });
    return { user, business };
  });
  return formatSession(result.user, result.business);
}

export async function completeBusinessOnboarding(userId: string, data: {
  name: string;
  type: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  city: string;
  state: string;
  employees: string;
  salesExecutives: string;
  operatingCity: string;
  propertyCategories: string[];
}) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { business: true },
  });
  if (!user || !user.active) throw new Error("User not found or inactive");
  if (!user.emailVerified) throw new Error("Verify your email before completing onboarding");

  const business = await prisma.business.update({
    where: { id: user.businessId },
    data: {
      name: data.name.trim(),
      industry: data.type.trim(),
      email: data.email.trim().toLowerCase(),
      phone: data.phone.trim(),
      website: data.website.trim() || null,
      address: data.address.trim(),
      city: data.city.trim(),
      state: data.state.trim(),
      employees: data.employees,
      salesExecutives: data.salesExecutives,
      operatingCity: data.operatingCity.trim(),
      propertyCategories: data.propertyCategories,
      onboardingCompleted: true,
    },
  });
  return formatSession(user, business);
}

export async function loginUser(data: { email: string; password: string }) {
  const email = data.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email }, include: { business: true },
  });
  if (!user || !user.active) throw new Error("Invalid email or password");
  const passwordMatches = await bcrypt.compare(data.password, user.passwordHash);
  if (!passwordMatches) throw new Error("Invalid email or password");

  // Development-only convenience for local testing when Resend's test sender
  // cannot deliver to employee email addresses. Never bypass verification in production.
  if (
    !user.emailVerified &&
    process.env.NODE_ENV !== "production" &&
    process.env.DEV_SKIP_EMAIL_VERIFICATION === "true"
  ) {
    const verifiedUser = await prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: true },
      include: { business: true },
    });
    return formatSession(verifiedUser, verifiedUser.business);
  }

  return formatSession(user, user.business);
}
