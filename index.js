require('dotenv').config();
const express = require('express');
const path = require('path');
const session = require('express-session');
const { MongoStore } = require('connect-mongo');
const passport = require('passport');
const connectDB = require('./config/db');

// Connect to MongoDB
connectDB();

const app = express();

// Set View Engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Static Files
app.use(express.static(path.join(__dirname, 'public')));

// Body Parsers
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session Configuration
app.use(session({
  secret: process.env.SESSION_SECRET || 'copa2026bolao-secreta',
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({
    mongoUrl: connectDB.getSafeMongoUri(process.env.MONGODB_URI),
    collectionName: 'sessions'
  }),
  cookie: { 
    maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
    secure: false // Set to true if using HTTPS in production
  }
}));

// Initialize Passport
require('./config/passport');
app.use(passport.initialize());
app.use(passport.session());

// Routes
const authRoutes = require('./routes/auth');
const indexRoutes = require('./routes/index');
const betsRoutes = require('./routes/bets');
const adminRoutes = require('./routes/admin');

app.use('/', authRoutes);
app.use('/', indexRoutes);
app.use('/', betsRoutes);
app.use('/', adminRoutes);

// 404 Route handler
app.use((req, res, next) => {
  res.status(404).render('error', {
    message: 'A página que você está procurando não existe.',
    user: req.user
  });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).render('error', {
    message: 'Desculpe, ocorreu um erro interno no servidor.',
    user: req.user
  });
});

// Auto-seed database if empty on startup
const Match = require('./models/Match');
const { seedMatches } = require('./services/tournamentService');

Match.countDocuments()
  .then(count => {
    if (count === 0) {
      console.log('Nenhuma partida encontrada no banco de dados. Executando seed de 104 jogos da Copa 2026...');
      return seedMatches();
    }
  })
  .then((seeded) => {
    if (seeded) {
      console.log('Seeding das 104 partidas executado com sucesso!');
    } else {
      console.log('Banco de dados já contém dados de partidas.');
    }
  })
  .catch(err => {
    console.error('Falha ao verificar/executar o seeding de partidas:', err);
  });

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor rodando com sucesso em http://localhost:${PORT}`);
});
