const express = require('express');
const router = express.Router();
const userController = require('../controllers/user.controller');

router.get('/', userController.getAllUsers);
router.get('/stats', userController.getUserStats);
router.get('/stats/class-wise', userController.getClassWiseStats);
router.post('/active', userController.updateActiveStatus);
router.post('/status', userController.toggleAccountStatus); // Toggle Enable/Disable
router.delete('/:id', userController.deleteUser);
router.post('/delete/:id', userController.deleteUser); // Alternative for reliable body transmission
router.post('/update-profile', userController.updateUserProfile);
router.post('/add-admin', userController.createAdmin);

module.exports = router;
