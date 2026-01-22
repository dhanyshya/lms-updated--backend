const prisma = require('../config/prisma');

/* GET ALL STREAMS */
exports.getAllStreams = async (req, res) => {
    try {
        const streams = await prisma.stream.findMany({
            orderBy: {
                name: 'asc'
            }
        });

        res.json({
            message: 'Streams fetched successfully',
            streams
        });
    } catch (error) {
        console.error('Get all streams error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};
