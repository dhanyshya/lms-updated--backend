const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Get all tests for a student
exports.getStudentTests = async (req, res) => {
    try {
        const { studentId } = req.params;

        // Get student's academic profile to find their category
        const userProfile = await prisma.userAcademicProfile.findUnique({
            where: {
                userId: parseInt(studentId)
            }
        });

        if (!userProfile || !userProfile.category) {
            return res.json([]); // Return empty if no category set
        }

        // Get tests assigned to this student AND matching their category
        const tests = await prisma.test.findMany({
            where: {
                assignedTo: parseInt(studentId),
                category: userProfile.category // Filter by student's category
            },
            include: {
                results: {
                    where: {
                        studentId: parseInt(studentId)
                    }
                }
            },
            orderBy: {
                createdAt: 'desc'
            }
        });

        res.json(tests);
    } catch (error) {
        console.error('Error fetching tests:', error);
        res.status(500).json({ error: 'Failed to fetch tests' });
    }
};

// Get test results for a student
exports.getTestResults = async (req, res) => {
    try {
        const { studentId } = req.params;

        const results = await prisma.testResult.findMany({
            where: {
                studentId: parseInt(studentId),
                status: 'COMPLETED'
            },
            include: {
                test: true
            },
            orderBy: {
                evaluatedAt: 'desc'
            },
            take: 5 // Get last 5 results
        });

        res.json(results);
    } catch (error) {
        console.error('Error fetching test results:', error);
        res.status(500).json({ error: 'Failed to fetch test results' });
    }
};

// Get single test details
exports.getTestById = async (req, res) => {
    try {
        const { testId } = req.params;

        const test = await prisma.test.findUnique({
            where: {
                id: parseInt(testId)
            }
        });

        if (!test) {
            return res.status(404).json({ error: 'Test not found' });
        }

        res.json(test);
    } catch (error) {
        console.error('Error fetching test:', error);
        res.status(500).json({ error: 'Failed to fetch test' });
    }
};

// Get test result details
exports.getTestResultById = async (req, res) => {
    try {
        const { resultId } = req.params;

        const result = await prisma.testResult.findUnique({
            where: {
                id: parseInt(resultId)
            },
            include: {
                test: true
            }
        });

        if (!result) {
            return res.status(404).json({ error: 'Test result not found' });
        }

        res.json(result);
    } catch (error) {
        console.error('Error fetching test result:', error);
        res.status(500).json({ error: 'Failed to fetch test result' });
    }
};

// Submit test answers
exports.submitTest = async (req, res) => {
    try {
        const { testId } = req.params;
        const { studentId, answers } = req.body;

        // Check if test exists
        const test = await prisma.test.findUnique({
            where: { id: parseInt(testId) }
        });

        if (!test) {
            return res.status(404).json({ error: 'Test not found' });
        }

        // Check if student already has a result for this test
        let testResult = await prisma.testResult.findFirst({
            where: {
                testId: parseInt(testId),
                studentId: parseInt(studentId)
            }
        });

        // Store answers as JSON (in real app, upload to S3)
        const answersUrl = JSON.stringify({ answers });

        if (testResult) {
            // Update existing result
            testResult = await prisma.testResult.update({
                where: { id: testResult.id },
                data: {
                    answersUrl,
                    status: 'EVALUATING',
                    submittedAt: new Date()
                }
            });
        } else {
            // Create new result
            testResult = await prisma.testResult.create({
                data: {
                    testId: parseInt(testId),
                    studentId: parseInt(studentId),
                    answersUrl,
                    status: 'EVALUATING',
                    submittedAt: new Date()
                }
            });
        }

        // Trigger AI evaluation asynchronously
        const aiEvaluation = require('../services/ai-evaluation.service');
        aiEvaluation.evaluateTest(testResult.id)
            .then(() => console.log(`✅ Evaluation completed for test result ${testResult.id}`))
            .catch(err => console.error(`❌ Evaluation failed for test result ${testResult.id}:`, err));

        res.json({
            message: 'Test submitted successfully. AI evaluation in progress.',
            testResultId: testResult.id
        });
    } catch (error) {
        console.error('Error submitting test:', error);
        res.status(500).json({ error: 'Failed to submit test' });
    }
};

// Get detailed test results with AI feedback
exports.getDetailedResults = async (req, res) => {
    try {
        const { resultId } = req.params;

        const testResult = await prisma.testResult.findUnique({
            where: { id: parseInt(resultId) },
            include: { test: true }
        });

        if (!testResult) {
            return res.status(404).json({ error: 'Test result not found' });
        }

        // Parse evaluation results
        let evaluationData = null;
        if (testResult.resultUrl) {
            try {
                evaluationData = JSON.parse(testResult.resultUrl);
            } catch (e) {
                console.error('Failed to parse evaluation data:', e);
            }
        }

        res.json({
            ...testResult,
            evaluation: evaluationData
        });
    } catch (error) {
        console.error('Error fetching detailed results:', error);
        res.status(500).json({ error: 'Failed to fetch detailed results' });
    }
};

