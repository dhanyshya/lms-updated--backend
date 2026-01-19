const prisma = require("../config/prisma")


const getAllUsers = async (req, res) => {
    try {
        const users = await prisma.user.findMany({
            select: {
                id: true,
                email: true,
                name: true,
                role: true,
                phone: true,
                isActive: true,
                academicProfile: {
                    select: {
                        classLevel: true,
                        examType: true
                    }
                }
            }
        });

        // Transform data to match frontend expectations if necessary
        const formattedUsers = users.map(user => {
            let classOrExam = "-";
            // console.log(`[DEBUG] User ${user.id} (${user.name}): profile found?`, !!user.academicProfile); 
            if (user.academicProfile) {
                // console.log(`[DEBUG] Profile data:`, user.academicProfile);
                if (user.academicProfile.examType) {
                    classOrExam = user.academicProfile.examType.toUpperCase();
                } else if (user.academicProfile.classLevel) {
                    classOrExam = `Class ${user.academicProfile.classLevel}`;
                }
            }
            return {
                ...user,
                phone: user.phone ? user.phone.toString() : "-",
                plan: user.role === 'admin' ? '-' : 'Standard', // Placeholder
                classOrExam
            };
        });

        // console.log("[DEBUG] Sample formatted user:", formattedUsers[0]);

        res.json(formattedUsers);
    } catch (error) {
        res.status(500).json({ error: 'Error fetching users' });
    }
};

const getUserStats = async (req, res) => {
    try {
        const count = await prisma.user.count();


        // Let's matching both for safety or use case-insensitive if possible, but distinct count is okay.
        // Schema default is "student".
        const studentCount = await prisma.user.count({
            where: {
                role: {
                    equals: 'student',
                    mode: 'insensitive'
                }
            }
        });

        // Count users active in the last 1 minute for "Live" status (Excluding Admins)
        const oneMinuteAgo = new Date(Date.now() - 1 * 60 * 1000);
        const activeUsers = await prisma.user.findMany({
            where: {
                lastLogin: {
                    gte: oneMinuteAgo
                },
                role: {
                    not: 'admin' // Exclude admins
                }
            },
            select: {
                id: true,
                role: true
            }
        });

        const activeCount = activeUsers.length;
        // Count active students specifically
        const activeStudentCount = activeUsers.filter(u => u.role.toLowerCase() === 'student').length;

        res.json({ count, studentCount, activeCount, activeStudentCount });
    } catch (error) {
        console.error("Error in getUserStats:", error);
        res.status(500).json({ error: 'Error fetching user stats', details: error.message });
    }
};

const deleteUser = async (req, res) => {
    const { id } = req.params;
    // Allow reason from body OR query parameter as fallback
    const reason = req.body.reason || req.query.reason;

    console.log(`[DEBUG] deleteUser called for ID: ${id}`);
    console.log(`[DEBUG] Request Body:`, req.body);

    try {
        const userId = parseInt(id);

        // Find user to get email
        const user = await prisma.user.findUnique({
            where: { id: userId }
        });

        if (!user) {
            console.log(`[DEBUG] User not found: ${userId}`);
            return res.status(404).json({ error: 'User not found' });
        }

        // Delete user
        await prisma.user.delete({
            where: { id: userId }
        });
        console.log(`[DEBUG] User deleted from DB: ${userId}`);

        // Send Email if transporter is configured
        const nodemailer = require('nodemailer');

        try {
            console.log(`[DEBUG] Configuring Transporter. Host: ${process.env.SMTP_HOST}`);
            const transporter = nodemailer.createTransport({
                service: "gmail",
                auth: {
                    user: process.env.EMAIL_USER,
                    pass: process.env.EMAIL_PASS,
                },
            });

            const emailText = `Dear ${user.name},\n\nYour account has been deleted from our system.\n\nReason: ${reason || 'No specific reason provided.'}\n\nIf you believe this is a mistake, please contact support.\n\nRegards,\nLMS Admin Team`;

            const mailOptions = {
                from: process.env.EMAIL_USER, // sender address
                to: user.email, // list of receivers
                subject: "Account Deletion Notification - LMS Admin",
                text: emailText,
            };

            const info = await transporter.sendMail(mailOptions);
            console.log(`[DEBUG] Email sent: ${info.messageId}`);

        } catch (emailError) {
            console.error('[DEBUG] Error sending email:', emailError);
            // Don't fail the request if email fails, but log it
        }

        res.json({ message: 'User deleted successfully' });

    } catch (error) {
        console.error("[DEBUG] Delete Error:", error);
        res.status(500).json({ error: 'Error deleting user' });
    }
};

