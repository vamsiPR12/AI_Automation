
import { Router } from "express";
import type { Request, Response } from "express";
import {
  createInventory,
  getBusinessInventory,
  updateInventory,
  deleteInventory,
  reserveInventoryUnits,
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


router.patch("/:inventoryId", async (
  req: Request,
  res: Response
) => {
  try {
    const inventoryId = req.params.inventoryId;
    const { businessId, ...updates } = req.body;

    if (
      typeof inventoryId !== "string" ||
      !inventoryId.trim() ||
      typeof businessId !== "string" ||
      !businessId.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Inventory ID and Business ID are required",
      });
    }

    if (
      !updates ||
      typeof updates !== "object" ||
      Array.isArray(updates) ||
      Object.keys(updates).length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "At least one field must be provided for update",
      });
    }

    const allowedFields = [
      "propertyType",
      "location",
      "price",
      "availabilityStatus",
      "totalUnits",
      "availableUnits",
      "description",
    ];

    const invalidFields = Object.keys(updates).filter(
      (field) => !allowedFields.includes(field)
    );

    if (invalidFields.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Invalid fields: ${invalidFields.join(", ")}`,
      });
    }

    const inventory = await updateInventory(
      inventoryId,
      businessId,
      updates
    );

    return res.status(200).json({
      success: true,
      message: "Inventory updated successfully",
      data: inventory,
    });
  } catch (error) {
    console.error("Update inventory error:", error);

    const message =
      error instanceof Error
        ? error.message
        : "Failed to update inventory";

    const status = message === "Inventory record not found" ? 404 : 400;

    return res.status(status).json({
      success: false,
      message,
    });
  }
});


router.delete("/:inventoryId", async (
  req: Request,
  res: Response
) => {
  try {
    const inventoryId = req.params.inventoryId;
    const { businessId } = req.body;

    if (
      typeof inventoryId !== "string" ||
      !inventoryId.trim() ||
      typeof businessId !== "string" ||
      !businessId.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Inventory ID and Business ID are required",
      });
    }

    const result = await deleteInventory(
      inventoryId,
      businessId
    );

    return res.status(200).json(result);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to delete inventory";

    const status =
      message === "Inventory record not found" ? 404 : 400;

    return res.status(status).json({
      success: false,
      message,
    });
  }
});


router.post("/:inventoryId/reserve", async (
  req: Request,
  res: Response
) => {
  try {
    const inventoryId = req.params.inventoryId;
    const { businessId, quantity } = req.body;

    if (
      typeof inventoryId !== "string" ||
      !inventoryId.trim() ||
      typeof businessId !== "string" ||
      !businessId.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Inventory ID and Business ID are required",
      });
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be a positive integer",
      });
    }

    const inventory = await reserveInventoryUnits(
      inventoryId,
      businessId,
      quantity
    );

    return res.status(200).json({
      success: true,
      message: "Inventory reserved successfully",
      data: inventory,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to reserve inventory";

    const status =
      message === "Insufficient inventory or property not available"
        ? 409
        : 400;

    return res.status(status).json({
      success: false,
      message,
    });
  }
});


export default router;
