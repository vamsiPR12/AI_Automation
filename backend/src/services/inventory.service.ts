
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
