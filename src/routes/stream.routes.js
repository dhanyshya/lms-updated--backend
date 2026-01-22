const express = require('express');
const router = express.Router();
const streamController = require('../controllers/stream.controller');

// Get all streams
router.get('/', streamController.getAllStreams);

module.exports = router;
