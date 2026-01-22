const express = require('express');
const router = express.Router();
const boardController = require('../controllers/board.controller');

// Get all boards
router.get('/', boardController.getAllBoards);

module.exports = router;
