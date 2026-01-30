const { PutObjectCommand, DeleteObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
const { s3Client, BUCKET_NAME } = require("../config/s3.config");

/**
 * Generate a presigned URL for uploading a file to S3
 * @param {string} fileName - The name of the file
 * @param {string} fileType - The MIME type of the file
 * @returns {Promise<{uploadUrl: string, key: string}>}
 */
const generateUploadUrl = async (fileName, fileType) => {
    // Create a unique key for the file (timestamp + clean filename)
    const key = `uploads/${Date.now()}-${fileName.replace(/\s+/g, '-')}`;

    const command = new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key,
        ContentType: fileType
    });

    try {
        // Generate pre-signed URL (valid for 5 minutes)
        const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 });

        // Construct the public URL for retrieval
        // For us-east-1, the URL structure is typically https://BUCKET.s3.amazonaws.com/KEY
        // For other regions, it might be https://BUCKET.s3.REGION.amazonaws.com/KEY
        const { REGION } = require("../config/s3.config");
        const publicUrl = `https://${BUCKET_NAME}.s3.${REGION}.amazonaws.com/${key}`;

        return {
            uploadUrl,
            key,
            publicUrl
        };
    } catch (error) {
        console.error("Error generating pre-signed URL:", error);
        throw error;
    }
};

/**
 * Delete a file from S3 given its full URL or Key
 * @param {string} fileUrlOrKey - The full S3 URL or the object Key
 */
const deleteFileFromS3 = async (fileUrlOrKey) => {
    console.log("deleteFileFromS3 called with:", fileUrlOrKey);
    if (!fileUrlOrKey) return;

    let key = fileUrlOrKey;
    // Attempt to extract key if full URL is passed
    if (fileUrlOrKey.startsWith('http')) {
        try {
            const url = new URL(fileUrlOrKey);
            // S3 URL format: https://bucket.s3.amazonaws.com/KEY
            // Pathname will be /KEY
            // OR https://s3.region.amazonaws.com/BUCKET/KEY
            if (url.pathname.startsWith('/' + BUCKET_NAME)) {
                key = url.pathname.replace('/' + BUCKET_NAME + '/', '');
            } else {
                // If it doesn't start with bucket name, it might be the key directly (virtual hosted style)
                // e.g. /uploads/file.pdf
                // Remove leading slash if present
                key = url.pathname.startsWith('/') ? url.pathname.substring(1) : url.pathname;
            }
            // Decode URI component to handle spaces (%20) -> ( ) because S3 keys are stored decoded
            key = decodeURIComponent(key);
            console.log("Extracted S3 Key:", key);
        } catch (e) {
            console.error("Error parsing S3 URL for deletion:", e);
            return;
        }
    }

    try {
        console.log("Sending DeleteObjectCommand for key:", key);
        const command = new DeleteObjectCommand({
            Bucket: BUCKET_NAME,
            Key: key
        });
        await s3Client.send(command);
        console.log(`Successfully deleted file from S3: ${key}`);
    } catch (error) {
        console.error(`Error deleting S3 file (${key}):`, error);
    }
};

module.exports = {
    generateUploadUrl,
    deleteFileFromS3
};
