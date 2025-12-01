const mongoose = require('mongoose');

const formSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, default: 'Untitled Form' },
    description: { type: String },
    airtableBaseId: { type: String, required: true },
    airtableTableId: { type: String, required: true },
    fields: [{
        questionKey: { type: String, required: true }, // e.g., "q1"
        airtableFieldId: { type: String, required: true },
        label: { type: String, required: true },
        type: { type: String, required: true }, // shortText, longText, singleSelect, multiSelect, attachment
        options: [String], // for select types
        required: { type: Boolean, default: false },
        conditionalRules: [{
            questionKey: String,
            operator: { type: String, enum: ['equals', 'notEquals', 'contains'] },
            value: String
        }]
    }],
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Form', formSchema);
