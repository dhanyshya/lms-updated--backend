const express = require('express');
const router = express.Router();
const academicProfileController = require('../controllers/academicProfile.controller');

// Get academic profile by user ID
router.get('/:userId', academicProfileController.getAcademicProfile);

// Save/update complete academic profile
router.post('/save', academicProfileController.saveAcademicProfile);

// Update class level (for class 1-12 selection)
router.post('/class-level', academicProfileController.updateClassLevel);

// Update board selection (CBSE, ICSE, IGCSE, State Board)
router.post('/board', academicProfileController.updateBoardSelection);

// Update exam type (for "others" selection - NEET, JEE, UPSC, Banking, etc.)
router.post('/exam-type', academicProfileController.updateExamType);

// Update state and medium (for state board selection)
router.post('/state-medium', academicProfileController.updateStateAndMedium);

module.exports = router;
