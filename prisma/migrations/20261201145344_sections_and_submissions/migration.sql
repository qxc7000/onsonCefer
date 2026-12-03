-- AlterTable
ALTER TABLE "Part" ADD COLUMN     "audioId" TEXT,
ADD COLUMN     "audioSeconds" INTEGER,
ADD COLUMN     "imageId" TEXT,
ADD COLUMN     "prepSeconds" INTEGER,
ADD COLUMN     "speakSeconds" INTEGER,
ADD COLUMN     "wordTarget" INTEGER;

-- CreateTable
CREATE TABLE "Submission" (
    "id" TEXT NOT NULL,
    "paperId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "Submission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Response" (
    "id" TEXT NOT NULL,
    "submissionId" TEXT NOT NULL,
    "partNumber" INTEGER NOT NULL,
    "text" TEXT,
    "words" INTEGER,
    "audioId" TEXT,
    "audioSeconds" INTEGER,

    CONSTRAINT "Response_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Submission_paperId_createdAt_idx" ON "Submission"("paperId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Response_submissionId_partNumber_key" ON "Response"("submissionId", "partNumber");

-- AddForeignKey
ALTER TABLE "Submission" ADD CONSTRAINT "Submission_paperId_fkey" FOREIGN KEY ("paperId") REFERENCES "Paper"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Response" ADD CONSTRAINT "Response_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "Submission"("id") ON DELETE CASCADE ON UPDATE CASCADE;
