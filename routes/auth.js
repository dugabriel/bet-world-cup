const express = require('express');
const passport = require('passport');
const User = require('../models/User');
const router = express.Router();

router.get('/login', (req, res) => {
  if (req.isAuthenticated && req.isAuthenticated()) {
    return res.redirect('/');
  }
  const googleEnabled = !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  res.render('login', { 
    googleEnabled, 
    mockEnabled: process.env.MOCK_LOGIN === 'true' 
  });
});

router.get('/auth/google', (req, res, next) => {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return res.status(500).send('Google OAuth not configured in .env');
  }
  passport.authenticate('google', { scope: ['profile', 'email'] })(req, res, next);
});

router.get('/auth/google/callback', 
  passport.authenticate('google', { failureRedirect: '/login' }),
  (req, res) => {
    res.redirect('/');
  }
);

router.get('/auth/logout', (req, res, next) => {
  req.logout((err) => {
    if (err) return next(err);
    res.redirect('/login');
  });
});

// Mock login for development
router.post('/auth/mock', async (req, res) => {
  if (process.env.MOCK_LOGIN !== 'true') {
    return res.status(403).send('Mock login is disabled in production.');
  }

  const { mockUserId } = req.body;
  let userDetails = {};

  if (mockUserId === 'admin') {
    userDetails = { 
      email: 'admin@bolao.com', 
      displayName: 'Eduardo (Admin)', 
      isAdmin: true,
      avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=100&h=100&q=80' 
    };
  } else if (mockUserId === 'user1') {
    userDetails = { 
      email: 'joao@bolao.com', 
      displayName: 'João Silva', 
      isAdmin: false,
      avatarUrl: 'https://images.unsplash.com/photo-1599566150163-29194dcaad36?auto=format&fit=crop&w=100&h=100&q=80'
    };
  } else if (mockUserId === 'user2') {
    userDetails = { 
      email: 'maria@bolao.com', 
      displayName: 'Maria Santos', 
      isAdmin: false,
      avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=100&h=100&q=80'
    };
  } else if (mockUserId === 'user3') {
    userDetails = { 
      email: 'pedro@bolao.com', 
      displayName: 'Pedro Lima', 
      isAdmin: false,
      avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=100&h=100&q=80'
    };
  } else {
    return res.redirect('/login');
  }

  try {
    let user = await User.findOne({ email: userDetails.email });
    if (!user) {
      user = new User(userDetails);
      await user.save();
    }
    
    req.login(user, (err) => {
      if (err) {
        console.error(err);
        return res.redirect('/login');
      }
      res.redirect('/');
    });
  } catch (err) {
    console.error(err);
    res.redirect('/login');
  }
});

module.exports = router;
