ALTER TABLE "Property"
  ADD COLUMN "amenities" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

CREATE TYPE "BookingStatus" AS ENUM ('CONFIRMED', 'CANCELLED', 'CHECKED_IN');

CREATE TABLE "Booking" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "bedId" TEXT NOT NULL,
  "status" "BookingStatus" NOT NULL DEFAULT 'CONFIRMED',
  "checkInDate" TIMESTAMP(3) NOT NULL,
  "expectedCheckOutDate" TIMESTAMP(3) NOT NULL,
  "monthlyRent" DECIMAL(10,2) NOT NULL,
  "securityDeposit" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "notes" VARCHAR(1000),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Booking_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Occupancy" ADD COLUMN "bookingId" TEXT;
CREATE UNIQUE INDEX "Occupancy_bookingId_key" ON "Occupancy"("bookingId");
CREATE INDEX "Booking_tenantId_status_idx" ON "Booking"("tenantId", "status");
CREATE INDEX "Booking_bedId_status_idx" ON "Booking"("bedId", "status");

CREATE TABLE "PropertyReview" (
  "id" TEXT NOT NULL,
  "propertyId" TEXT NOT NULL,
  "reviewerName" VARCHAR(150) NOT NULL,
  "rating" INTEGER NOT NULL,
  "comment" VARCHAR(2000) NOT NULL,
  "reviewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PropertyReview_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PropertyComment" (
  "id" TEXT NOT NULL,
  "propertyId" TEXT NOT NULL,
  "authorId" TEXT NOT NULL,
  "content" VARCHAR(2000) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PropertyComment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PropertyImage" (
  "id" TEXT NOT NULL,
  "propertyId" TEXT NOT NULL,
  "objectKey" TEXT NOT NULL,
  "contentType" VARCHAR(100) NOT NULL,
  "uploadedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PropertyImage_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PropertyReview_propertyId_reviewedAt_idx" ON "PropertyReview"("propertyId", "reviewedAt");
CREATE INDEX "PropertyComment_propertyId_createdAt_idx" ON "PropertyComment"("propertyId", "createdAt");
CREATE UNIQUE INDEX "PropertyImage_objectKey_key" ON "PropertyImage"("objectKey");
CREATE INDEX "PropertyImage_propertyId_createdAt_idx" ON "PropertyImage"("propertyId", "createdAt");

ALTER TABLE "Booking" ADD CONSTRAINT "Booking_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_bedId_fkey"
  FOREIGN KEY ("bedId") REFERENCES "Bed"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Occupancy" ADD CONSTRAINT "Occupancy_bookingId_fkey"
  FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PropertyReview" ADD CONSTRAINT "PropertyReview_propertyId_fkey"
  FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PropertyComment" ADD CONSTRAINT "PropertyComment_propertyId_fkey"
  FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PropertyComment" ADD CONSTRAINT "PropertyComment_authorId_fkey"
  FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PropertyImage" ADD CONSTRAINT "PropertyImage_propertyId_fkey"
  FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;
