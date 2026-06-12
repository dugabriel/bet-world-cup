const mongoose = require('mongoose');

const matchSchema = new mongoose.Schema({
  matchNumber: { type: Number, unique: true, required: true },
  stage: { 
    type: String, 
    enum: ['group', 'round_32', 'round_16', 'quarter_final', 'semi_final', 'third_place', 'final'], 
    required: true 
  },
  groupName: { type: String, default: null },
  teamA: { type: String, required: true },
  teamB: { type: String, required: true },
  teamA_code: { type: String, default: '' },
  teamB_code: { type: String, default: '' },
  date: { type: Date, required: true },
  venue: { type: String, default: '' },
  scoreA: { type: Number, default: null },
  scoreB: { type: Number, default: null },
  penaltyA: { type: Number, default: null },
  penaltyB: { type: Number, default: null },
  status: { type: String, enum: ['scheduled', 'finished'], default: 'scheduled' },
  nextMatchNumber: { type: Number, default: null },
  nextMatchPlaceholder: { type: String, enum: ['teamA', 'teamB'], default: null }
});

module.exports = mongoose.model('Match', matchSchema);
