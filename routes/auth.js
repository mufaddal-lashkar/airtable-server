const express = require('express');
const router = express.Router();
const { login, callback, getMe, logout } = require('../controllers/authController');
const { protect } = require('../middlewares/authMiddleware');

router.get('/login', login);
router.get('/airtable/callback', callback);
router.get('/me', protect, getMe);
router.post('/logout', logout);

module.exports = router;
