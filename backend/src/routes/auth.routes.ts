import { Router } from "express";
import {
  registerUser,
  loginUser,
} from "../services/auth.service.js";
import { authenticateToken, type AuthenticatedRequest } from "../middleware/auth.middleware.js";
import { prisma } from "../lib/prisma.js";

const router = Router();

// User registration
router.post("/register", async (req, res) => {
  try {
    const { fullName, businessName, email, phone, password } = req.body;

    if (!fullName || !businessName || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Required fields are missing",
      });
    }

    if (
      typeof fullName !== "string" ||
      typeof businessName !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      (phone !== undefined && typeof phone !== "string")
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid input types",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters",
      });
    }

    const session = await registerUser({
      fullName,
      businessName,
      email,
      phone: phone ?? "",
      password,
    });

    return res.status(201).json({
      success: true,
      data: session,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Registration failed";

    if (message === "Email is already registered") {
      return res.status(409).json({
        success: false,
        message,
      });
    }

    console.error("Registration error:", error);

    return res.status(500).json({
      success: false,
      message: "Registration failed",
    });
  }
});

// User login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const session = await loginUser({ email, password });

    return res.status(200).json({
      success: true,
      data: session,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Login failed";

    if (message === "Invalid email or password") {
      return res.status(401).json({
        success: false,
        message,
      });
    }

    console.error("Login error:", error);

    return res.status(500).json({
      success: false,
      message: "Login failed",
    });
  }
});



// Get currently authenticated user and business
router.get("/me", authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: {
        id: req.user!.userId,
      },
      include: {
        business: true,
      },
    });

    if (!user || !user.active) {
      return res.status(401).json({
        success: false,
        message: "User not found or inactive",
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          phone: user.phone ?? "",
          role: user.role,
          emailVerified: user.emailVerified,
        },
        business: {
          id: user.business.id,
          name: user.business.name,
          type: user.business.industry,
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
      },
    });
  } catch (error) {
    console.error("Get session error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve session",
    });
  }
});


// User logout
router.post("/logout", (_req, res) => {
  return res.status(200).json({
    success: true,
    message: "Logged out successfully",
  });
});

export default router;

