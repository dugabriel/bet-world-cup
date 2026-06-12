require('dotenv').config();
const mongoose = require('mongoose');
const Match = require('../models/Match');
const User = require('../models/User');
const Bet = require('../models/Bet');
const { 
  seedMatches, 
  resolveGroupStageAndProgress, 
  progressKnockoutMatch, 
  updateBetsAndUserScores 
} = require('../services/tournamentService');

async function runTest() {
  console.log('--- INICIANDO TESTE DE PROGRESSÃO DO TORNEIO ---');

  // Connect to database
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error('ERRO: MONGODB_URI não encontrada no arquivo .env');
    process.exit(1);
  }

  await mongoose.connect(mongoUri);
  console.log('Conectado ao MongoDB com sucesso.');

  // 1. Clean Database
  console.log('Limpando banco de dados...');
  await Match.deleteMany({});
  await User.deleteMany({});
  await Bet.deleteMany({});

  // 2. Create Test Users
  console.log('Criando usuários de teste...');
  const userAdmin = new User({
    googleId: 'test_admin',
    displayName: 'Teste Admin',
    email: 'admin@teste.com',
    isAdmin: true,
    points: 0
  });
  const userPlayer = new User({
    googleId: 'test_player',
    displayName: 'Teste Player',
    email: 'player@teste.com',
    isAdmin: false,
    points: 0
  });

  await userAdmin.save();
  await userPlayer.save();

  // 3. Seed Matches
  console.log('Semeando 104 partidas...');
  await seedMatches();
  const matchesCount = await Match.countDocuments();
  console.log(`Sucesso: ${matchesCount} partidas semeadas.`);
  if (matchesCount !== 104) {
    throw new Error(`Número de partidas incorreto. Esperado 104, obtido ${matchesCount}`);
  }

  // 4. Create predictions (bets) for userPlayer on all matches to test scoring
  // Player predicts:
  // - Match 1: 2 x 1 (will be 2 x 1, exact match -> +5 pts)
  // - Match 2: 1 x 0 (will be 2 x 0, correct outcome -> +3 pts)
  // - Match 3: 1 x 1 (will be 0 x 2, wrong -> 0 pts)
  console.log('Criando palpites de teste...');
  const match1 = await Match.findOne({ matchNumber: 1 });
  const match2 = await Match.findOne({ matchNumber: 2 });
  const match3 = await Match.findOne({ matchNumber: 3 });

  const bet1 = new Bet({ userId: userPlayer._id, matchId: match1._id, scoreA: 2, scoreB: 1 });
  const bet2 = new Bet({ userId: userPlayer._id, matchId: match2._id, scoreA: 1, scoreB: 0 });
  const bet3 = new Bet({ userId: userPlayer._id, matchId: match3._id, scoreA: 1, scoreB: 1 });

  await bet1.save();
  await bet2.save();
  await bet3.save();

  // 5. Simulate group matches (1 to 72)
  console.log('Simulando todos os resultados da fase de grupos...');
  const groupMatches = await Match.find({ stage: 'group' }).sort({ matchNumber: 1 });
  
  for (const match of groupMatches) {
    if (match.matchNumber === 1) {
      match.scoreA = 2;
      match.scoreB = 1;
    } else if (match.matchNumber === 2) {
      match.scoreA = 2;
      match.scoreB = 0;
    } else if (match.matchNumber === 3) {
      match.scoreA = 0;
      match.scoreB = 2;
    } else {
      // Predict simple outcomes for the rest of the matches
      // Let's make Team A win for odd matches and Team B win or draw for even matches
      if (match.matchNumber % 3 === 0) {
        match.scoreA = 2;
        match.scoreB = 1;
      } else if (match.matchNumber % 3 === 1) {
        match.scoreA = 0;
        match.scoreB = 2;
      } else {
        match.scoreA = 1;
        match.scoreB = 1;
      }
    }
    match.status = 'finished';
    await match.save();
    
    // Update scores for individual matches
    if (match.matchNumber <= 3) {
      await updateBetsAndUserScores(match);
    }
  }

  // Verify points for match 1, 2, and 3
  const updatedPlayer = await User.findById(userPlayer._id);
  console.log(`Pontos do jogador após as 3 primeiras partidas: ${updatedPlayer.points} (Esperado: 8)`);
  if (updatedPlayer.points !== 8) {
    throw new Error(`Pontuação calculada incorretamente. Esperado 8, obtido ${updatedPlayer.points}`);
  }

  // 6. Close group stage and trigger Round of 32 generation
  console.log('Chamando fechamento da fase de grupos e chaves dos 32-avos...');
  await resolveGroupStageAndProgress();

  // Verify that Round of 32 matches (73 to 88) now have real country names
  const r32Matches = await Match.find({ stage: 'round_32' }).sort({ matchNumber: 1 });
  console.log(`Verificando chaves de 32-avos...`);
  
  for (const match of r32Matches) {
    if (!match.teamA || match.teamA.includes('1º') || match.teamA.includes('2º') || match.teamA.includes('3º')) {
      throw new Error(`Match ${match.matchNumber} de 32-avos ainda contém placeholders: Team A = ${match.teamA}`);
    }
    if (!match.teamB || match.teamB.includes('1º') || match.teamB.includes('2º') || match.teamB.includes('3º')) {
      throw new Error(`Match ${match.matchNumber} de 32-avos ainda contém placeholders: Team B = ${match.teamB}`);
    }
  }
  console.log('Sucesso: Todas as 16 partidas dos 32-avos foram preenchidas com seleções classificadas!');

  // Helper function to simulate a knockout stage
  async function simulateKnockoutStage(stageName, startNum, endNum) {
    console.log(`Simulando fase: ${stageName} (Jogos ${startNum} a ${endNum})...`);
    for (let num = startNum; num <= endNum; num++) {
      const match = await Match.findOne({ matchNumber: num });
      if (!match) throw new Error(`Jogo ${num} não encontrado`);
      
      // We simulate score. Make it a win or tie with penalty shootout
      if (num % 2 === 0) {
        match.scoreA = 2;
        match.scoreB = 1;
      } else {
        // Tie and penalty shootout
        match.scoreA = 1;
        match.scoreB = 1;
        match.penaltyA = 5;
        match.penaltyB = 4;
      }
      match.status = 'finished';
      await match.save();
      await progressKnockoutMatch(match);
    }
  }

  // 7. Simular 32-avos (73-88) para gerar Oitavas (89-96)
  await simulateKnockoutStage('round_32', 73, 88);
  const r16Matches = await Match.find({ stage: 'round_16' }).sort({ matchNumber: 1 });
  for (const match of r16Matches) {
    if (!match.teamA || match.teamA.startsWith('Vence') || !match.teamB || match.teamB.startsWith('Vence')) {
      throw new Error(`Oitavas Jogo ${match.matchNumber} incompleto: ${match.teamA} vs ${match.teamB}`);
    }
  }
  console.log('Sucesso: Oitavas de final preenchidas.');

  // 8. Simular Oitavas (89-96) para gerar Quartas (97-100)
  await simulateKnockoutStage('round_16', 89, 96);
  const qfMatches = await Match.find({ stage: 'quarter_final' }).sort({ matchNumber: 1 });
  for (const match of qfMatches) {
    if (!match.teamA || match.teamA.startsWith('Vence') || !match.teamB || match.teamB.startsWith('Vence')) {
      throw new Error(`Quartas Jogo ${match.matchNumber} incompleto: ${match.teamA} vs ${match.teamB}`);
    }
  }
  console.log('Sucesso: Quartas de final preenchidas.');

  // 9. Simular Quartas (97-100) para gerar Semis (101-102)
  await simulateKnockoutStage('quarter_final', 97, 100);
  const sfMatches = await Match.find({ stage: 'semi_final' }).sort({ matchNumber: 1 });
  for (const match of sfMatches) {
    if (!match.teamA || match.teamA.startsWith('Vence') || !match.teamB || match.teamB.startsWith('Vence')) {
      throw new Error(`Semi Jogo ${match.matchNumber} incompleto: ${match.teamA} vs ${match.teamB}`);
    }
  }
  console.log('Sucesso: Semifinais preenchidas.');

  // 10. Simular Semis (101-102) para gerar Terceiro Lugar (103) e Final (104)
  await simulateKnockoutStage('semi_final', 101, 102);
  const thirdPlaceMatch = await Match.findOne({ stage: 'third_place' });
  const finalMatch = await Match.findOne({ stage: 'final' });
  
  if (!thirdPlaceMatch.teamA || thirdPlaceMatch.teamA.startsWith('Perde') || !thirdPlaceMatch.teamB || thirdPlaceMatch.teamB.startsWith('Perde')) {
    throw new Error(`Disputa de 3º lugar incompleta: ${thirdPlaceMatch.teamA} vs ${thirdPlaceMatch.teamB}`);
  }
  if (!finalMatch.teamA || finalMatch.teamA.startsWith('Vence') || !finalMatch.teamB || finalMatch.teamB.startsWith('Vence')) {
    throw new Error(`Final incompleta: ${finalMatch.teamA} vs ${finalMatch.teamB}`);
  }
  console.log(`Sucesso: Decisões de pódio prontas.`);
  console.log(`3º Lugar: ${thirdPlaceMatch.teamA} vs ${thirdPlaceMatch.teamB}`);
  console.log(`Grande Final: ${finalMatch.teamA} vs ${finalMatch.teamB}`);

  // 11. Simular Decisões
  console.log('Simulando Disputa de 3º Lugar e Final...');
  thirdPlaceMatch.scoreA = 3;
  thirdPlaceMatch.scoreB = 2;
  thirdPlaceMatch.status = 'finished';
  await thirdPlaceMatch.save();

  finalMatch.scoreA = 2;
  finalMatch.scoreB = 0;
  finalMatch.status = 'finished';
  await finalMatch.save();

  console.log('--- TESTE DE PROGRESSÃO DO TORNEIO CONCLUÍDO COM SUCESSO! ---');
  await mongoose.disconnect();
  process.exit(0);
}

runTest().catch(async (err) => {
  console.error('FALHA NO TESTE:', err);
  await mongoose.disconnect();
  process.exit(1);
});
