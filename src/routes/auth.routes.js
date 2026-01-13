const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');

router.post('/signup', authController.signup);
router.post('/login', authController.login);
router.post('/check-email', authController.checkEmail);
router.post('/update-role', authController.updateRole);

module.exports = router;