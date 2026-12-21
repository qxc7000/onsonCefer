-- AlterTable
ALTER TABLE "Paper" ADD COLUMN     "mockName" TEXT;

-- Existing papers are named "Mock 1 — Listening". The student-facing half
-- is what comes before the dash; a title without one is already a name.
UPDATE "Paper"
SET "mockName" = btrim(split_part("title", '—', 1))
WHERE btrim(split_part("title", '—', 1)) <> '';
