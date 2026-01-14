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
        const otpExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 mins

        // Transaction to create user and token record
        const newUser = await prisma.$transaction(async (prisma) => {
            const user = await prisma.user.create({
                data: {
                    email,
                    password: hashedPassword,
                    name,
                    age: parseInt(age),
                    address,
                    isVerified: false
                },
            });

            await prisma.token.create({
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

        res.status(201).json({ message: 'OTP sent to email', userId: newUser.id, requiresOtp: true });
    } catch (error) {
        console.error('Signup error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.verifyOtp = async (req, res) => {
    const { email, otp } = req.body;
    try {
        const user = await prisma.user.findUnique({
            where: { email },
            include: { token: true } // Include token relation
        });

        if (!user) {
            return res.status(400).json({ message: 'User not found' });
        }

        const tokenRecord = user.token;

        if (!tokenRecord || tokenRecord.otp !== otp || tokenRecord.otpExpires < new Date()) {
            return res.status(400).json({ message: 'Invalid or expired OTP' });
        }

        // Verify user and clear OTP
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

        res.json({ message: 'Email verified successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.login = async (req, res) => {
    const { email, password } = req.body;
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

        // REMOVED strict admin check here to allow student login on their app

        if (!user.isVerified) {
            return res.status(403).json({ message: 'Email not verified', requiresOtp: true });
        }

        // Update lastLogin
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
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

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
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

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

exports.googleAuth = async (req, res) => {
    const { email, name, googleId } = req.body;
    try {
        let user = await prisma.user.findUnique({
            where: { email },
        });

        if (!user) {
            user = await prisma.user.create({
                data: {
                    email,
                    name,
                    role: 'student', // Ensure role is student
                    password: "", // Default for Google Auth
                    age: 0, // Set to null to trigger onboarding
                    address: "",
                    isVerified: true, // Google confirmed it
                },
            });
        }

        // Ensure isVerified is true for existing Google users (optional but good)
        if (!user.isVerified) {
            await prisma.user.update({
                where: { email },
                data: { isVerified: true }
            });
        }

        const requiresOnboarding = user.age === 0 || user.address === "";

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
