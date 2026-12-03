-- CreateEnum
CREATE TYPE "TfVariant" AS ENUM ('INFORMATION', 'VIEWS');

-- AlterTable
ALTER TABLE "Question" ADD COLUMN     "maxWords" INTEGER,
ADD COLUMN     "tfVariant" "TfVariant";
