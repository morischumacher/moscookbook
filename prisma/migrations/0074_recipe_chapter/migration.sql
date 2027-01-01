-- The chapter a recipe stands in, once somebody has confirmed it. Additive: one column, nothing existing changes.
ALTER TABLE "Recipe" ADD COLUMN "chapter" TEXT;
