const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { registerValidation, loginValidation, profileUpdateValidation } = require('../middleware/validation');

router.get('/register', authController.showRegister);

router.post('/register', registerValidation, authController.register);

router.get('/login', authController.showLogin);

router.post('/login', loginValidation, authController.login);

router.get('/logout', authController.logout);

router.get('/profile/edit', authController.requireAuth, authController.showEditProfile);

router.post('/profile/edit', authController.requireAuth, profileUpdateValidation, authController.updateProfile);


module.exports = router;
