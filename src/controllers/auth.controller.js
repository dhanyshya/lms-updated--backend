const prisma = require('../config/prisma');
const bcrypt = require('bcryptjs');
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    },
});

/* ===================== SIGNUP ===================== */
exports.signup = async (req, res) => {
    const { email, password, name, age, address } = req.body;

    try {
        const existingUser = await prisma.user.findUnique({
            where: { email },
        });

        if (existingUser) {
            return res.status(400).json({ message: 'User already exists' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        const otpExpires = new Date(Date.now() + 10 * 60 * 1000);

        const newUser = await prisma.$transaction(async (tx) => {
            const user = await tx.user.create({
                data: {
                    email,
                    password: hashedPassword,
                    name,
                    age: parseInt(age),
                    address,
                    isVerified: false
                },
            });

            await tx.token.create({
                data: {
                    userId: user.id,
                    otp,
                    otpExpires
                }
            });

            return user;
        });

        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: email,
            subject: 'LMS Email Verification',
            text: `Your OTP is ${otp}`,
        });

        res.status(201).json({
            message: 'OTP sent to email',
            userId: newUser.id,
            requiresOtp: true
        });

    } catch (error) {
        console.error('Signup error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

/* ===================== VERIFY OTP ===================== */
exports.verifyOtp = async (req, res) => {
    const { email, otp } = req.body;

    try {
        const user = await prisma.user.findUnique({
            where: { email },
            include: { token: true }
        });

        if (!user) {
            return res.status(400).json({ message: 'User not found' });
        }

        const tokenRecord = user.token;

        if (!tokenRecord || tokenRecord.otp !== otp || tokenRecord.otpExpires < new Date()) {
            return res.status(400).json({ message: 'Invalid or expired OTP' });
        }

        await prisma.$transaction([
            prisma.user.update({
                where: { email },
                data: { isVerified: true },
            }),
            prisma.token.update({
                where: { userId: user.id },
                data: { otp: null, otpExpires: null }
            })
        ]);

        // Update lastLogin for the user
        await prisma.user.update({
            where: { email },
            data: { lastLogin: new Date() }
        });

        // Return complete user object for auto-login
        res.json({
            message: 'Email verified successfully',
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role
            }
        });

    } catch (error) {
        console.error('Verify OTP error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

/* ===================== LOGIN ===================== */
exports.login = async (req, res) => {
    const { email, password } = req.body;

    if (email === process.env.SUPER_ADMIN_EMAIL) {
        const isMatch = await bcrypt.compare(password, process.env.SUPER_ADMIN_PASSWORD_HASH);

        if (isMatch) {
            return res.json({
                message: 'Login successful',
                user: {
                    id: 'super-admin-id', // Hardcoded ID for super admin
                    email: email,
                    name: 'Super Admin',
                    role: 'admin'
                }
            });
        }

        // If email matches but password doesn't, return invalid credentials immediately
        return res.status(401).json({ message: 'Invalid credentials' });
    }

    try {
        const user = await prisma.user.findUnique({
            where: { email },
        });

        if (!user) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        if (!user.isVerified) {
            return res.status(403).json({
                message: 'Email not verified',
                requiresOtp: true
            });
        }

        await prisma.user.update({
            where: { id: user.id },
            data: { lastLogin: new Date() }
        });

        res.json({
            message: 'Login successful',
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role
            }
        });

    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

/* ===================== CHECK EMAIL ===================== */
exports.checkEmail = async (req, res) => {
    const { email } = req.body;

    try {
        const user = await prisma.user.findUnique({
            where: { email },
        });

        if (user) {
            return res.json({ exists: true, message: 'User already exists' });
        }

        res.json({ exists: false, message: 'Email available' });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
};

/* ===================== UPDATE ROLE ===================== */
exports.updateRole = async (req, res) => {
    const { email, role } = req.body;

    try {
        const user = await prisma.user.update({
            where: { email },
            data: { role },
        });

        res.json({ message: 'Role updated successfully', user });

    } catch (error) {
        console.error('Update role error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

/* ===================== GOOGLE AUTH ===================== */
exports.googleAuth = async (req, res) => {
    const { email, name } = req.body;

    try {
        let user = await prisma.user.findUnique({
            where: { email },
        });

        if (!user) {
            user = await prisma.user.create({
                data: {
                    email,
                    name,
                    role: 'student',
                    password: '',
                    age: 0,
                    address: '',
                    isVerified: true,
                },
            });
        }

        if (!user.isVerified) {
            await prisma.user.update({
                where: { email },
                data: { isVerified: true }
            });
        }

        // Update lastLogin for Google Auth to appear as Active
        await prisma.user.update({
            where: { email },
            data: { lastLogin: new Date() }
        });

        const requiresOnboarding = user.age === 0 || user.address === '';

        res.json({
            message: 'Google login successful',
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role
            },
            requiresOnboarding
        });

    } catch (error) {
        console.error('Google auth error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

/* ===================== COMPLETE PROFILE ===================== */
exports.completeProfile = async (req, res) => {
    const { email, age, address } = req.body;

    try {
        const user = await prisma.user.update({
            where: { email },
            data: {
                age: parseInt(age),
                address
            },
        });

        res.json({ message: 'Profile updated successfully', user });

    } catch (error) {
        console.error('Complete profile error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

/* ===================== REQUEST PASSWORD RESET ===================== */
exports.requestPasswordReset = async (req, res) => {
    const { email } = req.body;

    try {
        const user = await prisma.user.findUnique({ where: { email } });

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const resetToken = Math.floor(100000 + Math.random() * 900000).toString();
        const resetTokenExpires = new Date(Date.now() + 10 * 60 * 1000);

        await prisma.token.upsert({
            where: { userId: user.id },
            update: { resetToken, resetTokenExpires },
            create: { userId: user.id, resetToken, resetTokenExpires }
        });

        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: email,
            subject: 'Password Reset Code',
            text: `Your password reset code is ${resetToken}. This code will expire in 10 minutes.`,
        });

        res.json({ message: 'Reset code sent to email' });

    } catch (error) {
        console.error('Request password reset error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

/* ===================== RESET PASSWORD ===================== */
exports.resetPassword = async (req, res) => {
    const { email, resetToken, newPassword } = req.body;

    try {
        const user = await prisma.user.findUnique({ where: { email } });

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const tokenRecord = await prisma.token.findFirst({
            where: {
                userId: user.id,
                resetToken,
                resetTokenExpires: { gte: new Date() }
            }
        });

        if (!tokenRecord) {
            return res.status(400).json({ message: 'Invalid or expired reset code' });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);

        await prisma.user.update({
            where: { email },
            data: { password: hashedPassword },
        });

        await prisma.token.delete({
            where: { id: tokenRecord.id }
        });

        res.json({ message: 'Password reset successfully' });

    } catch (error) {
        console.error('Reset password error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};


/* ===================== LOGOUT ===================== */
exports.logout = async (req, res) => {
    const { email } = req.body;

    if (!email) {
        return res.status(400).json({ message: 'Email is required for logout' });
    }

    try {
        // Find user
        const user = await prisma.user.findUnique({
            where: { email },
        });

        if (!user) {
            // Even if user not found, returning success is safer for security/idempotency
            return res.json({ message: 'Logout successful' });
        }

        // Set lastLogin to 1 hour ago to ensure they are NOT counted as active (5 min window)
        const pastDate = new Date(Date.now() - 60 * 60 * 1000);

        await prisma.user.update({
            where: { email },
            data: { lastLogin: pastDate }
        });

        res.json({ message: 'Logout successful' });

    } catch (error) {
        console.error('Logout error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};
