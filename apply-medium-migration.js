const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function applyMediumMigration() {
    console.log('Manually applying Medium table migration...\n');

    try {
        // Create the medium table
        await prisma.$executeRawUnsafe(`
            CREATE TABLE IF NOT EXISTS "medium" (
                "id" SERIAL NOT NULL,
                "name" TEXT NOT NULL,
                "state_id" INTEGER NOT NULL,
                "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT "medium_pkey" PRIMARY KEY ("id")
            );
        `);
        console.log('✓ Created medium table');

        // Add foreign key constraint
        await prisma.$executeRawUnsafe(`
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM pg_constraint WHERE conname = 'medium_state_id_fkey'
                ) THEN
                    ALTER TABLE "medium" ADD CONSTRAINT "medium_state_id_fkey" 
                    FOREIGN KEY ("state_id") REFERENCES "state"("id") ON DELETE CASCADE ON UPDATE CASCADE;
                END IF;
            END $$;
        `);
        console.log('✓ Added foreign key constraint');

        console.log('\nMigration applied successfully!');
    } catch (error) {
        console.error('Error applying migration:', error);
    } finally {
        await prisma.$disconnect();
    }
}

applyMediumMigration();
