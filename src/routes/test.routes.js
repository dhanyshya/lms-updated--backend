const express = require('express');
const router = express.Router();
const testController = require('../controllers/test.controller');

// Get all tests for a student
router.get('/student/:studentId', testController.getStudentTests);

// Get test results for a student
router.get('/results/student/:studentId', testController.getTestResults);

// Get single test details
router.get('/:testId', testController.getTestById);

// Get test result details
router.get('/result/:resultId', testController.getTestResultById);

// Submit test answers
router.post('/:testId/submit', testController.submitTest);

// Get detailed test results with AI feedback
router.get('/results/:resultId/detailed', testController.getDetailedResults);

module.exports = router;
