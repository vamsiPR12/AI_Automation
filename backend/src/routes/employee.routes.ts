import { Router } from "express";
import bcrypt from "bcryptjs";
import { authenticateToken, type AuthenticatedRequest } from "../middleware/auth.middleware.js";
import { prisma } from "../lib/prisma.js";

const router = Router();
const employeeRoles = ["administrator", "manager", "sales_executive"] as const;
type EmployeeRole = (typeof employeeRoles)[number];

const isEmployeeRole = (value: unknown): value is EmployeeRole =>
  typeof value === "string" && employeeRoles.includes(value as EmployeeRole);

const isValidUuid = (id: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);

const isMasterAdmin = (req: AuthenticatedRequest) => req.user?.role === "business_owner";

const employeeSelect = {
  id: true,
  fullName: true,
  email: true,
  phone: true,
  role: true,
  active: true,
  emailVerified: true,
  businessId: true,
  createdAt: true,
  updatedAt: true,
} as const;

// All employee-management operations require authentication and Master Admin access.
router.use(authenticateToken);
router.use((req: AuthenticatedRequest, res, next) => {
  if (!isMasterAdmin(req)) {
    return res.status(403).json({
      success: false,
      error: "Only the company Master Admin can manage employee accounts",
    });
  }
  next();
});

// List employees belonging only to the authenticated admin's company.
router.get("/", async (req: AuthenticatedRequest, res) => {
  try {
    const employees = await prisma.user.findMany({
      where: {
        businessId: req.user!.businessId,
        role: { in: [...employeeRoles] },
      },
      select: employeeSelect,
      orderBy: [{ active: "desc" }, { createdAt: "desc" }],
    });

    const activeEmployeeCount = employees.filter((employee) => employee.active).length;
    return res.json({
      success: true,
      data: employees,
      billing: {
        activeEmployeeCount,
        monthlyEmployeeChargeInr: activeEmployeeCount * 1000,
      },
    });
  } catch (error) {
    console.error("List employees error:", error);
    return res.status(500).json({ success: false, error: "Unable to retrieve employees" });
  }
});

