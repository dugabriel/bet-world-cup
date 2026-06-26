const mongoose = require('mongoose');

const championBetSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  teamName: { type: String, required: true, trim: true },
  teamCode: { type: String, default: '', trim: true, lowercase: true }
}, {
  timestamps: true
});

// One champion selection per user
championBetSchema.index({ userId: 1 }, { unique: true });

module.exports = mongoose.model('ChampionBet', championBetSchema);
