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
const {
  RESEARCHED_KNOCKOUT_SOURCE,
  applyResearchedRound32Matches
} = require('../services/knockoutConfigService');

const router = express.Router();
const KNOCKOUT_STAGES = ['round_32', 'round_16', 'quarter_final', 'semi_final', 'third_place', 'final'];

router.get('/admin', ensureAdmin, async (req, res) => {
  try {
    const matches = await Match.find().sort({ matchNumber: 1 });
    const knockoutMatches = matches.filter(match => KNOCKOUT_STAGES.includes(match.stage));

    res.render('admin', { 
      user: req.user, 
      matches,
      knockoutMatches,
      researchedKnockoutSource: RESEARCHED_KNOCKOUT_SOURCE,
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

router.post('/admin/knockout/load-researched', ensureAdmin, async (req, res) => {
  try {
    const round32Matches = await Match.find({ stage: 'round_32' }).sort({ matchNumber: 1 });
    const updatedCount = await applyResearchedRound32Matches(round32Matches);

    res.redirect(`/admin?success=${encodeURIComponent(`Classificados pesquisados aplicados no Mata Mata (${updatedCount} jogos atualizados).`)}`);
  } catch (err) {
    console.error(err);
    res.redirect(`/admin?error=${encodeURIComponent('Erro ao aplicar os classificados pesquisados do mata mata.')}`);
  }
});

router.post('/admin/knockout/matches/:id/config', ensureAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const {
      teamA,
      teamB,
      teamA_code,
      teamB_code,
      nextMatchNumber,
      nextMatchPlaceholder
    } = req.body;

    const normalizedTeamA = (teamA || '').trim();
    const normalizedTeamB = (teamB || '').trim();

    if (!normalizedTeamA || !normalizedTeamB) {
      return res.redirect(`/admin?error=${encodeURIComponent('Configuração inválida: os dois times do mata mata são obrigatórios.')}`);
    }

    const normalizedTeamACode = (teamA_code || '').trim().toLowerCase();
    const normalizedTeamBCode = (teamB_code || '').trim().toLowerCase();

    const match = await Match.findById(id);
    if (!match) {
      return res.redirect(`/admin?error=${encodeURIComponent('Partida não encontrada para configurar o mata mata.')}`);
    }

    const parsedNextMatch = parseInt(nextMatchNumber, 10);
    const hasNextMatch = !isNaN(parsedNextMatch);

    if (hasNextMatch && !['teamA', 'teamB'].includes(nextMatchPlaceholder)) {
      return res.redirect(`/admin?error=${encodeURIComponent('Configuração inválida: escolha o slot do vencedor (Time A ou Time B).')}`);
    }

    match.teamA = normalizedTeamA;
    match.teamB = normalizedTeamB;
    match.teamA_code = normalizedTeamACode;
    match.teamB_code = normalizedTeamBCode;
    match.nextMatchNumber = hasNextMatch ? parsedNextMatch : null;
    match.nextMatchPlaceholder = hasNextMatch ? nextMatchPlaceholder : null;

    await match.save();

    res.redirect(`/admin?success=${encodeURIComponent(`Configuração do mata mata atualizada no jogo ${match.matchNumber}.`)}`);
  } catch (err) {
    console.error(err);
    res.redirect(`/admin?error=${encodeURIComponent('Erro interno ao salvar a configuração do mata mata.')}`);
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
