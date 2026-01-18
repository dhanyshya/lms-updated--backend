const prisma = require("../config/prisma")


const getAllUsers = async (req, res) => {
    try {
        const users = await prisma.user.findMany({
            select: {
                id: true,
                email: true,
                name: true,
                role: true,
                // Do not return password
                // Add other fields as needed based on schema
                // phone: true, // Note: Schema doesn't have phone yet, need to check if we can add it or mock it if needed for now.
                // The frontend expects: id, name, email, phone, role, status, plan
                // The schema has: id, email, password, name, age, address, role, createdAt
            }
        });

        // Transform data to match frontend expectations if necessary
        const formattedUsers = users.map(user => ({
            ...user,
            phone: "-", // Placeholder as schema lacks phone
            status: "Active", // Placeholder
            plan: user.role === 'admin' ? '-' : 'Standard' // Placeholder
        }));

        res.json(formattedUsers);
    } catch (error) {
        res.status(500).json({ error: 'Error fetching users' });
    }
};

const getUserStats = async (req, res) => {
    try {
        const count = await prisma.user.count();

        // Count students
        // Note: Check role text casing (e.g. "student" or "Student") in DB. Assuming "student" (lowercase) based on schema default.
        // But dummy data had "Student", so be careful.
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

// Update user profile
const updateUserProfile = async (req, res) => {
    const { userId, name, age, gender, phone, category, schoolName, state, district, pincode, profilepic } = req.body;

    try {
        if (!userId) {
            return res.status(400).json({ message: 'User ID is required' });
        }

        // Build update data object
        const updateData = {};
        if (name !== undefined) updateData.name = name;
        if (age !== undefined) updateData.age = age ? parseInt(age) : null;
        if (gender !== undefined) updateData.gender = gender;
        if (phone !== undefined) updateData.phone = phone ? BigInt(phone) : null;

        // Handle Role update based on category
        // Note: Changing role might have implications, but user requested editable basic info.
        if (category !== undefined) {
            updateData.role = category.toLowerCase() === 'student' ? 'student' : 'aspirant';
        }

        const id = parseInt(userId);

        // Transaction to update all related tables
        const updatedUser = await prisma.$transaction(async (tx) => {
            // 1. Update User table
            const user = await tx.user.update({
                where: { id },
                data: updateData,
                include: {
                    userInfo: true,
                    academicProfile: true
                }
            });

            // 2. Upsert UserInfo (State, District, Pincode, ProfilePic)
            if (state !== undefined || district !== undefined || pincode !== undefined || profilepic !== undefined) {
                await tx.userInfo.upsert({
                    where: { userId: id },
                    create: {
                        userId: id,
                        state: state || null,
                        district: district || null,
                        pincode: pincode ? parseInt(pincode) : null,
                        profilepic: profilepic || null
                    },
                    update: {
                        state: state !== undefined ? state : undefined,
                        district: district !== undefined ? district : undefined,
                        pincode: pincode !== undefined ? (pincode ? parseInt(pincode) : null) : undefined,
                        profilepic: profilepic !== undefined ? profilepic : undefined
                    }
                });
            }

            // 3. Upsert UserAcademicProfile (School Name)
            // Only strictly needed if role is student, but we can store it regardless or check role.
            // Let's check the current role (or updated role)
            const currentRole = updateData.role || user.role;

            if (currentRole === 'student' && schoolName !== undefined) {
                await tx.userAcademicProfile.upsert({
                    where: { userId: id },
                    create: {
                        userId: id,
                        schoolName
                    },
                    update: {
                        schoolName
                    }
                });
            }

            // Return updated user with relation data re-fetched to be sure
            return await tx.user.findUnique({
                where: { id },
                include: {
                    userInfo: true,
                    academicProfile: true
                }
            });
        }, {
            maxWait: 10000, // Wait up to 10s for a connection (default 2s)
            timeout: 20000  // Transaction timeout 20s (default 5s)
        });

        // Format for response (BigInt to string, flatten structure)
        const userResponse = {
            id: updatedUser.id,
            email: updatedUser.email,
            name: updatedUser.name,
            role: updatedUser.role,
            age: updatedUser.age,
            gender: updatedUser.gender,
            phone: updatedUser.phone ? updatedUser.phone.toString() : null,
            state: updatedUser.userInfo?.state || null,
            district: updatedUser.userInfo?.district || null,
            pincode: updatedUser.userInfo?.pincode || null,
            schoolName: updatedUser.academicProfile?.schoolName || null,
            profilepic: updatedUser.userInfo?.profilepic || null
        };

        res.json({
            message: 'Profile updated successfully',
            user: userResponse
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

        await prisma.user.update({
            where: { id: parseInt(userId) },
            data: { lastLogin: new Date() }
        });

        res.json({ message: "Active status updated" });
    } catch (error) {
        // console.error("Heartbeat error:", error); // Silence logs to avoid spam
        res.status(500).json({ message: "Error updating status" });
    }
};

// Upload Avatar
const uploadAvatar = (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: 'No file uploaded' });
        }

        // Construct public URL
        // Assuming server runs on localhost:5000 or similar, but relative path is safer for frontend 
        // to reconstruct or return full URL if we know the domain.
        // For now, let's return the relative path that matches the static serve route.
        const fileUrl = `/uploads/${req.file.filename}`;

        res.json({
            message: 'File uploaded successfully',
            url: fileUrl
        });
    } catch (error) {
        console.error('Upload avatar error:', error);
        res.status(500).json({ message: 'Error uploading file' });
    }
};

module.exports = {
    getAllUsers,
    getUserStats,
    deleteUser,
    updateUserProfile,
    getClassWiseStats,
    updateActiveStatus,
    uploadAvatar
};
