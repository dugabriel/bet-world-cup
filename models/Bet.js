const mongoose = require('mongoose');

const betSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  matchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', required: true },
  scoreA: { type: Number, required: true },
  scoreB: { type: Number, required: true },
  pointsEarned: { type: Number, default: null },
  createdAt: { type: Date, default: Date.now }
});

// A user can only place one bet per match
betSchema.index({ userId: 1, matchId: 1 }, { unique: true });

module.exports = mongoose.model('Bet', betSchema);
