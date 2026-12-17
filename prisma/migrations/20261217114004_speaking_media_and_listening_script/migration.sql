-- AlterTable
ALTER TABLE "Part" ADD COLUMN     "argumentAgainst" TEXT[],
ADD COLUMN     "argumentFor" TEXT[],
ADD COLUMN     "script" TEXT,
ADD COLUMN     "speakingImageIds" TEXT[];
