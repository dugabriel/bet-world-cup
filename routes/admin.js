const express = require('express');
const { ensureAdmin } = require('./middleware');
const Match = require('../models/Match');
const User = require('../models/User');
const Bet = require('../models/Bet');
const { 
  seedMatches, 
  resolveGroupStageAndProgress, 
  progressKnockoutMatch, 
  updateBetsAndUserScores 
} = require('../services/tournamentService');

const router = express.Router();

router.get('/admin', ensureAdmin, async (req, res) => {
  try {
    const matches = await Match.find().sort({ matchNumber: 1 });
    res.render('admin', { 
      user: req.user, 
      matches,
      successMsg: req.query.success || null,
      errorMsg: req.query.error || null
    });
  } catch (err) {
    console.error(err);
    res.status(500).render('error', {
      message: 'Erro ao carregar o painel administrativo.',
      user: req.user
    });
  }
});

router.post('/admin/matches/:id', ensureAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { scoreA, scoreB, penaltyA, penaltyB } = req.body;

    const sA = parseInt(scoreA, 10);
    const sB = parseInt(scoreB, 10);

    if (isNaN(sA) || isNaN(sB) || sA < 0 || sB < 0) {
      return res.redirect(`/admin?error=${encodeURIComponent('Placares inválidos. Devem ser números maiores ou iguais a zero.')}`);
    }

    const match = await Match.findById(id);
    if (!match) {
      return res.redirect(`/admin?error=${encodeURIComponent('Partida não encontrada.')}`);
    }

    match.scoreA = sA;
    match.scoreB = sB;
    match.status = 'finished';

    // Validation for knockout matches that end in a draw
    if (match.stage !== 'group') {
      if (sA === sB) {
        const pA = parseInt(penaltyA, 10);
        const pB = parseInt(penaltyB, 10);
        
        if (isNaN(pA) || isNaN(pB) || pA < 0 || pB < 0 || pA === pB) {
          return res.redirect(`/admin?error=${encodeURIComponent('Empate no mata-mata exige preenchimento de pênaltis corretos (sem empate).')}`);
        }
        match.penaltyA = pA;
        match.penaltyB = pB;
      } else {
        match.penaltyA = null;
        match.penaltyB = null;
      }
    }

    await match.save();

    // Recalculate all user scores for this match
    await updateBetsAndUserScores(match);

    // If it was a group match, check if all group stage is complete to build Round of 32
    if (match.stage === 'group') {
      await resolveGroupStageAndProgress();
    } else {
      // Progress teams in the brackets
      await progressKnockoutMatch(match);
    }

    res.redirect(`/admin?success=${encodeURIComponent(`Jogo ${match.matchNumber} atualizado com sucesso!`)}`);
  } catch (err) {
    console.error(err);
    res.redirect(`/admin?error=${encodeURIComponent('Erro interno ao atualizar resultado.')}`);
  }
});

router.post('/admin/seed-reset', ensureAdmin, async (req, res) => {
  // This route is currently disabled for safety reasons. Uncomment the code below to enable it, but be cautious as it will delete all matches, bets, and reset user points.
  // DONT DELETE ANY MONGODB
  
  // try {
  //   // Clear all matches and bets
  //   await Match.deleteMany({});
  //   await Bet.deleteMany({});
    
  //   // Reset all user points to zero
  //   await User.updateMany({}, { points: 0 });

  //   // Seed matches again
  //   await seedMatches();

  //   res.redirect(`/admin?success=${encodeURIComponent('Copa do Mundo resetada e repopulada com sucesso!')}`);
  // } catch (err) {
  //   console.error(err);
  //   res.redirect(`/admin?error=${encodeURIComponent('Erro ao resetar o torneio.')}`);
  // }
});

module.exports = router;
