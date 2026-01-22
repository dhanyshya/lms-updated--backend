const prisma = require('../config/prisma');

/* CREATE/UPDATE ACADEMIC PROFILE */
/* CREATE/UPDATE ACADEMIC PROFILE */
exports.saveAcademicProfile = async (req, res) => {
    const { userId, classLevel, board, state, medium, stream, examType, schoolName } = req.body;

    try {
        // Validate required fields
        if (!userId) {
            return res.status(400).json({ message: 'User ID is required' });
        }

        // Check if user exists
        const user = await prisma.user.findUnique({
            where: { id: parseInt(userId) }
        });

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Determine target role based on input
        let targetRole = null;
        if (examType) {
            // If exam type is provided (e.g. NEET, JEE), they are an Aspirant
            targetRole = 'aspirant';
        } else if (classLevel) {
            targetRole = 'student';
        }

        // If a role change is implied, update the User record first
        if (targetRole) {
            await prisma.user.update({
                where: { id: parseInt(userId) },
                data: { role: targetRole }
            });
        }

        // Create or update academic profile
        const academicProfile = await prisma.userAcademicProfile.upsert({
            where: { userId: parseInt(userId) },
            update: {
                classLevel: classLevel ? parseInt(classLevel) : null,
                board: board || null,
                state: state || null,
                medium: medium || null,
                stream: stream || null,
                examType: examType || null,
                schoolName: schoolName === undefined ? undefined : (schoolName || null)
            },
            create: {
                userId: parseInt(userId),
                classLevel: classLevel ? parseInt(classLevel) : null,
                board: board || null,
                state: state || null,
                medium: medium || null,
                stream: stream || null,
                examType: examType || null,
                schoolName: schoolName || null
            }
        });

        res.json({
            message: 'Academic profile saved successfully',
            profile: academicProfile
        });

    } catch (error) {
        console.error('Save academic profile error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

/*  GET ACADEMIC PROFILE */
exports.getAcademicProfile = async (req, res) => {
    const { userId } = req.params;

    try {
        const profile = await prisma.userAcademicProfile.findUnique({
            where: { userId: parseInt(userId) }
        });

        if (!profile) {
            return res.status(404).json({ message: 'Academic profile not found' });
        }

        res.json({ profile });

    } catch (error) {
        console.error('Get academic profile error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

/*   UPDATE CLASS LEVEL  */
exports.updateClassLevel = async (req, res) => {
    const { userId, classLevel } = req.body;

    try {
        if (!userId || !classLevel) {
            return res.status(400).json({ message: 'User ID and class level are required' });
        }

        const profile = await prisma.userAcademicProfile.upsert({
            where: { userId: parseInt(userId) },
            update: { classLevel: parseInt(classLevel) },
            create: {
                userId: parseInt(userId),
                classLevel: parseInt(classLevel)
            }
        });

        res.json({
            message: 'Class level updated successfully',
            profile
        });

    } catch (error) {
        console.error('Update class level error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

/*  UPDATE BOARD SELECTION  */
exports.updateBoardSelection = async (req, res) => {
    const { userId, board, state, medium } = req.body;

    try {
        if (!userId || !board) {
            return res.status(400).json({ message: 'User ID and board are required' });
        }

        const profile = await prisma.userAcademicProfile.upsert({
            where: { userId: parseInt(userId) },
            update: {
                board,
                state: state || null,
                medium: medium || null
            },
            create: {
                userId: parseInt(userId),
                board,
                state: state || null,
                medium: medium || null
            }
        });

        res.json({
            message: 'Board selection saved successfully',
            profile
        });

    } catch (error) {
        console.error('Update board selection error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

/*  UPDATE EXAM TYPE  */
exports.updateExamType = async (req, res) => {
    const { userId, examType } = req.body;

    try {
        if (!userId || !examType) {
            return res.status(400).json({ message: 'User ID and exam type are required' });
        }

        const profile = await prisma.userAcademicProfile.upsert({
            where: { userId: parseInt(userId) },
            update: { examType },
            create: {
                userId: parseInt(userId),
                examType
            }
        });

        res.json({
            message: 'Exam type updated successfully',
            profile
        });

    } catch (error) {
        console.error('Update exam type error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

/*  UPDATE STATE AND MEDIUM  */
exports.updateStateAndMedium = async (req, res) => {
    const { userId, state, medium } = req.body;

    try {
        if (!userId || !state || !medium) {
            return res.status(400).json({ message: 'User ID, state, and medium are required' });
        }

        const profile = await prisma.userAcademicProfile.upsert({
            where: { userId: parseInt(userId) },
            update: {
                state,
                medium
            },
            create: {
                userId: parseInt(userId),
                state,
                medium
            }
        });

        res.json({
            message: 'State and medium updated successfully',
            profile
        });

    } catch (error) {
        console.error('Update state and medium error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

module.exports = {
    saveAcademicProfile: exports.saveAcademicProfile,
    getAcademicProfile: exports.getAcademicProfile,
    updateClassLevel: exports.updateClassLevel,
    updateBoardSelection: exports.updateBoardSelection,
    updateExamType: exports.updateExamType,
    updateStateAndMedium: exports.updateStateAndMedium
};
