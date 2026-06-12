const express = require('express');
const { ensureAuthenticated } = require('./middleware');
const Match = require('../models/Match');
const User = require('../models/User');
const Bet = require('../models/Bet');
const router = express.Router();

router.get('/', ensureAuthenticated, async (req, res) => {
  try {
    const matches = await Match.find().sort({ matchNumber: 1 });
    const leaderboard = await User.find().sort({ points: -1, displayName: 1 });
    const userBets = await Bet.find({ userId: req.user._id });

    // Map bets by matchId for quick template lookup
    const userBetsMap = {};
    userBets.forEach(b => {
      userBetsMap[b.matchId.toString()] = b;
    });

    const currentDate = new Date();

    res.render('index', {
      user: req.user,
      matches,
      leaderboard,
      userBetsMap,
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

module.exports = router;
