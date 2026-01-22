const express = require('express');
const router = express.Router();
const examController = require('../controllers/exam.controller');

// Get all exams
router.get('/', examController.getAllExams);

module.exports = router;