// Create an employee login under the authenticated admin's company.
router.post("/", async (req: AuthenticatedRequest, res) => {
  try {
    const { fullName, email, phone, password, role } = req.body ?? {};
    if (
      typeof fullName !== "string" || !fullName.trim() ||
      typeof email !== "string" || !email.trim() ||
      typeof password !== "string" || password.length < 8 ||
      !isEmployeeRole(role) ||
      (phone !== undefined && typeof phone !== "string")
    ) {
      return res.status(400).json({
        success: false,
        error: "Provide fullName, valid email, password (at least 8 characters), and an employee role (administrator, manager, or sales_executive)",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await prisma.user.findUnique({ where: { email: normalizedEmail }, select: { id: true } });
    if (existingUser) {
      return res.status(409).json({ success: false, error: "This email address is already registered" });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const employee = await prisma.user.create({
      data: {
        fullName: fullName.trim(),
        email: normalizedEmail,
        phone: typeof phone === "string" && phone.trim() ? phone.trim() : null,
        passwordHash,
        role,
        businessId: req.user!.businessId,
      },
      select: employeeSelect,
    });

    return res.status(201).json({ success: true, data: employee });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return res.status(409).json({ success: false, error: "This email address is already registered" });
    }
    console.error("Create employee error:", error);
    return res.status(500).json({ success: false, error: "Unable to create employee account" });
  }
});

// Get one employee, restricted to the admin's own company.
router.get("/:id", async (req: AuthenticatedRequest, res) => {
  try {
    const id = req.params.id;
    if (typeof id !== "string" || !isValidUuid(id)) {
      return res.status(400).json({ success: false, error: "Valid employee ID is required" });
    }
    const employee = await prisma.user.findFirst({
      where: { id, businessId: req.user!.businessId, role: { in: [...employeeRoles] } },
      select: employeeSelect,
    });
    if (!employee) return res.status(404).json({ success: false, error: "Employee not found" });
    return res.json({ success: true, data: employee });
  } catch (error) {
    console.error("Get employee error:", error);
    return res.status(500).json({ success: false, error: "Unable to retrieve employee" });
  }
});

// Update employee details, role, or password.
router.patch("/:id", async (req: AuthenticatedRequest, res) => {
  try {
    const id = req.params.id;
    const body = req.body ?? {};
    const allowedFields = ["fullName", "email", "phone", "role", "password"];
    if (typeof id !== "string" || !isValidUuid(id)) {
      return res.status(400).json({ success: false, error: "Valid employee ID is required" });
    }
    if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).length === 0 || Object.keys(body).some((key) => !allowedFields.includes(key))) {
      return res.status(400).json({ success: false, error: "Provide at least one supported employee field to update" });
    }
    if (body.fullName !== undefined && (typeof body.fullName !== "string" || !body.fullName.trim())) {
      return res.status(400).json({ success: false, error: "Employee name cannot be empty" });
    }
    if (body.email !== undefined && (typeof body.email !== "string" || !body.email.trim())) {
      return res.status(400).json({ success: false, error: "A valid email is required" });
    }
    if (body.phone !== undefined && body.phone !== null && typeof body.phone !== "string") {
      return res.status(400).json({ success: false, error: "Phone must be a string or null" });
    }
    if (body.role !== undefined && !isEmployeeRole(body.role)) {
      return res.status(400).json({ success: false, error: "Invalid employee role" });
    }
    if (body.password !== undefined && (typeof body.password !== "string" || body.password.length < 8)) {
      return res.status(400).json({ success: false, error: "Password must contain at least 8 characters" });
    }

    const existing = await prisma.user.findFirst({
      where: { id, businessId: req.user!.businessId, role: { in: [...employeeRoles] } },
      select: { id: true },
    });
    if (!existing) return res.status(404).json({ success: false, error: "Employee not found" });

    const data: {
      fullName?: string;
      email?: string;
      phone?: string | null;
      role?: EmployeeRole;
      passwordHash?: string;
    } = {};
    if (body.fullName !== undefined) data.fullName = body.fullName.trim();
    if (body.email !== undefined) data.email = body.email.trim().toLowerCase();
    if (body.phone !== undefined) data.phone = typeof body.phone === "string" ? (body.phone.trim() || null) : null;
    if (body.role !== undefined) data.role = body.role;
    if (body.password !== undefined) data.passwordHash = await bcrypt.hash(body.password, 12);

    const employee = await prisma.user.update({ where: { id }, data, select: employeeSelect });
    return res.json({ success: true, data: employee });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return res.status(409).json({ success: false, error: "This email address is already registered" });
    }
    console.error("Update employee error:", error);
    return res.status(500).json({ success: false, error: "Unable to update employee" });
  }
});

// Activate or deactivate an employee account. Deactivation preserves records and lead history.
router.patch("/:id/status", async (req: AuthenticatedRequest, res) => {
  try {
    const id = req.params.id;
    const { active } = req.body ?? {};
    if (typeof id !== "string" || !isValidUuid(id)) {
      return res.status(400).json({ success: false, error: "Valid employee ID is required" });
    }
    if (typeof active !== "boolean") {
      return res.status(400).json({ success: false, error: "active must be true or false" });
    }
    const existing = await prisma.user.findFirst({
      where: { id, businessId: req.user!.businessId, role: { in: [...employeeRoles] } },
      select: { id: true },
    });
    if (!existing) return res.status(404).json({ success: false, error: "Employee not found" });

    const employee = await prisma.user.update({ where: { id }, data: { active }, select: employeeSelect });
    return res.json({ success: true, data: employee });
  } catch (error) {
    console.error("Update employee status error:", error);
    return res.status(500).json({ success: false, error: "Unable to update employee status" });
  }
});

// DELETE is a soft delete: deactivate the account to preserve audit history and lead assignments.
router.delete("/:id", async (req: AuthenticatedRequest, res) => {
  try {
    const id = req.params.id;
    if (typeof id !== "string" || !isValidUuid(id)) {
      return res.status(400).json({ success: false, error: "Valid employee ID is required" });
    }
    const existing = await prisma.user.findFirst({
      where: { id, businessId: req.user!.businessId, role: { in: [...employeeRoles] } },
      select: { id: true },
    });
    if (!existing) return res.status(404).json({ success: false, error: "Employee not found" });

    await prisma.user.update({ where: { id }, data: { active: false } });
    return res.json({ success: true, data: null, message: "Employee account deactivated" });
  } catch (error) {
    console.error("Delete employee error:", error);
    return res.status(500).json({ success: false, error: "Unable to deactivate employee" });
  }
});

export default router;
