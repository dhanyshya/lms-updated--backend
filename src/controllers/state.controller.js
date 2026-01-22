const prisma = require('../config/prisma');

/* GET ALL STATES */
exports.getAllStates = async (req, res) => {
    try {
        const states = await prisma.state.findMany({
            orderBy: {
                name: 'asc'
            }
        });

        res.json({
            message: 'States fetched successfully',
            states
        });
    } catch (error) {
        console.error('Get all states error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

/* GET MEDIUMS BY STATE */
exports.getMediumsByState = async (req, res) => {
    const { stateId } = req.params;

    try {
        if (!stateId) {
            return res.status(400).json({ message: 'State ID is required' });
        }

        const mediums = await prisma.medium.findMany({
            where: {
                stateId: parseInt(stateId)
            },
            orderBy: {
                name: 'asc'
            }
        });

        res.json({
            message: 'Mediums fetched successfully',
            mediums
        });
    } catch (error) {
        console.error('Get mediums by state error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};
