-- PLAN L-7: password sign-in can be switched off per account. Additive; every existing account keeps it on.
ALTER TABLE "User" ADD COLUMN "passwordEnabled" BOOLEAN NOT NULL DEFAULT true;
