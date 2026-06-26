const express = require('express');
const { ensureAuthenticated } = require('./middleware');
const Match = require('../models/Match');
const Bet = require('../models/Bet');
const ChampionBet = require('../models/ChampionBet');
const AppConfig = require('../models/AppConfig');
const { extractChampionTeams, getChampionBetWindowFromConfig, CHAMPION_BET_POINTS } = require('../services/championBetService');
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

router.post('/bets/champion', ensureAuthenticated, async (req, res) => {
  try {
    const { teamName } = req.body;
    const selectedTeamName = (teamName || '').trim();

    if (!selectedTeamName) {
      return res.status(400).json({
        success: false,
        message: 'Selecione uma seleção campeã para salvar seu palpite.'
      });
    }

    const matches = await Match.find().select('date stage teamA teamB teamA_code teamB_code').lean();
    const championBetWindow = await getChampionBetWindowFromConfig(AppConfig, new Date());

    if (!championBetWindow.isOpen) {
      const closeLabel = championBetWindow.closesAt
        ? championBetWindow.closesAt.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })
        : 'indisponível';

      return res.status(400).json({
        success: false,
        message: `Prazo encerrado. A aposta de campeão (vale ${CHAMPION_BET_POINTS} pontos) ficou aberta por 7 dias (até ${closeLabel}).`
      });
    }

    const championTeams = extractChampionTeams(matches);
    const normalizedSelectedTeam = selectedTeamName.toLowerCase();
    const selectedTeam = championTeams.find(team => team.name.toLowerCase() === normalizedSelectedTeam);

    if (!selectedTeam) {
      return res.status(400).json({
        success: false,
        message: 'Seleção inválida. Escolha um time disponível na lista.'
      });
    }

    const savedBet = await ChampionBet.findOneAndUpdate(
      { userId: req.user._id },
      {
        userId: req.user._id,
        teamName: selectedTeam.name,
        teamCode: selectedTeam.code
      },
      {
        upsert: true,
        returnDocument: 'after',
        runValidators: true,
        setDefaultsOnInsert: true
      }
    );

    return res.json({
      success: true,
      message: 'Palpite de campeão salvo com sucesso!',
      championBet: {
        teamName: savedBet.teamName,
        teamCode: savedBet.teamCode
      }
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      success: false,
      message: 'Erro interno ao salvar o palpite de campeão.'
    });
  }
});

module.exports = router;
