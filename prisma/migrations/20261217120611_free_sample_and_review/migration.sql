-- AlterTable
ALTER TABLE "Paper" ADD COLUMN     "forReview" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "freeSample" BOOLEAN NOT NULL DEFAULT false;
