const mongoose = require('mongoose');

const webhookStateSchema = new mongoose.Schema({
    webhookId: { type: String, required: true, unique: true },
    cursor: { type: Number, default: 1 }
});

module.exports = mongoose.model('WebhookState', webhookStateSchema);
