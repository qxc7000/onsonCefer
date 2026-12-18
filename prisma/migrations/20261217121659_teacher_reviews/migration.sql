-- CreateTable
CREATE TABLE "Review" (
    "id" TEXT NOT NULL,
    "paperId" TEXT NOT NULL,
    "part" INTEGER NOT NULL,
    "studentId" TEXT NOT NULL,
    "good" BOOLEAN NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Review_paperId_createdAt_idx" ON "Review"("paperId", "createdAt");

-- CreateIndex
CREATE INDEX "Review_studentId_idx" ON "Review"("studentId");

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_paperId_fkey" FOREIGN KEY ("paperId") REFERENCES "Paper"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;
