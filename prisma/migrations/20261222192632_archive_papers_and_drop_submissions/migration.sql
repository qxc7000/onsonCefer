-- Two things at once, because they are the same clean-up.
--
-- Submission and Response are the last of the browser-delivered product
-- that came before Sitting. Both were empty on both machines and nothing
-- has read or written them since; the API route and the loader that used
-- them went with this migration.
--
-- Paper.archived puts a scratch paper out of the way without deleting
-- it: a paper that was ever sat has marks attributed to it, so the
-- library hides rather than removes.

/*
  Warnings:

  - You are about to drop the `Response` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Submission` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "Response" DROP CONSTRAINT "Response_submissionId_fkey";

-- DropForeignKey
ALTER TABLE "Submission" DROP CONSTRAINT "Submission_paperId_fkey";

-- AlterTable
ALTER TABLE "Paper" ADD COLUMN     "archived" BOOLEAN NOT NULL DEFAULT false;

-- DropTable
DROP TABLE "Response";

-- DropTable
DROP TABLE "Submission";
