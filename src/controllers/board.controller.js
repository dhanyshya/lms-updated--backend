const prisma = require('../config/prisma');

/* GET ALL BOARDS */
exports.getAllBoards = async (req, res) => {
    try {
        const boards = await prisma.board.findMany({
            orderBy: {
                name: 'asc'
            }
        });

        res.json({
            message: 'Boards fetched successfully',
            boards
        });
    } catch (error) {
        console.error('Get all boards error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};
