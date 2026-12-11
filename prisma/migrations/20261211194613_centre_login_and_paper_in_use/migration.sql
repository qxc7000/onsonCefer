-- CreateEnum
CREATE TYPE "LoginTokenStatus" AS ENUM ('PENDING', 'CONFIRMED', 'USED', 'EXPIRED');

-- AlterTable
ALTER TABLE "Paper" ADD COLUMN     "inUse" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "LoginToken" (
    "token" TEXT NOT NULL,
    "status" "LoginTokenStatus" NOT NULL DEFAULT 'PENDING',
    "studentId" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoginToken_pkey" PRIMARY KEY ("token")
);

-- CreateIndex
CREATE INDEX "LoginToken_status_expiresAt_idx" ON "LoginToken"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "Paper_exam_skill_inUse_idx" ON "Paper"("exam", "skill", "inUse");

-- AddForeignKey
ALTER TABLE "LoginToken" ADD CONSTRAINT "LoginToken_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE SET NULL ON UPDATE CASCADE;
