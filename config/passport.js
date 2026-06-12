const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/User');

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (err) {
    done(err, null);
  }
});

// Configure Google OAuth Strategy if client ID and Secret are provided
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: process.env.GOOGLE_CALLBACK_URL || 'http://localhost:3000/auth/google/callback',
        proxy: true
      },
      async (accessToken, refreshToken, profile, done) => {
        const email = profile.emails && profile.emails[0] ? profile.emails[0].value : '';
        const displayName = profile.displayName || 'Usuário';
        const avatarUrl = profile.photos && profile.photos[0] ? profile.photos[0].value : '';

        try {
          // Find by googleId first
          let user = await User.findOne({ googleId: profile.id });
          
          if (!user) {
            // Find by email next to merge account
            user = await User.findOne({ email });
          }

          if (user) {
            user.googleId = profile.id;
            user.displayName = displayName;
            if (avatarUrl) {
              user.avatarUrl = avatarUrl;
            }
            // Ensure admin status is always in sync with the authorised email
            user.isAdmin = email === 'eduardofranciscogabriel@gmail.com';
            await user.save();
            return done(null, user);
          }

          user = new User({
            googleId: profile.id,
            email,
            displayName,
            avatarUrl,
            isAdmin: email === 'eduardofranciscogabriel@gmail.com'
          });
          await user.save();
          return done(null, user);
        } catch (err) {
          return done(err, null);
        }
      }
    )
  );
} else {
  console.log('Google Client ID/Secret not found in environment. Google login is disabled.');
}

module.exports = passport;
