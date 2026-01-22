const prisma = require('../config/prisma');

/* GET ALL EXAMS */
exports.getAllExams = async (req, res) => {
    try {
        const exams = await prisma.exam.findMany({
            orderBy: {
                name: 'asc'
            }
        });

        res.json({
            message: 'Exams fetched successfully',
            exams
        });
    } catch (error) {
        console.error('Get all exams error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};
