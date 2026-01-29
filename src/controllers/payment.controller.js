const prisma = require('../config/prisma');

const getAllPayments = async (req, res) => {
    try {
        const payments = await prisma.paymentDetail.findMany({
            include: {
                user: {
                    select: {
                        name: true
                    }
                }
            },
            orderBy: {
                date: 'desc'
            }
        });

        // Map data to ensure userName is prioritized from the relation if available
        const formattedPayments = payments.map(payment => ({
            ...payment,
            userName: payment.user?.name || payment.userName
        }));

        res.json(formattedPayments);
    } catch (error) {
        console.error("Error fetching payments:", error);
        res.status(500).json({ error: 'Error fetching payments' });
    }
};

const seedPayments = async (req, res) => {
    try {
        // Delete all existing payments to ensure fresh seed with plan names
        await prisma.paymentDetail.deleteMany({});

        // Use user ID 28 (reshma) for seeding
        const initialPayments = [
            {
                transactionId: "TXN001",
                userId: 28,
                userName: "reshma",
                planName: "Monthly Standard",
                amount: 999,
                date: new Date("2025-01-05"),
                method: "UPI",
                status: "Success",
            },
            {
                transactionId: "TXN002",
                userId: 28,
                userName: "reshma",
                planName: "Yearly Premium",
                amount: 4999,
                date: new Date("2025-01-03"),
                method: "Card",
                status: "Failed",
            },
            {
                transactionId: "TXN003",
                userName: "Rahul Verma",
                planName: "Monthly Premium",
                amount: 1999,
                date: new Date("2025-02-02"),
                method: "Net Banking",
                status: "Success",
            },
            {
                transactionId: "TXN004",
                userName: "ram",
                planName: "Monthly Standard",
                amount: 999,
                date: new Date("2025-01-02"),
                method: "Net Banking",
                status: "Success",
            },
        ];

        await prisma.paymentDetail.createMany({
            data: initialPayments
        });

        res.json({ message: 'Payments seeded successfully' });
    } catch (error) {
        console.error("Error seeding payments:", error);
        res.status(500).json({ error: 'Error seeding payments' });
    }
};

module.exports = {
    getAllPayments,
    seedPayments
};
