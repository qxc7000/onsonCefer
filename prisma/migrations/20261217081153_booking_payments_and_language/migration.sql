-- CreateEnum
CREATE TYPE "Lang" AS ENUM ('UZ', 'EN');

-- CreateEnum
CREATE TYPE "TestKind" AS ENUM ('FULL', 'LISTENING', 'READING', 'WRITING', 'SPEAKING');

-- CreateEnum
CREATE TYPE "BookingPlace" AS ENUM ('CENTRE', 'ONLINE');

-- CreateEnum
CREATE TYPE "ScreenshotVia" AS ENUM ('WEB', 'BOT');

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('AWAITING_PAYMENT', 'CHECKING', 'CONFIRMED', 'REJECTED', 'EXPIRED', 'CANCELLED');

-- AlterTable
ALTER TABLE "Sitting" ADD COLUMN     "bookingId" TEXT;

-- AlterTable
ALTER TABLE "Student" ADD COLUMN     "fullName" TEXT,
ADD COLUMN     "lang" "Lang",
ADD COLUMN     "phone" TEXT;

-- CreateTable
CREATE TABLE "Setting" (
    "id" TEXT NOT NULL DEFAULT 'settings',
    "prices" JSONB NOT NULL,
    "card" TEXT NOT NULL DEFAULT '',
    "cardHolder" TEXT NOT NULL DEFAULT '',
    "address" TEXT NOT NULL,
    "seatsPerTime" INTEGER NOT NULL DEFAULT 6,
    "week" JSONB NOT NULL,
    "closed" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Setting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeacherRole" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "review" BOOLEAN NOT NULL DEFAULT false,
    "mark" "Skill"[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TeacherRole_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Booking" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "paperId" TEXT,
    "kind" "TestKind" NOT NULL,
    "place" "BookingPlace" NOT NULL,
    "slotStart" TIMESTAMP(3),
    "fullName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'AWAITING_PAYMENT',
    "screenshotPath" TEXT,
    "screenshotVia" "ScreenshotVia",
    "sentAt" TIMESTAMP(3),
    "noRefundAt" TIMESTAMP(3),
    "cash" BOOLEAN NOT NULL DEFAULT false,
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "reason" TEXT,
    "extraTries" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Booking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BotState" (
    "chatId" TEXT NOT NULL,
    "step" TEXT NOT NULL,
    "draft" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BotState_pkey" PRIMARY KEY ("chatId")
);

-- CreateIndex
CREATE UNIQUE INDEX "TeacherRole_studentId_key" ON "TeacherRole"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "Booking_code_key" ON "Booking"("code");

-- CreateIndex
CREATE INDEX "Booking_studentId_status_idx" ON "Booking"("studentId", "status");

-- CreateIndex
CREATE INDEX "Booking_status_createdAt_idx" ON "Booking"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Booking_slotStart_status_idx" ON "Booking"("slotStart", "status");

-- CreateIndex
CREATE INDEX "Sitting_bookingId_idx" ON "Sitting"("bookingId");

-- AddForeignKey
ALTER TABLE "Sitting" ADD CONSTRAINT "Sitting_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeacherRole" ADD CONSTRAINT "TeacherRole_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_paperId_fkey" FOREIGN KEY ("paperId") REFERENCES "Paper"("id") ON DELETE SET NULL ON UPDATE CASCADE;
