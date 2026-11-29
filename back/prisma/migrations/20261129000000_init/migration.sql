-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRoles" AS ENUM ('USER', 'ADMIN');

-- CreateTable
CREATE TABLE "Users" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "passwordHash" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "role" "UserRoles" NOT NULL DEFAULT 'USER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Modules" (
    "id" UUID NOT NULL,
    "number" SMALLINT NOT NULL,
    "name" TEXT NOT NULL,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Modules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResponsiblePersons" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ResponsiblePersons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EventTypes" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "EventTypes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Locations" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "isOffline" BOOLEAN NOT NULL,
    "address" TEXT,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Events" (
    "id" UUID NOT NULL,
    "moduleId" UUID NOT NULL,
    "startDates" DATE[],
    "endDate" DATE,
    "locationId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "eventTypeId" UUID NOT NULL,
    "responsiblePersonId" UUID NOT NULL,
    "participantsCount" SMALLINT NOT NULL,
    "links" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Users_email_key" ON "Users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Modules_name_key" ON "Modules"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Modules_number_key" ON "Modules"("number");

-- CreateIndex
CREATE UNIQUE INDEX "ResponsiblePersons_name_key" ON "ResponsiblePersons"("name");

-- CreateIndex
CREATE UNIQUE INDEX "EventTypes_name_key" ON "EventTypes"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Locations_name_isOffline_key" ON "Locations"("name", "isOffline");

-- CreateIndex
CREATE INDEX "Events_moduleId_idx" ON "Events"("moduleId");

-- CreateIndex
CREATE INDEX "Events_locationId_idx" ON "Events"("locationId");

-- CreateIndex
CREATE INDEX "Events_eventTypeId_idx" ON "Events"("eventTypeId");

-- CreateIndex
CREATE INDEX "Events_responsiblePersonId_idx" ON "Events"("responsiblePersonId");

-- AddForeignKey
ALTER TABLE "Events" ADD CONSTRAINT "Events_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "Modules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Events" ADD CONSTRAINT "Events_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Events" ADD CONSTRAINT "Events_eventTypeId_fkey" FOREIGN KEY ("eventTypeId") REFERENCES "EventTypes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Events" ADD CONSTRAINT "Events_responsiblePersonId_fkey" FOREIGN KEY ("responsiblePersonId") REFERENCES "ResponsiblePersons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
