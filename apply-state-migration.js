const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function applyMigration() {
    console.log('Manually applying State table migration...\n');

    try {
        // Create the state table
        await prisma.$executeRawUnsafe(`
            CREATE TABLE IF NOT EXISTS "state" (
                "id" SERIAL NOT NULL,
                "name" TEXT NOT NULL,
                "board_id" INTEGER NOT NULL,
                "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT "state_pkey" PRIMARY KEY ("id")
            );
        `);
        console.log('✓ Created state table');

        // Create unique index on name
        await prisma.$executeRawUnsafe(`
            CREATE UNIQUE INDEX IF NOT EXISTS "state_name_key" ON "state"("name");
        `);
        console.log('✓ Created unique index on name');

        // Add foreign key constraint
        await prisma.$executeRawUnsafe(`
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM pg_constraint WHERE conname = 'state_board_id_fkey'
                ) THEN
                    ALTER TABLE "state" ADD CONSTRAINT "state_board_id_fkey" 
                    FOREIGN KEY ("board_id") REFERENCES "Board"("id") ON DELETE CASCADE ON UPDATE CASCADE;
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

applyMigration();