// Update user profile (name, age, address)
const updateUserProfile = async (req, res) => {
    const { userId, name, age, address } = req.body;

    try {
        if (!userId) {
            return res.status(400).json({ message: 'User ID is required' });
        }

        // Build update data object with only provided fields
        const updateData = {};
        if (name !== undefined) updateData.name = name;
        if (age !== undefined) updateData.age = age ? parseInt(age) : null;
        if (address !== undefined) updateData.address = address;

        const updatedUser = await prisma.user.update({
            where: { id: parseInt(userId) },
            data: updateData,
            select: {
                id: true,
                email: true,
                name: true,
                age: true,
                address: true,
                role: true
            }
        });

        res.json({
            message: 'Profile updated successfully',
            user: updatedUser
        });

    } catch (error) {
        console.error('Update profile error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Get class-wise user stats for graph
const getClassWiseStats = async (req, res) => {
    try {
        const stats = {
            "Class 1–5": 0,
            "Class 6–8": 0,
            "Class 9–10": 0,
            "Class 11–12": 0,
            "Competitive Exams": 0
        };

        const profiles = await prisma.userAcademicProfile.findMany({
            select: {
                classLevel: true,
                examType: true
            }
        });

        const competitiveExams = ['neet', 'jee', 'banking', 'upsc'];

        profiles.forEach(p => {
            // Check for competitive exams first
            if (p.examType && competitiveExams.includes(p.examType.toLowerCase())) {
                stats["Competitive Exams"]++;
            }
            // Then check class levels
            else if (p.classLevel) {
                if (p.classLevel >= 1 && p.classLevel <= 5) stats["Class 1–5"]++;
                else if (p.classLevel >= 6 && p.classLevel <= 8) stats["Class 6–8"]++;
                else if (p.classLevel >= 9 && p.classLevel <= 10) stats["Class 9–10"]++;
                else if (p.classLevel >= 11 && p.classLevel <= 12) stats["Class 11–12"]++;
            }
        });

        // Format for frontend graph series
        // Categories: ["Class 1–5", "Class 6–8", "Class 9–10", "Class 11–12", "Competitive Exams"]
        const data = [
            stats["Class 1–5"],
            stats["Class 6–8"],
            stats["Class 9–10"],
            stats["Class 11–12"],
            stats["Competitive Exams"]
        ];

        res.json({ series: [{ name: "Users", data }] });

    } catch (error) {
        console.error("Error in getClassWiseStats:", error);
        res.status(500).json({ error: 'Error fetching class-wise stats', details: error.message });
    }
};

// Update active status (Heartbeat)
const updateActiveStatus = async (req, res) => {
    const { userId } = req.body;
    try {
        if (!userId) return res.status(400).json({ message: "User ID required" });

        const updatedUser = await prisma.user.update({
            where: { id: parseInt(userId) },
            data: { lastLogin: new Date() },
            select: { isActive: true }
        });

        if (!updatedUser.isActive) {
            return res.status(403).json({ message: "Account disabled", isActive: false });
        }

        res.json({ message: "Active status updated", isActive: true });
    } catch (error) {
        // console.error("Heartbeat error:", error); // Silence logs to avoid spam
        res.status(500).json({ message: "Error updating status" });
    }
};

// Toggle user account status (Enable/Disable)
const toggleAccountStatus = async (req, res) => {
    const { userId, isActive, reason } = req.body;

    try {
        if (!userId) return res.status(400).json({ message: "User ID required" });

        const user = await prisma.user.findUnique({ where: { id: parseInt(userId) } });
        if (!user) return res.status(404).json({ message: "User not found" });

        await prisma.user.update({
            where: { id: parseInt(userId) },
            data: { isActive: isActive }
        });

        // Send email if disabling
        if (isActive === false) {
            const nodemailer = require('nodemailer');
            try {
                const transporter = nodemailer.createTransport({
                    service: "gmail",
                    auth: {
                        user: process.env.EMAIL_USER,
                        pass: process.env.EMAIL_PASS,
                    },
                });

                const emailText = `Dear ${user.name},\n\nYour account has been disabled by the administrator.\n\nReason: ${reason || 'No specific reason provided.'}\n\nIf you believe this is a mistake, please contact support.\n\nRegards,\nLMS Admin Team`;

                await transporter.sendMail({
                    from: process.env.EMAIL_USER,
                    to: user.email,
                    subject: "Account Status Notification - LMS Admin",
                    text: emailText,
                });
            } catch (emailError) {
                console.error('[DEBUG] Error sending email:', emailError);
            }
        }

        res.json({ message: `User ${isActive ? 'enabled' : 'disabled'} successfully` });
    } catch (error) {
        console.error("Error toggling status:", error);
        res.status(500).json({ message: "Error updating status", error: error.message });
    }
};

const bcrypt = require('bcryptjs');

// Create Admin User
const createAdmin = async (req, res) => {
    const { name, email, password, phone } = req.body;

    try {
        // Validation
        if (!name || !email || !password || !phone) {
            return res.status(400).json({ message: 'All fields are required' });
        }

        // Check if user exists
        const existingUser = await prisma.user.findUnique({
            where: { email },
        });

        if (existingUser) {
            return res.status(400).json({ message: 'User already exists' });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Create Admin
        const newAdmin = await prisma.user.create({
            data: {
                name,
                email,
                password: hashedPassword,
                phone: BigInt(phone), // Ensure phone is stored as BigInt
                role: 'admin',
                isVerified: true,
                isActive: true
            }
        });

        // Convert BigInt to string for JSON response
        const adminResponse = {
            ...newAdmin,
            phone: newAdmin.phone.toString()
        };

        res.status(201).json({ message: 'Admin created successfully', user: adminResponse });

    } catch (error) {
        console.error('Create admin error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

module.exports = {
    getAllUsers,
    getUserStats,
    deleteUser,
    updateUserProfile,
    getClassWiseStats,
    updateActiveStatus,
    toggleAccountStatus,
    createAdmin
};
