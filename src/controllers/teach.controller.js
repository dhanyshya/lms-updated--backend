/**
 * teach.controller.js
 * Receives subject, chapter, userMessage, history from frontend
 * and returns an AI teaching response via OpenRouter.
 */

require('dotenv').config({ path: require('path').join(__dirname, '../../../ai/.env') });

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const util = require('util');
const { execFile } = require('child_process');
const path = require('path');
const execFilePromise = util.promisify(execFile);

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';

const { getTeachingResponseStream } = require('../../../ai/services/teach');
const ttsService = require('../services/tts.service');

/**
 * Proactively warms up the TTS cache for the first few chunks of a lecture.
 */
const warmupTTSCache = async (fullText, subtopicName) => {
    try {
        const safeId = (subtopicName || "lecture").replace(/[^a-z0-9]/gi, '_').toLowerCase();
        // We use 'af_heart' as the default warmup voice
        const voice = 'af_heart'; 
        
        // Split similarly to frontend
        const chunks = fullText.split(/\n\s*\n/).filter(val => val.trim().length > 0).slice(0, 3);
        
        for (let i = 0; i < chunks.length; i++) {
            const cleanText = chunks[i].replace(/[#*_~`]/g, '').trim();
            if (cleanText) {
                // Trigger generation in background (don't await)
                ttsService.generate(cleanText, voice, `${safeId}_${i}`).catch(e => {
                    // Silent catch for background failures
                });
            }
        }
    } catch (err) {
        console.warn("[Warmup] Failed to initiate:", err.message);
    }
};

const teach = async (req, res) => {
    try {
        const { subject, chapter, subtopic, userMessage, syllabusId, history = [], audience } = req.body;

        if (!subject || !chapter || !userMessage) {
            return res.status(400).json({ error: 'subject, chapter, and userMessage are required.' });
        }

        const isLecture = userMessage.toLowerCase().trim() === 'start' && history.length === 0;

        // 1. Check Cache for Lectures
        if (isLecture) {
            const cached = await prisma.lectureCache.findUnique({
                where: {
                    subject_chapter_subtopic_audience: {
                        subject,
                        chapter,
                        subtopic: subtopic || "",
                        audience: audience || ""
                    }
                }
            });

            if (cached) {
                // console.log(`Serving cached lecture for: ${subtopic || chapter}`);
                res.setHeader('Content-Type', 'text/plain; charset=utf-8');
                res.setHeader('Transfer-Encoding', 'chunked');
                res.write(cached.content);
                res.end();
                // Start background TTS warmup for cached content
                warmupTTSCache(cached.content, subtopic || chapter);
                return;
            }
        }

        let embeddedContext = null;

        // Only query S3 embeddings for the main lecture — skipped for chat doubts to avoid latency
        if (isLecture && syllabusId) {
            let syllabus = await prisma.examSyllabus.findUnique({
                where: { id: parseInt(syllabusId) },
                select: { embedded: true }
            });

            if (!syllabus) {
                syllabus = await prisma.subjectSyllabus.findUnique({
                    where: { id: parseInt(syllabusId) },
                    select: { embedded: true }
                });
            }

            if (syllabus && syllabus.embedded) {
                const focusTopic = subtopic || chapter;
                console.log(`Querying S3 embeddings for syllabusId ${syllabusId} with query: "${focusTopic}"`);
                try {
                    const scriptPath = path.join(__dirname, '../../query_embeddings.py');
                    const { stdout, stderr } = await execFilePromise('py', ['-3', scriptPath, '--s3_url', syllabus.embedded, '--query', focusTopic], {
                        env: { ...process.env, PYTHONIOENCODING: 'utf-8' }
                    });

                    if (stderr) console.warn('Python script stderr:', stderr);

                    const result = JSON.parse(stdout.trim().split('\n').pop());
                    if (result.success && result.results && result.results.length > 0) {
                        embeddedContext = result.results.join('\n\n---\n\n');
                    }
                } catch (err) {
                    console.error('Error executing query_embeddings.py:', err);
                }
            }
        }

        // Set headers for streaming
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.setHeader('Transfer-Encoding', 'chunked');

        // Formulate the strict user message, ensuring the model knows to ONLY focus on the subtopic
        let finalUserMessage = userMessage;
        if (isLecture && embeddedContext) {
            finalUserMessage = `${userMessage}\n\n[CONTEXT FROM SYLLABUS]:\n${embeddedContext}\n\nIMPORTANT RESTRICTION: The syllabus context above is ONLY for your background knowledge. DO NOT read it out loud. DO NOT list or mention the other topics from the syllabus. ONLY teach about "**${subtopic || chapter}**". Start teaching immediately without reading the syllabus.`;
        }

        const stream = getTeachingResponseStream({
            subject,
            chapter,
            subtopic,
            isLecture,
            userMessage: finalUserMessage,
            history,
            audience
        });

        let fullContent = "";
        for await (const chunk of stream) {
            res.write(chunk);
            if (isLecture) fullContent += chunk;
        }

        res.end();

        // 2. Save to Cache if it was a new lecture
        if (isLecture && fullContent.trim()) {
            try {
                await prisma.lectureCache.upsert({
                    where: {
                        subject_chapter_subtopic_audience: {
                            subject,
                            chapter,
                            subtopic: subtopic || "",
                            audience: audience || ""
                        }
                    },
                    update: { content: fullContent },
                    create: {
                        subject,
                        chapter,
                        subtopic: subtopic || "",
                        audience: audience || "",
                        content: fullContent
                    }
                });
                
                // Start background TTS warmup for newly generated content
                warmupTTSCache(fullContent, subtopic || chapter);
                // console.log(`Cached new lecture for: ${subtopic || chapter}`);
            } catch (cacheErr) {
                console.warn("Failed to save to LectureCache:", cacheErr.message);
            }
        }

    } catch (err) {
        console.error('teach controller error:', err);
        if (!res.headersSent) {
            return res.status(500).json({ error: `Internal server error: ${err.message}` });
        }
        res.end();
    }
};

const preGenerate = async (req, res) => {
    try {
        const { subject, chapter, subtopics, syllabusId, audience } = req.body;

        if (!subject || !chapter || !subtopics || !Array.isArray(subtopics)) {
            return res.status(400).json({ error: 'subject, chapter, and subtopics (array) are required.' });
        }

        // console.log(`Pre-generating ${subtopics.length} subtopics for ${chapter}...`);

        // Run generations sequentially (or in small batches) to avoid rate limits/overload
        for (const sub of subtopics) {
            const subtopicName = typeof sub === 'string' ? sub : sub.name;
            
            // Skip if already cached
            const cached = await prisma.lectureCache.findUnique({
                where: {
                    subject_chapter_subtopic_audience: {
                        subject,
                        chapter,
                        subtopic: subtopicName || "",
                        audience: audience || ""
                    }
                }
            });

            if (cached) continue;

            // console.log(`  -> Generating: ${subtopicName}`);
            
            // We reuse the logic but don't need S3 embeddings here if we just want a basic generation,
            // or we could implement the full logic. For now, let's keep it simple.
            const stream = getTeachingResponseStream({
                subject,
                chapter,
                subtopic: subtopicName,
                isLecture: true,
                userMessage: "start",
                history: [],
                audience
            });

            let fullContent = "";
            for await (const chunk of stream) {
                fullContent += chunk;
            }

            if (fullContent.trim()) {
                await prisma.lectureCache.create({
                    data: {
                        subject,
                        chapter,
                        subtopic: subtopicName || "",
                        audience: audience || "",
                        content: fullContent
                    }
                });
            }
        }

        res.json({ success: true, message: "Pre-generation complete" });

    } catch (err) {
        console.error('preGenerate error:', err);
        res.status(500).json({ error: err.message });
    }
};

module.exports = { teach, preGenerate };
