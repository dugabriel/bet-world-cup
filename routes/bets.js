const express = require('express');
const { ensureAuthenticated } = require('./middleware');
const Match = require('../models/Match');
const Bet = require('../models/Bet');
const router = express.Router();

router.post('/bets', ensureAuthenticated, async (req, res) => {
  try {
    const { matchId, scoreA, scoreB } = req.body;
    
    const sA = parseInt(scoreA, 10);
    const sB = parseInt(scoreB, 10);

    if (isNaN(sA) || isNaN(sB) || sA < 0 || sB < 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'Placar inválido. Os gols devem ser números positivos.' 
      });
    }

    const match = await Match.findById(matchId);
    if (!match) {
      return res.status(404).json({ success: false, message: 'Partida não encontrada.' });
    }

    // Lock predictions if match start time has passed
    const now = new Date();
    if (now >= match.date) {
      return res.status(400).json({ 
        success: false, 
        message: 'Palpite bloqueado! Esta partida já começou ou terminou.' 
      });
    }

    // Find existing prediction or create a new one
    let bet = await Bet.findOne({ userId: req.user._id, matchId: match._id });
    if (bet) {
      bet.scoreA = sA;
      bet.scoreB = sB;
    } else {
      bet = new Bet({
        userId: req.user._id,
        matchId: match._id,
        scoreA: sA,
        scoreB: sB
      });
    }

    await bet.save();
    return res.json({ success: true, message: 'Palpite salvo com sucesso!' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ 
      success: false, 
      message: 'Erro interno ao salvar o palpite.' 
    });
  }
});

module.exports = router;
