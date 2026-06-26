const express = require('express');
const { ensureAuthenticated } = require('./middleware');
const Match = require('../models/Match');
const User = require('../models/User');
const Bet = require('../models/Bet');
const ChampionBet = require('../models/ChampionBet');
const AppConfig = require('../models/AppConfig');
const { extractChampionTeams, getChampionBetWindowFromConfig, CHAMPION_BET_POINTS } = require('../services/championBetService');
const router = express.Router();

const STAGE_LABELS = {
  group: 'Fase de Grupos',
  round_32: '32-Avos',
  round_16: 'Oitavas',
  quarter_final: 'Quartas',
  semi_final: 'Semifinal',
  third_place: '3º Lugar',
  final: 'Final'
};

router.get('/', ensureAuthenticated, async (req, res) => {
  try {
    const matches = await Match.find().sort({ matchNumber: 1 });
    const leaderboard = await User.find().sort({ points: -1, displayName: 1 });
    const userBets = await Bet.find({ userId: req.user._id });
    const championBet = await ChampionBet.findOne({ userId: req.user._id }).lean();

    // Map bets by matchId for quick template lookup
    const userBetsMap = {};
    userBets.forEach(b => {
      userBetsMap[b.matchId.toString()] = b;
    });

    const currentDate = new Date();
    const championTeams = extractChampionTeams(matches);
    const championBetWindow = await getChampionBetWindowFromConfig(AppConfig, currentDate);

    res.render('index', {
      user: req.user,
      matches,
      leaderboard,
      userBetsMap,
      championBet,
      championTeams,
      championBetWindow,
      championBetPoints: CHAMPION_BET_POINTS,
      currentDate,
      activeTab: req.query.tab || 'group-A'
    });
  } catch (err) {
    console.error(err);
    res.status(500).render('error', { 
      message: 'Erro ao carregar o dashboard principal.',
      user: req.user
    });
  }
});

router.get('/rules', ensureAuthenticated, (req, res) => {
  res.render('rules', { user: req.user });
});

router.get('/ranking/:userId', ensureAuthenticated, async (req, res) => {
  try {
    const { userId } = req.params;

    if (!/^[0-9a-fA-F]{24}$/.test(userId)) {
      return res.status(404).render('error', {
        message: 'Usuário não encontrado.',
        user: req.user
      });
    }

    const selectedUser = await User.findById(userId);
    if (!selectedUser) {
      return res.status(404).render('error', {
        message: 'Usuário não encontrado.',
        user: req.user
      });
    }

    const now = new Date();

    const betsWithMatch = await Bet.find({ userId })
      .populate({
        path: 'matchId',
        match: {
          $or: [
            { date: { $lte: now } },
            { status: 'finished' }
          ]
        }
      })
      .lean();

    const bets = betsWithMatch
      .filter(bet => bet.matchId)
      .sort((a, b) => new Date(b.matchId.date) - new Date(a.matchId.date));

    const totalPoints = bets.reduce((sum, bet) => sum + (bet.pointsEarned || 0), 0);

    res.render('user_bets', {
      user: req.user,
      selectedUser,
      bets,
      totalPoints,
      stageLabels: STAGE_LABELS
    });
  } catch (err) {
    console.error(err);
    res.status(500).render('error', {
      message: 'Erro ao carregar os palpites do participante.',
      user: req.user
    });
  }
});

module.exports = router;
