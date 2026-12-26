ALTER TABLE "Business"
ADD COLUMN "email" TEXT,
ADD COLUMN "phone" TEXT,
ADD COLUMN "website" TEXT,
ADD COLUMN "address" TEXT,
ADD COLUMN "city" TEXT,
ADD COLUMN "state" TEXT,
ADD COLUMN "employees" TEXT,
ADD COLUMN "salesExecutives" TEXT,
ADD COLUMN "operatingCity" TEXT,
ADD COLUMN "propertyCategories" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "onboardingCompleted" BOOLEAN NOT NULL DEFAULT false;
