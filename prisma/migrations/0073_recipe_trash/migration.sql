-- LOOP-9: a deleted recipe goes to the trash first. Additive: two columns, nothing existing changes.
ALTER TABLE "Recipe" ADD COLUMN "deletedAt" TIMESTAMP(3);
ALTER TABLE "Recipe" ADD COLUMN "deletedDraft" BOOLEAN NOT NULL DEFAULT false;
