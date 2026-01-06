const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');

router.get('/dashboard', authController.requireAuth, authController.showDashboard);

module.exports = router;
