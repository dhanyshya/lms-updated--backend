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

// Upload Subject Syllabus
const uploadSyllabus = async (req, res) => {
    try {
        const { category, board, state, medium, stream, subjectName, existingPath, existingName } = req.body;
        const file = req.file;

        if (!file && !existingPath) {
            return res.status(400).json({ error: 'No file uploaded or provided' });
        }

        // multer-s3 provides file.location (URL) and file.key (S3 Key)
        const filePathToSave = file ? file.location : existingPath;
        const fileNameToSave = file ? file.originalname : existingName;

        // Validation: Category must be Class 1-12
        const classRegex = /^Class ([1-9]|1[0-2])$/;
        if (!classRegex.test(category)) {
            if (file && file.key) await deleteS3Object(file.key);
            return res.status(400).json({ error: 'Syllabus can only be uploaded for Classes 1-12' });
        }

        if (!board) {
            if (file && file.key) await deleteS3Object(file.key);
            return res.status(400).json({ error: 'Board is required' });
        }

        // Find optional mediumId if medium name is provided
        let mediumId = null;
        if (medium) {
            const mediumRecord = await prisma.medium.findFirst({
                where: { name: medium }
            });
            mediumId = mediumRecord ? mediumRecord.id : null;
        }

        const newSyllabus = await prisma.subjectSyllabus.create({
            data: {
                subjectName,
                category,
                board,
                state: state || null,
                medium: medium || null,
                stream: stream || null,
                mediumId,
                filePath: filePathToSave,
                fileName: fileNameToSave
            }
        });

        res.status(201).json(newSyllabus);

    } catch (error) {
        console.error('Error uploading subject syllabus:', error);
        if (req.file && req.file.key) {
            await deleteS3Object(req.file.key);
        }
        res.status(500).json({ error: 'Failed to upload syllabus' });
    }
};

// Get All Subject Syllabi
const getSyllabi = async (req, res) => {
    try {
        const syllabi = await prisma.subjectSyllabus.findMany({
            include: {
                boardRel: true,
                stateRel: true
            },
            orderBy: {
                createdAt: 'desc'
            }
        });
        res.json(syllabi);
    } catch (error) {
        console.error('Error fetching subject syllabi:', error);
        res.status(500).json({ error: 'Failed to fetch syllabi' });
    }
};

// Delete Subject Syllabus
const deleteSyllabus = async (req, res) => {
    try {
        const { id } = req.params;
        const parsedId = parseInt(id);

        if (isNaN(parsedId)) {
            return res.status(400).json({ error: 'Invalid ID' });
        }

        const syllabus = await prisma.subjectSyllabus.findUnique({
            where: { id: parsedId }
        });

        if (!syllabus) {
            return res.status(404).json({ error: 'Syllabus not found' });
        }

        // Delete from S3 or local filesystem
        if (syllabus.filePath) {
            if (syllabus.filePath.startsWith('http')) {
                // It's an S3 URL, try to extract key
                // S3 URL format: https://bucket.s3.region.amazonaws.com/key
                // Or: https://s3.region.amazonaws.com/bucket/key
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
                // Local file
                const fileName = path.basename(syllabus.filePath);
                const absolutePath = path.join(__dirname, '../../public/uploads', fileName);
                if (fs.existsSync(absolutePath)) {
                    fs.unlinkSync(absolutePath);
                }
            }
        }

        // Delete from DB
        await prisma.subjectSyllabus.delete({
            where: { id: parsedId }
        });

        res.json({ message: 'Syllabus deleted successfully' });

    } catch (error) {
        console.error('Error deleting subject syllabus:', error);
        res.status(500).json({ error: 'Failed to delete syllabus' });
    }
};

// Update Subject Syllabus
const updateSyllabus = async (req, res) => {
    try {
        const { id } = req.params;
        const parsedId = parseInt(id);

        if (isNaN(parsedId)) {
            return res.status(400).json({ error: 'Invalid ID' });
        }

        const { category, board, state, medium, stream, subjectName } = req.body;
        const file = req.file;

        const existingSyllabus = await prisma.subjectSyllabus.findUnique({
            where: { id: parsedId }
        });

        if (!existingSyllabus) {
            if (file && file.key) await deleteS3Object(file.key);
            return res.status(404).json({ error: 'Syllabus not found' });
        }

        let filePath = existingSyllabus.filePath;
        let fileName = existingSyllabus.fileName;

        // If new file uploaded, delete old and update path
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
                    const oldAbsolutePath = path.join(__dirname, '../../public/uploads', path.basename(existingSyllabus.filePath));
                    if (fs.existsSync(oldAbsolutePath)) {
                        fs.unlinkSync(oldAbsolutePath);
                    }
                }
            }
            filePath = file.location;
            fileName = file.originalname;
        }

        // Find optional mediumId if medium name is provided
        let mediumId = existingSyllabus.mediumId;
        if (medium !== undefined && medium !== existingSyllabus.medium) {
            if (medium === "" || !medium) {
                mediumId = null;
            } else {
                const mediumRecord = await prisma.medium.findFirst({
                    where: { name: medium }
                });
                mediumId = mediumRecord ? mediumRecord.id : null;
            }
        }

        const updatedSyllabus = await prisma.subjectSyllabus.update({
            where: { id: parsedId },
            data: {
                subjectName: subjectName || existingSyllabus.subjectName,
                category: category || existingSyllabus.category,
                board: board || existingSyllabus.board,
                state: state !== undefined ? (state === "" ? null : state) : existingSyllabus.state,
                medium: medium !== undefined ? (medium === "" ? null : medium) : existingSyllabus.medium,
                stream: stream !== undefined ? (stream === "" ? null : stream) : existingSyllabus.stream,
                mediumId,
                filePath,
                fileName
            }
        });

        res.json(updatedSyllabus);

    } catch (error) {
        console.error('Error updating subject syllabus:', error);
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

