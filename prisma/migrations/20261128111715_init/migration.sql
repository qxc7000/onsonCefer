-- CreateEnum
CREATE TYPE "Skill" AS ENUM ('LISTENING', 'READING', 'WRITING', 'SPEAKING');

-- CreateEnum
CREATE TYPE "Layout" AS ENUM ('PASSAGE', 'TEXTS');

-- CreateEnum
CREATE TYPE "QuestionKind" AS ENUM ('CHOICE', 'TRUE_FALSE', 'MATCH', 'GAP');

-- CreateEnum
CREATE TYPE "TfAnswer" AS ENUM ('TRUE_', 'FALSE_', 'NO_INFO');

-- CreateTable
CREATE TABLE "Paper" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "skill" "Skill" NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "seconds" INTEGER NOT NULL,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Paper_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Part" (
    "id" TEXT NOT NULL,
    "paperId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "instruction" TEXT NOT NULL,
    "layout" "Layout" NOT NULL DEFAULT 'PASSAGE',
    "title" TEXT NOT NULL,
    "intro" TEXT,
    "optionsTitle" TEXT,

    CONSTRAINT "Part_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Paragraph" (
    "id" TEXT NOT NULL,
    "partId" TEXT NOT NULL,
    "label" TEXT,
    "text" TEXT NOT NULL,
    "order" INTEGER NOT NULL,

    CONSTRAINT "Paragraph_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MatchOption" (
    "id" TEXT NOT NULL,
    "partId" TEXT NOT NULL,
    "letter" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "order" INTEGER NOT NULL,

    CONSTRAINT "MatchOption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Group" (
    "id" TEXT NOT NULL,
    "partId" TEXT NOT NULL,
    "instruction" TEXT NOT NULL,
    "order" INTEGER NOT NULL,

    CONSTRAINT "Group_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Question" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "kind" "QuestionKind" NOT NULL,
    "order" INTEGER NOT NULL,
    "prompt" TEXT,
    "choices" TEXT[],
    "answerIndex" INTEGER,
    "answerTf" "TfAnswer",
    "label" TEXT,
    "answerLetter" TEXT,
    "sentence" TEXT,
    "accepted" TEXT[],

    CONSTRAINT "Question_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Paper_slug_key" ON "Paper"("slug");

-- CreateIndex
CREATE INDEX "Paper_skill_published_idx" ON "Paper"("skill", "published");

-- CreateIndex
CREATE UNIQUE INDEX "Part_paperId_number_key" ON "Part"("paperId", "number");

-- CreateIndex
CREATE INDEX "Paragraph_partId_order_idx" ON "Paragraph"("partId", "order");

-- CreateIndex
CREATE UNIQUE INDEX "MatchOption_partId_letter_key" ON "MatchOption"("partId", "letter");

-- CreateIndex
CREATE INDEX "Group_partId_order_idx" ON "Group"("partId", "order");

-- CreateIndex
CREATE INDEX "Question_groupId_order_idx" ON "Question"("groupId", "order");

-- AddForeignKey
ALTER TABLE "Part" ADD CONSTRAINT "Part_paperId_fkey" FOREIGN KEY ("paperId") REFERENCES "Paper"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Paragraph" ADD CONSTRAINT "Paragraph_partId_fkey" FOREIGN KEY ("partId") REFERENCES "Part"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchOption" ADD CONSTRAINT "MatchOption_partId_fkey" FOREIGN KEY ("partId") REFERENCES "Part"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Group" ADD CONSTRAINT "Group_partId_fkey" FOREIGN KEY ("partId") REFERENCES "Part"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Question" ADD CONSTRAINT "Question_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE CASCADE ON UPDATE CASCADE;
