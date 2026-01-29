const { PutObjectCommand } = require("@aws-sdk/client-s3");
const { s3Client, BUCKET_NAME, REGION } = require("../config/s3.config");
const prisma = require("../config/prisma");
const fs = require("fs");
const path = require("path");

const UPLOAD_DIR = path.join(__dirname, "../../public/uploads");

async function uploadToS3(filePath, key) {
    const fileContent = fs.readFileSync(filePath);
    const command = new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key,
        Body: fileContent,
        ContentType: "application/pdf", // Syllabi are PDFs
    });

    await s3Client.send(command);
    // Return Public URL
    return `https://${BUCKET_NAME}.s3.${REGION}.amazonaws.com/${key}`;
}

async function startMigration() {
    console.log("Starting S3 Migration for Syllabi...");

    try {
        // 1. Migrate Subject Syllabi
        const subjectSyllabi = await prisma.subjectSyllabus.findMany({
            where: {
                filePath: {
                    not: {
                        startsWith: "http"
                    }
                }
            }
        });

        console.log(`Found ${subjectSyllabi.length} local Subject Syllabi to migrate.`);

        for (const syllabus of subjectSyllabi) {
            const localFileName = path.basename(syllabus.filePath);
            const localPath = path.join(UPLOAD_DIR, localFileName);

            if (fs.existsSync(localPath)) {
                const s3Key = `syllabus/subject/${localFileName}`;
                console.log(`Uploading ${localFileName} to S3...`);
                const s3Url = await uploadToS3(localPath, s3Key);

                await prisma.subjectSyllabus.update({
                    where: { id: syllabus.id },
                    data: { filePath: s3Url }
                });
                console.log(`Updated DB record for ID ${syllabus.id}`);
            } else {
                console.warn(`File not found on disk: ${localPath}`);
            }
        }

        // 2. Migrate Exam Syllabi
        const examSyllabi = await prisma.examSyllabus.findMany({
            where: {
                filePath: {
                    not: {
                        startsWith: "http"
                    }
                }
            }
        });

        console.log(`Found ${examSyllabi.length} local Exam Syllabi to migrate.`);

        for (const syllabus of examSyllabi) {
            const localFileName = path.basename(syllabus.filePath);
            const localPath = path.join(UPLOAD_DIR, localFileName);

            if (fs.existsSync(localPath)) {
                const s3Key = `syllabus/exam/${localFileName}`;
                console.log(`Uploading ${localFileName} to S3...`);
                const s3Url = await uploadToS3(localPath, s3Key);

                await prisma.examSyllabus.update({
                    where: { id: syllabus.id },
                    data: { filePath: s3Url }
                });
                console.log(`Updated DB record for ID ${syllabus.id}`);
            } else {
                console.warn(`File not found on disk: ${localPath}`);
            }
        }

        console.log("Migration completed successfully!");
    } catch (error) {
        console.error("Migration failed:", error);
    } finally {
        await prisma.$disconnect();
    }
}

startMigration();
