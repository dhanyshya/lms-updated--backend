const express = require('express');
const router = express.Router();
const userController = require('../controllers/user.controller');

router.get('/', userController.getAllUsers);
router.get('/stats', userController.getUserStats);
router.delete('/:id', userController.deleteUser);
router.post('/delete/:id', userController.deleteUser); // Alternative for reliable body transmission
router.post('/update-profile', userController.updateUserProfile);

module.exports = router;
