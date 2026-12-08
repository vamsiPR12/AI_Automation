-- CreateTable
CREATE TABLE "PropertyInventory" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "propertyType" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "price" DECIMAL(15,2) NOT NULL,
    "availabilityStatus" TEXT NOT NULL DEFAULT 'available',
    "totalUnits" INTEGER NOT NULL DEFAULT 1,
    "availableUnits" INTEGER NOT NULL DEFAULT 1,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PropertyInventory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PropertyInventory_businessId_idx" ON "PropertyInventory"("businessId");

-- CreateIndex
CREATE INDEX "PropertyInventory_location_idx" ON "PropertyInventory"("location");

-- CreateIndex
CREATE INDEX "PropertyInventory_propertyType_idx" ON "PropertyInventory"("propertyType");

-- CreateIndex
CREATE INDEX "PropertyInventory_availabilityStatus_idx" ON "PropertyInventory"("availabilityStatus");

-- CreateIndex
CREATE INDEX "PropertyInventory_businessId_location_propertyType_idx" ON "PropertyInventory"("businessId", "location", "propertyType");

-- AddForeignKey
ALTER TABLE "PropertyInventory" ADD CONSTRAINT "PropertyInventory_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
