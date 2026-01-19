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

        console.log(`[DEBUG] Toggling status for User ${userId} to ${isActive}`);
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

// Upload Avatar
const uploadAvatar = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: 'No file uploaded' });
        }

        // The file is already saved by multer middleware
        // Construct the public URL (assuming express static serves public folder)
        // Adjust the path based on how you serve static files. 
        // If 'public' is served at root, then: /uploads/filename
        const avatarUrl = `/uploads/${req.file.filename}`;

        // If we want to save this to the DB immediately associated with a user, we need userId in body
        // But the middleware might handle specific user association or specific updates
        // Based on previous contexts, let's assume this might be just an upload that returns the URL
        // OR checks for userId.

        // If userId is provided in body, update user
        if (req.body.userId) {
            await prisma.userInfo.upsert({
                where: { userId: parseInt(req.body.userId) },
                create: {
                    userId: parseInt(req.body.userId),
                    profilepic: avatarUrl
                },
                update: {
                    profilepic: avatarUrl
                }
            });
        }

        res.json({
            message: 'Avatar uploaded successfully',
            filePath: avatarUrl
        });

    } catch (error) {
        console.error('Upload avatar error:', error);
        res.status(500).json({ message: 'Server error during upload' });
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
    createAdmin,
    uploadAvatar
};
