-- Update all users with NULL isActive to true
UPDATE "User" 
SET "isActive" = true 
WHERE "isActive" IS NULL;
