import { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../lib/prisma.js";

export interface CreateInventoryInput {
  businessId: string;
  propertyType: string;
  location: string;
  price: number;
  availabilityStatus?: string;
  totalUnits?: number;
  availableUnits?: number;
  description?: string;
}

export async function createInventory(
  data: CreateInventoryInput
) {
  if (!Number.isFinite(data.price) || data.price <= 0) {
    throw new Error("Price must be greater than zero");
  }

  const totalUnits = data.totalUnits ?? 1;
  const availableUnits = data.availableUnits ?? totalUnits;

  if (
    !Number.isInteger(totalUnits) ||
    !Number.isInteger(availableUnits) ||
    totalUnits < 1 ||
    availableUnits < 0 ||
    availableUnits > totalUnits
  ) {
    throw new Error("Invalid inventory unit counts");
  }

  return prisma.propertyInventory.create({
    data: {
      businessId: data.businessId,
      propertyType: data.propertyType,
      location: data.location,
      price: new Prisma.Decimal(data.price),
      availabilityStatus:
        data.availabilityStatus ?? "available",
      totalUnits,
      availableUnits,
      description: data.description ?? null,
    },
  });
}
export interface UpdateInventoryInput {
  propertyType?: string;
  location?: string;
  price?: number;
  availabilityStatus?: string;
  totalUnits?: number;
  availableUnits?: number;
  description?: string | null;
}

export async function getBusinessInventory(
  businessId: string
) {
  return prisma.propertyInventory.findMany({
    where: { businessId },
    orderBy: { createdAt: "desc" },
  });
}


export async function findAvailableProperties(
  businessId: string,
  propertyType: string,
  location: string
) {
  return prisma.propertyInventory.findMany({
    where: {
      businessId,
      propertyType: {
        contains: propertyType,
        mode: "insensitive",
      },
      location: {
        contains: location,
        mode: "insensitive",
      },
      availabilityStatus: "available",
      availableUnits: {
        gt: 0,
      },
    },
    orderBy: {
      price: "asc",
    },
  });
}



export async function updateInventory(
  inventoryId: string,
  businessId: string,
  data: UpdateInventoryInput
) {
  const existing = await prisma.propertyInventory.findFirst({
    where: {
      id: inventoryId,
      businessId,
    },
  });

  if (!existing) {
    throw new Error("Inventory record not found");
  }

  if (
    data.price !== undefined &&
    (!Number.isFinite(data.price) || data.price <= 0)
  ) {
    throw new Error("Price must be greater than zero");
  }

  if (
    data.propertyType !== undefined &&
    !data.propertyType.trim()
  ) {
    throw new Error("Property type cannot be empty");
  }

  if (
    data.location !== undefined &&
    !data.location.trim()
  ) {
    throw new Error("Location cannot be empty");
  }

  const validStatuses = ["available", "sold", "unavailable"];

  if (
    data.availabilityStatus !== undefined &&
    !validStatuses.includes(data.availabilityStatus)
  ) {
    throw new Error("Invalid availability status");
  }

  const totalUnits = data.totalUnits ?? existing.totalUnits;
  const availableUnits =
    data.availableUnits ?? existing.availableUnits;

  if (
    !Number.isInteger(totalUnits) ||
    !Number.isInteger(availableUnits) ||
    totalUnits < 1 ||
    availableUnits < 0 ||
    availableUnits > totalUnits
  ) {
    throw new Error("Invalid inventory unit counts");
  }

  const updated = await prisma.propertyInventory.updateMany({
    where: {
      id: inventoryId,
      businessId,
    },
    data: {
      ...(data.propertyType !== undefined && {
        propertyType: data.propertyType.trim(),
      }),
      ...(data.location !== undefined && {
        location: data.location.trim(),
      }),
      ...(data.price !== undefined && {
        price: new Prisma.Decimal(data.price),
      }),
      ...(data.availabilityStatus !== undefined && {
        availabilityStatus: data.availabilityStatus,
      }),
      ...(data.totalUnits !== undefined && {
        totalUnits,
      }),
      ...(data.availableUnits !== undefined && {
        availableUnits,
      }),
      ...(data.description !== undefined && {
        description: data.description,
      }),
    },
  });

  if (updated.count === 0) {
    throw new Error("Inventory record not found");
  }

  return prisma.propertyInventory.findFirst({
    where: {
      id: inventoryId,
      businessId,
    },
  });
}


export async function deleteInventory(
  inventoryId: string,
  businessId: string
) {
  const result = await prisma.propertyInventory.deleteMany({
    where: {
      id: inventoryId,
      businessId,
    },
  });

  if (result.count === 0) {
    throw new Error("Inventory record not found");
  }

  return {
    success: true,
    message: "Inventory deleted successfully",
  };
}



export async function reserveInventoryUnits(
  inventoryId: string,
  businessId: string,
  quantity: number
) {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new Error("Quantity must be a positive integer");
  }

  return prisma.$transaction(async (tx) => {
    const result = await tx.propertyInventory.updateMany({
      where: {
        id: inventoryId,
        businessId,
        availabilityStatus: "available",
        availableUnits: {
          gte: quantity,
        },
      },
      data: {
        availableUnits: {
          decrement: quantity,
        },
      },
    });

    if (result.count === 0) {
      throw new Error(
        "Insufficient inventory or property not available"
      );
    }

    await tx.propertyInventory.updateMany({
      where: {
        id: inventoryId,
        businessId,
        availableUnits: 0,
      },
      data: {
        availabilityStatus: "unavailable",
      },
    });

    return tx.propertyInventory.findFirst({
      where: {
        id: inventoryId,
        businessId,
      },
    });
  });
}
