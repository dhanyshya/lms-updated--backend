const prisma = require('../config/prisma');
const fs = require('fs');
const path = require('path');
const { DeleteObjectCommand } = require("@aws-sdk/client-s3");
const { s3Client, BUCKET_NAME } = require("../config/s3.config");

// Helper to delete S3 object
const deleteS3Object = async (key) => {
    try {
        const command = new DeleteObjectCommand({
            Bucket: BUCKET_NAME,
            Key: key,
        });
        await s3Client.send(command);
    } catch (error) {
        console.error('Error deleting S3 object:', error);
    }
};

// Upload Syllabus
const uploadSyllabus = async (req, res) => {
    try {
        const { examId, existingPath, existingName } = req.body;
        const file = req.file;

        if (!file && !existingPath) {
            return res.status(400).json({ error: 'No file uploaded or provided' });
        }

        if (!examId) {
            if (file && file.key) await deleteS3Object(file.key);
            return res.status(400).json({ error: 'Exam ID is required' });
        }

        const filePathToSave = file ? file.location : existingPath;
        const fileNameToSave = file ? file.originalname : existingName;

        const newSyllabus = await prisma.examSyllabus.create({
            data: {
                examId: parseInt(examId),
                category: req.body.category || 'Aspirant',
                filePath: filePathToSave,
                fileName: fileNameToSave
            },
            include: {
                exam: true,
                categoryRel: true
            }
        });

        res.status(201).json(newSyllabus);

    } catch (error) {
        console.error('Error uploading syllabus:', error);
        if (req.file && req.file.key) {
            await deleteS3Object(req.file.key);
        }
        res.status(500).json({ error: 'Failed to upload syllabus' });
    }
};

// Get All Syllabi
const getSyllabi = async (req, res) => {
    try {
        const syllabi = await prisma.examSyllabus.findMany({
            include: {
                exam: true,
                categoryRel: true
            },
            orderBy: {
                createdAt: 'desc'
            }
        });
        res.json(syllabi);
    } catch (error) {
        console.error('Error fetching syllabi:', error);
        res.status(500).json({ error: 'Failed to fetch syllabi' });
    }
};

// Delete Syllabus
const deleteSyllabus = async (req, res) => {
    try {
        const { id } = req.params;
        const parsedId = parseInt(id);

        if (isNaN(parsedId)) {
            return res.status(400).json({ error: 'Invalid ID' });
        }

        const syllabus = await prisma.examSyllabus.findUnique({
            where: { id: parsedId }
        });

        if (!syllabus) {
            return res.status(404).json({ error: 'Syllabus not found' });
        }

        // Delete from S3 or local filesystem
        if (syllabus.filePath) {
            if (syllabus.filePath.startsWith('http')) {
                try {
                    const url = new URL(syllabus.filePath);
                    const key = url.pathname.startsWith('/' + BUCKET_NAME)
                        ? url.pathname.replace('/' + BUCKET_NAME + '/', '')
                        : url.pathname.substring(1);
                    await deleteS3Object(key);
                } catch (e) {
                    console.error('Failed to parse S3 URL for deletion:', syllabus.filePath);
                }
            } else {
                const fileName = path.basename(syllabus.filePath);
                const absolutePath = path.join(__dirname, '../../public/uploads', fileName);
                if (fs.existsSync(absolutePath)) {
                    fs.unlinkSync(absolutePath);
                }
            }
        }

        // Delete from DB
        await prisma.examSyllabus.delete({
            where: { id: parsedId }
        });

        res.json({ message: 'Syllabus deleted successfully' });

    } catch (error) {
        console.error('Error deleting syllabus:', error);
        res.status(500).json({ error: 'Failed to delete syllabus' });
    }
};

// Update Exam Syllabus
const updateSyllabus = async (req, res) => {
    try {
        const { id } = req.params;
        const parsedId = parseInt(id);

        if (isNaN(parsedId)) {
            return res.status(400).json({ error: 'Invalid ID' });
        }

        const { examId, category } = req.body;
        const file = req.file;

        const existingSyllabus = await prisma.examSyllabus.findUnique({
            where: { id: parsedId }
        });

        if (!existingSyllabus) {
            if (file && file.key) await deleteS3Object(file.key);
            return res.status(404).json({ error: 'Syllabus not found' });
        }

        let filePath = existingSyllabus.filePath;
        let fileName = existingSyllabus.fileName;

        if (file) {
            // Delete old file
            if (existingSyllabus.filePath) {
                if (existingSyllabus.filePath.startsWith('http')) {
                    try {
                        const url = new URL(existingSyllabus.filePath);
                        const key = url.pathname.startsWith('/' + BUCKET_NAME)
                            ? url.pathname.replace('/' + BUCKET_NAME + '/', '')
                            : url.pathname.substring(1);
                        await deleteS3Object(key);
                    } catch (e) {
                        console.error('Failed to parse old S3 URL for deletion:', existingSyllabus.filePath);
                    }
                } else {
                    const fileNameOld = path.basename(existingSyllabus.filePath);
                    const absolutePath = path.join(__dirname, '../../public/uploads', fileNameOld);
                    if (fs.existsSync(absolutePath)) {
                        fs.unlinkSync(absolutePath);
                    }
                }
            }
            filePath = file.location;
            fileName = file.originalname;
        }

        const updatedSyllabus = await prisma.examSyllabus.update({
            where: { id: parsedId },
            data: {
                examId: examId ? parseInt(examId) : existingSyllabus.examId,
                category: category || existingSyllabus.category,
                filePath,
                fileName
            },
            include: {
                exam: true,
                categoryRel: true
            }
        });

        res.json(updatedSyllabus);

    } catch (error) {
        console.error('Error updating exam syllabus:', error);
        if (req.file && req.file.key) {
            await deleteS3Object(req.file.key);
        }
        res.status(500).json({ error: 'Failed to update syllabus' });
    }
};

module.exports = {
    uploadSyllabus,
    getSyllabi,
    deleteSyllabus,
    updateSyllabus
};

