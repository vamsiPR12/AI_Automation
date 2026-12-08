
import { Router } from "express";
import type { Request, Response } from "express";
import {
  createInventory,
  getBusinessInventory,
} from "../services/inventory.service.js";

const router = Router();

// Create property inventory
router.post("/", async (req: Request, res: Response) => {
  try {
    const {
      businessId,
      propertyType,
      location,
      price,
      availabilityStatus,
      totalUnits,
      availableUnits,
      description,
    } = req.body;

    if (
      typeof businessId !== "string" ||
      !businessId.trim() ||
      typeof propertyType !== "string" ||
      !propertyType.trim() ||
      typeof location !== "string" ||
      !location.trim() ||
      typeof price !== "number"
    ) {
      return res.status(400).json({
        success: false,
        message: "Business ID, property type, location and numeric price are required",
      });
    }

    const inventory = await createInventory({
      businessId,
      propertyType,
      location,
      price,
      availabilityStatus,
      totalUnits,
      availableUnits,
      description,
    });

    return res.status(201).json({
      success: true,
      message: "Property inventory created successfully",
      data: inventory,
    });
  } catch (error) {
    console.error("Create inventory error:", error);

    return res.status(400).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Failed to create property inventory",
    });
  }
});

// Get inventory for a business
router.get("/business/:businessId", async (
  req: Request,
  res: Response
) => {
  try {
    const businessId = req.params.businessId;

if (typeof businessId !== "string" || !businessId.trim()) {
  return res.status(400).json({
    success: false,
    message: "Valid Business ID is required",
  });
}

    const inventory = await getBusinessInventory(businessId);

    return res.status(200).json({
      success: true,
      total: inventory.length,
      data: inventory,
    });
  } catch (error) {
    console.error("Get inventory error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve property inventory",
    });
  }
});

export default router;
