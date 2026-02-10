const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function seed() {
    try {
        console.log("Seeding payments...");

        // Clear existing
        await prisma.paymentDetail.deleteMany({});

        const payments = [
            {
                transactionId: "TXN_SEED_001",
                userName: "Arun Kumar",
                planName: "Monthly Standard",
                amount: 999,
                date: new Date("2025-01-12"),
                method: "UPI",
                status: "Success",
            },
            {
                transactionId: "TXN_SEED_002",
                userName: "Priya Sharma",
                planName: "Monthly Premium",
                amount: 1999,
                date: new Date("2025-01-11"),
                method: "Card",
                status: "Success",
            },
            {
                transactionId: "TXN_SEED_003",
                userName: "Rahul Verma",
                planName: "Yearly Premium",
                amount: 4999,
                date: new Date("2025-02-10"),
                method: "Net Banking",
                status: "Success",
            },
            {
                transactionId: "TXN_SEED_004",
                userName: "Amit Shah",
                planName: "Monthly Standard",
                amount: 999,
                date: new Date("2025-03-05"),
                method: "UPI",
                status: "Success",
            },
            {
                transactionId: "TXN_SEED_005",
                userName: "Suresh Raina",
                planName: "Monthly Premium",
                amount: 1999,
                date: new Date("2026-01-05"),
                method: "UPI",
                status: "Success",
            }
        ];

        await prisma.paymentDetail.createMany({
            data: payments
        });

        console.log("Seeding completed successfully!");
    } catch (error) {
        console.error("Error seeding:", error);
    } finally {
        await prisma.$disconnect();
    }
}

seed();
