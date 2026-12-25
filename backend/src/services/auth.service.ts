import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma.js";

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET is not configured");
  }

  return secret;
};

const generateToken = (user: {
  id: string;
  businessId: string;
  role: string;
}) => {
  return jwt.sign(
    {
      businessId: user.businessId,
      role: user.role,
    },
    getJwtSecret(),
    {
      subject: user.id,
      expiresIn: "7d",
    }
  );
};

const formatSession = (
  user: {
    id: string;
    fullName: string;
    email: string;
    phone: string | null;
    role: string;
    emailVerified: boolean;
    businessId: string;
  },
  business: {
    id: string;
    name: string;
    industry: string;
  }
) => {
  return {
    token: generateToken(user),

    user: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone ?? "",
      role: user.role,
      emailVerified: user.emailVerified,
    },

    business: {
      id: business.id,
      name: business.name,
      type: business.industry,
      email: user.email,
      phone: user.phone ?? "",
      website: "",
      address: "",
      city: "",
      state: "",
      employees: "",
      salesExecutives: "",
      propertyCategories: [],
      onboardingCompleted: false,
    },
  };
};

export async function registerUser(data: {
  fullName: string;
  businessName: string;
  email: string;
  phone: string;
  password: string;
}) {
  const email = data.email.trim().toLowerCase();

  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    throw new Error("Email is already registered");
  }

  const passwordHash = await bcrypt.hash(data.password, 12);

  const result = await prisma.$transaction(async (tx) => {
    const business = await tx.business.create({
      data: {
        name: data.businessName.trim(),
        industry: "Real Estate",
      },
    });

    const user = await tx.user.create({
      data: {
        fullName: data.fullName.trim(),
        email,
        phone: data.phone?.trim() || null,
        passwordHash,
        role: "business_owner",
        businessId: business.id,
      },
    });

    return { user, business };
  });

  return formatSession(result.user, result.business);
}

export async function loginUser(data: {
  email: string;
  password: string;
}) {
  const email = data.email.trim().toLowerCase();

  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      business: true,
    },
  });

  if (!user || !user.active) {
    throw new Error("Invalid email or password");
  }

  const passwordMatches = await bcrypt.compare(
    data.password,
    user.passwordHash
  );

  if (!passwordMatches) {
    throw new Error("Invalid email or password");
  }

  return formatSession(user, user.business);
}