-- CreateEnum
CREATE TYPE "SectionState" AS ENUM ('IN_PROGRESS', 'AWAITING_UPLOAD', 'MARKING', 'DONE');

-- CreateEnum
CREATE TYPE "SittingKind" AS ENUM ('FULL', 'SINGLE');

-- CreateTable
CREATE TABLE "Student" (
    "id" TEXT NOT NULL,
    "telegramId" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT,
    "username" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Student_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sitting" (
    "id" TEXT NOT NULL,
    "number" SERIAL NOT NULL,
    "studentId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "kind" "SittingKind" NOT NULL,
    "resultSentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Sitting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SittingSection" (
    "id" TEXT NOT NULL,
    "sittingId" TEXT NOT NULL,
    "skill" "Skill" NOT NULL,
    "paperId" TEXT,
    "state" "SectionState" NOT NULL DEFAULT 'IN_PROGRESS',
    "rawScore" DOUBLE PRECISION,
    "score75" INTEGER,
    "markedById" TEXT,
    "markedAt" TIMESTAMP(3),

    CONSTRAINT "SittingSection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WritingPage" (
    "id" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "mediaId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "uploadedById" TEXT,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WritingPage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Recording" (
    "id" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "part" INTEGER NOT NULL,
    "mediaId" TEXT NOT NULL,
    "seconds" INTEGER NOT NULL,

    CONSTRAINT "Recording_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Mark" (
    "id" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "maxValue" DOUBLE PRECISION,

    CONSTRAINT "Mark_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TelegramSend" (
    "id" TEXT NOT NULL,
    "sittingId" TEXT NOT NULL,
    "ok" BOOLEAN NOT NULL,
    "error" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TelegramSend_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Student_telegramId_key" ON "Student"("telegramId");

-- CreateIndex
CREATE UNIQUE INDEX "Sitting_number_key" ON "Sitting"("number");

-- CreateIndex
CREATE INDEX "Sitting_date_idx" ON "Sitting"("date");

-- CreateIndex
CREATE INDEX "SittingSection_skill_state_idx" ON "SittingSection"("skill", "state");

-- CreateIndex
CREATE UNIQUE INDEX "SittingSection_sittingId_skill_key" ON "SittingSection"("sittingId", "skill");

-- CreateIndex
CREATE INDEX "WritingPage_sectionId_order_idx" ON "WritingPage"("sectionId", "order");

-- CreateIndex
CREATE UNIQUE INDEX "Recording_sectionId_part_key" ON "Recording"("sectionId", "part");

-- CreateIndex
CREATE UNIQUE INDEX "Mark_sectionId_key_key" ON "Mark"("sectionId", "key");

-- AddForeignKey
ALTER TABLE "Sitting" ADD CONSTRAINT "Sitting_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SittingSection" ADD CONSTRAINT "SittingSection_sittingId_fkey" FOREIGN KEY ("sittingId") REFERENCES "Sitting"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SittingSection" ADD CONSTRAINT "SittingSection_paperId_fkey" FOREIGN KEY ("paperId") REFERENCES "Paper"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WritingPage" ADD CONSTRAINT "WritingPage_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "SittingSection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Recording" ADD CONSTRAINT "Recording_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "SittingSection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mark" ADD CONSTRAINT "Mark_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "SittingSection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TelegramSend" ADD CONSTRAINT "TelegramSend_sittingId_fkey" FOREIGN KEY ("sittingId") REFERENCES "Sitting"("id") ON DELETE CASCADE ON UPDATE CASCADE;
