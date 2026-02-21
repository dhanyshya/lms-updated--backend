const { GoogleGenerativeAI } = require("@google/generative-ai");
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

/**
 * Evaluate a multiple choice question
 */
async function evaluateMultipleChoice(question, studentAnswer) {
    const isCorrect = question.correctAnswer === studentAnswer;

    return {
        questionId: question.id,
        type: 'MULTIPLE_CHOICE',
        score: isCorrect ? question.marks : 0,
        maxScore: question.marks,
        isCorrect,
        studentAnswer,
        correctAnswer: question.correctAnswer,
        feedback: isCorrect
            ? "Correct! Well done."
            : `Incorrect. The correct answer is: ${question.correctAnswer}`
    };
}

/**
 * Extract text from handwritten image using Gemini Vision
 */
async function extractTextFromImage(imageBase64) {
    try {
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

        const prompt = "Extract all text from this handwritten answer. Return only the text content, no additional commentary or formatting.";

        const result = await model.generateContent([
            prompt,
            {
                inlineData: {
                    data: imageBase64,
                    mimeType: "image/jpeg"
                }
            }
        ]);

        const response = await result.response;
        const text = response.text();
        return text.trim();
    } catch (error) {
        console.error('OCR extraction error:', error);
        throw new Error('Failed to extract text from image');
    }
}

/**
 * Evaluate handwritten/essay answer using Gemini AI
 */
async function evaluateHandwritten(question, extractedText, imageBase64) {
    try {
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

        const prompt = `You are an expert teacher evaluating a student's answer.

**Question:** ${question.text}
**Maximum Marks:** ${question.marks}
**Correct Answer/Rubric:** ${question.rubric || question.correctAnswer || "Use your expert knowledge to evaluate"}

**Student's Answer (OCR extracted):** 
${extractedText}

Evaluate the answer fairly and provide constructive feedback. Return ONLY a valid JSON object with this exact structure (no markdown, no code blocks):
{
  "score": <number between 0 and ${question.marks}>,
  "feedback": "<detailed constructive feedback in 2-3 sentences>",
  "strengths": ["<strength 1>", "<strength 2>"],
  "improvements": ["<improvement 1>", "<improvement 2>"],
  "confidence": <number between 0.0 and 1.0>
}`;

        const result = await model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();

        // Extract JSON from response (handle markdown code blocks)
        let jsonText = text.trim();
        if (jsonText.startsWith('```')) {
            jsonText = jsonText.replace(/```json\n?/g, '').replace(/```\n?/g, '');
        }

        const evaluation = JSON.parse(jsonText);

        return {
            questionId: question.id,
            type: 'HANDWRITTEN',
            score: evaluation.score,
            maxScore: question.marks,
            extractedText,
            feedback: evaluation.feedback,
            aiConfidence: evaluation.confidence,
            strengths: evaluation.strengths || [],
            improvements: evaluation.improvements || []
        };
    } catch (error) {
        console.error('Handwritten evaluation error:', error);
        throw new Error('Failed to evaluate handwritten answer');
    }
}

/**
 * Main function to evaluate an entire test
 */
async function evaluateTest(testResultId) {
    try {
        console.log(`Starting evaluation for test result ID: ${testResultId}`);

        // Get test result with test details
        const testResult = await prisma.testResult.findUnique({
            where: { id: testResultId },
            include: { test: true }
        });

        if (!testResult) {
            throw new Error('Test result not found');
        }

        if (!testResult.answersUrl) {
            throw new Error('No answers submitted');
        }

        // Parse answers from JSON (in real app, fetch from S3)
        const answersData = JSON.parse(testResult.answersUrl);
        const questionsData = JSON.parse(testResult.test.questionsUrl);

        const questionResults = [];
        let totalScore = 0;

        // Evaluate each question
        for (const question of questionsData.questions) {
            const studentAnswer = answersData.answers.find(a => a.questionId === question.id);

            if (!studentAnswer || (!studentAnswer.selectedAnswer && !studentAnswer.imageBase64)) {
                // Question not answered or answer is empty
                questionResults.push({
                    questionId: question.id,
                    type: question.type,
                    score: 0,
                    maxScore: question.marks,
                    isCorrect: false,
                    studentAnswer: question.type === 'MULTIPLE_CHOICE' ? 'Not answered' : undefined,
                    correctAnswer: question.type === 'MULTIPLE_CHOICE' ? question.correctAnswer : undefined,
                    feedback: "Question not answered. No marks awarded."
                });
                continue;
            }

            let result;

            if (question.type === 'MULTIPLE_CHOICE') {
                result = await evaluateMultipleChoice(question, studentAnswer.selectedAnswer);
            } else if (question.type === 'HANDWRITTEN') {
                if (!studentAnswer.imageBase64) {
                    // No image uploaded
                    questionResults.push({
                        questionId: question.id,
                        type: 'HANDWRITTEN',
                        score: 0,
                        maxScore: question.marks,
                        feedback: "No handwritten answer uploaded. No marks awarded."
                    });
                    continue;
                }

                // In real app, download image from S3 and convert to base64
                const extractedText = await extractTextFromImage(studentAnswer.imageBase64);
                result = await evaluateHandwritten(question, extractedText, studentAnswer.imageBase64);
            }

            totalScore += result.score;
            questionResults.push(result);
        }

        const percentage = (totalScore / testResult.test.totalMarks) * 100;
        const isPassed = totalScore >= testResult.test.passingMarks;

        // Create evaluation result
        const evaluationResult = {
            testResultId,
            evaluatedAt: new Date().toISOString(),
            aiModel: "gemini-1.5-flash",
            totalScore,
            maxScore: testResult.test.totalMarks,
            percentage: parseFloat(percentage.toFixed(2)),
            isPassed,
            questionResults
        };

        // In real app, upload to S3. For now, store as JSON string
        const resultUrl = JSON.stringify(evaluationResult);

        // Update test result
        await prisma.testResult.update({
            where: { id: testResultId },
            data: {
                status: 'COMPLETED',
                totalScore,
                percentage: parseFloat(percentage.toFixed(2)),
                isPassed,
                resultUrl,
                aiModel: 'gemini-1.5-flash',
                evaluatedAt: new Date()
            }
        });

        console.log(`Evaluation completed for test result ID: ${testResultId}`);
        console.log(`Score: ${totalScore}/${testResult.test.totalMarks} (${percentage.toFixed(2)}%)`);

        return evaluationResult;
    } catch (error) {
        console.error('Test evaluation error:', error);

        // Update status to failed
        await prisma.testResult.update({
            where: { id: testResultId },
            data: { status: 'FAILED' }
        });

        throw error;
    }
}

module.exports = {
    evaluateTest,
    evaluateMultipleChoice,
    evaluateHandwritten,
    extractTextFromImage
};
