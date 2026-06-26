const mongoose = require('mongoose');

const appConfigSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, trim: true },
  valueDate: { type: Date, default: null }
}, {
  timestamps: true
});

module.exports = mongoose.model('AppConfig', appConfigSchema);
