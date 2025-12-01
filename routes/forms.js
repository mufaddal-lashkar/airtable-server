const express = require('express');
const router = express.Router();
const {
    createForm,
    getForms,
    getForm,
    updateForm,
    deleteForm,
    getPublicForm,
    submitForm,
    getResponses
} = require('../controllers/formController');
const { protect } = require('../middlewares/authMiddleware');

// Protected Routes (Builder)
router.post('/', protect, createForm);
router.get('/', protect, getForms);
router.get('/:id', protect, getForm);
router.put('/:id', protect, updateForm);
router.delete('/:id', protect, deleteForm);
router.get('/:id/responses', protect, getResponses);

// Public Routes (Viewer)
router.get('/:id/public', getPublicForm);
router.post('/:formId/submit', submitForm);

module.exports = router;
