const express = require('express');
const router = express.Router();
const { getBases, getTables } = require('../controllers/airtableController');
const { protect } = require('../middlewares/authMiddleware');

router.get('/bases', protect, getBases);
router.get('/bases/:baseId/tables', protect, getTables);

module.exports = router;
