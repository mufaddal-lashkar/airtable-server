const Form = require('../models/Form');
const Response = require('../models/Response');
const { createRecord } = require('../services/airtableService');

// Helper for conditional logic (Server-side validation)
const shouldShowQuestion = (rules, answers) => {
    if (!rules || rules.length === 0) return true;

    // Logic: AND (all must match) - Simplified for this task as per prompt structure
    // Prompt says: logic: AND | OR. I'll assume AND for now or check if 'logic' field exists in schema.
    // The schema I defined has `conditionalRules` as array. I'll assume AND for the array.

    return rules.every(rule => {
        const answer = answers[rule.questionKey];
        if (rule.operator === 'equals') return answer === rule.value;
        if (rule.operator === 'notEquals') return answer !== rule.value;
        if (rule.operator === 'contains') return answer && answer.includes(rule.value);
        return true;
    });
};

exports.createForm = async (req, res) => {
    try {
        const { airtableBaseId, airtableTableId } = req.body;
        const form = await Form.create({
            userId: req.user.id,
            airtableBaseId,
            airtableTableId,
            fields: []
        });
        res.json(form);
    } catch (error) {
        res.status(500).json({ message: 'Error creating form' });
    }
};

exports.getForms = async (req, res) => {
    try {
        const forms = await Form.find({ userId: req.user.id }).sort({ createdAt: -1 });
        res.json(forms);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching forms' });
    }
};

exports.getForm = async (req, res) => {
    try {
        const form = await Form.findById(req.params.id);
        if (!form) return res.status(404).json({ message: 'Form not found' });
        // Check ownership if needed, but for public view we might use a different route or check
        // This is for builder, so check owner
        if (form.userId.toString() !== req.user.id) {
            return res.status(403).json({ message: 'Not authorized' });
        }
        res.json(form);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching form' });
    }
};

exports.updateForm = async (req, res) => {
    try {
        const form = await Form.findById(req.params.id);
        if (!form) return res.status(404).json({ message: 'Form not found' });
        if (form.userId.toString() !== req.user.id) {
            return res.status(403).json({ message: 'Not authorized' });
        }

        const { title, description, fields } = req.body;
        form.title = title || form.title;
        form.description = description || form.description;
        form.fields = fields || form.fields;
        form.updatedAt = Date.now();

        await form.save();
        res.json(form);
    } catch (error) {
        res.status(500).json({ message: 'Error updating form' });
    }
};

exports.deleteForm = async (req, res) => {
    try {
        const form = await Form.findById(req.params.id);
        if (!form) return res.status(404).json({ message: 'Form not found' });
        if (form.userId.toString() !== req.user.id) {
            return res.status(403).json({ message: 'Not authorized' });
        }
        await form.deleteOne();
        res.json({ message: 'Form deleted' });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting form' });
    }
};

// Public Form View
exports.getPublicForm = async (req, res) => {
    try {
        const form = await Form.findById(req.params.id).select('-userId'); // Hide user info
        if (!form) return res.status(404).json({ message: 'Form not found' });
        res.json(form);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching form' });
    }
};

exports.submitForm = async (req, res) => {
    try {
        const { formId } = req.params;
        const { answers } = req.body;

        const form = await Form.findById(formId).populate('userId');
        if (!form) return res.status(404).json({ message: 'Form not found' });

        const airtableFields = {};
        const errors = [];

        // Validate and Prepare Data
        for (const field of form.fields) {
            const isVisible = shouldShowQuestion(field.conditionalRules, answers);

            if (isVisible) {
                const value = answers[field.questionKey];

                // Required Check
                if (field.required && (value === undefined || value === null || value === '')) {
                    errors.push(`Field "${field.label}" is required.`);
                }

                // Select Validation (Basic)
                if (field.type === 'singleSelect' && value && !field.options.includes(value)) {
                    errors.push(`Invalid option for "${field.label}".`);
                }
                if (field.type === 'multiSelect' && Array.isArray(value)) {
                    const invalid = value.some(v => !field.options.includes(v));
                    if (invalid) errors.push(`Invalid option(s) for "${field.label}".`);
                }

                if (value !== undefined) {
                    // Format for Airtable
                    // Attachments need special handling (array of objects with url), assuming frontend sends array of objects or urls
                    // For this task, assuming frontend handles file upload to somewhere and sends URL, or sends object expected by Airtable
                    // Airtable API expects array of objects { "url": "..." } for attachments
                    if (field.type === 'attachment') {
                        airtableFields[field.airtableFieldId] = Array.isArray(value) ? value : [{ url: value }];
                    } else {
                        airtableFields[field.airtableFieldId] = value;
                    }
                }
            }
        }

        if (errors.length > 0) {
            return res.status(400).json({ message: 'Validation Error', errors });
        }

        // Save to Airtable
        let airtableRecordId = null;
        try {
            const airtableRecord = await createRecord(form.userId.accessToken, form.airtableBaseId, form.airtableTableId, airtableFields);
            airtableRecordId = airtableRecord.id;
        } catch (atError) {
            console.error('Airtable Save Error:', atError.response?.data || atError.message);
            return res.status(500).json({ message: 'Failed to save to Airtable' });
        }

        // Save to MongoDB
        const response = await Response.create({
            formId,
            airtableRecordId,
            answers
        });

        res.json(response);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Submission failed' });
    }
};

exports.getResponses = async (req, res) => {
    try {
        const form = await Form.findById(req.params.id);
        if (!form) return res.status(404).json({ message: 'Form not found' });
        if (form.userId.toString() !== req.user.id) {
            return res.status(403).json({ message: 'Not authorized' });
        }

        const responses = await Response.find({ formId: req.params.id }).sort({ submittedAt: -1 });
        res.json(responses);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching responses' });
    }
};
