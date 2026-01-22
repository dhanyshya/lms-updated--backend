const prisma = require('../config/prisma');

/* GET ALL CATEGORIES */
exports.getAllCategories = async (req, res) => {
    try {
        const categories = await prisma.category.findMany({
            orderBy: {
                id: 'asc' // Or 'name', depending on desired order. 'asc' by ID usually keeps Class 1, 2... in order if inserted sequentially.
            }
        });

        res.json({
            message: 'Categories fetched successfully',
            categories
        });
    } catch (error) {
        console.error('Get all categories error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};
