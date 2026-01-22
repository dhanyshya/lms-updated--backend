const express = require('express');
const router = express.Router();
const {
    getCategories,
    getBoards,
    getStatesByBoard,
    getMediumsByState,
    getExams,
    getStreams
} = require('../controllers/course.controller');

// Get all categories
router.get('/categories', getCategories);

// Get all boards
router.get('/boards', getBoards);

// Get states by board ID
router.get('/states/:boardId', getStatesByBoard);

// Get mediums by state ID
router.get('/mediums/:stateId', getMediumsByState);

// Get all exams
router.get('/exams', getExams);

// Get all streams
router.get('/streams', getStreams);

module.exports = router;
