const Match = require('../models/Match');
const User = require('../models/User');
const Bet = require('../models/Bet');

// Real 48 teams of the 2026 FIFA World Cup with ISO 3166-1 alpha-2 codes (for flagcdn.com)
const teams = [
  // Group A (host Mexico)
  { name: 'México', code: 'mx', group: 'A' },
  { name: 'África do Sul', code: 'za', group: 'A' },
  { name: 'Coreia do Sul', code: 'kr', group: 'A' },
  { name: 'República Tcheca', code: 'cz', group: 'A' },
  // Group B (host Canada)
  { name: 'Canadá', code: 'ca', group: 'B' },
  { name: 'Bósnia e Herzegovina', code: 'ba', group: 'B' },
  { name: 'Catar', code: 'qa', group: 'B' },
  { name: 'Suíça', code: 'ch', group: 'B' },
  // Group C
  { name: 'Brasil', code: 'br', group: 'C' },
  { name: 'Marrocos', code: 'ma', group: 'C' },
  { name: 'Haiti', code: 'ht', group: 'C' },
  { name: 'Escócia', code: 'gb-sct', group: 'C' },
  // Group D (host USA)
  { name: 'Estados Unidos', code: 'us', group: 'D' },
  { name: 'Paraguai', code: 'py', group: 'D' },
  { name: 'Austrália', code: 'au', group: 'D' },
  { name: 'Turquia', code: 'tr', group: 'D' },
  // Group E
  { name: 'Alemanha', code: 'de', group: 'E' },
  { name: 'Curaçao', code: 'cw', group: 'E' },
  { name: 'Costa do Marfim', code: 'ci', group: 'E' },
  { name: 'Equador', code: 'ec', group: 'E' },
  // Group F
  { name: 'Holanda', code: 'nl', group: 'F' },
  { name: 'Japão', code: 'jp', group: 'F' },
  { name: 'Suécia', code: 'se', group: 'F' },
  { name: 'Tunísia', code: 'tn', group: 'F' },
  // Group G
  { name: 'Bélgica', code: 'be', group: 'G' },
  { name: 'Egito', code: 'eg', group: 'G' },
  { name: 'Irã', code: 'ir', group: 'G' },
  { name: 'Nova Zelândia', code: 'nz', group: 'G' },
  // Group H
  { name: 'Espanha', code: 'es', group: 'H' },
  { name: 'Cabo Verde', code: 'cv', group: 'H' },
  { name: 'Arábia Saudita', code: 'sa', group: 'H' },
  { name: 'Uruguai', code: 'uy', group: 'H' },
  // Group I
  { name: 'França', code: 'fr', group: 'I' },
  { name: 'Senegal', code: 'sn', group: 'I' },
  { name: 'Iraque', code: 'iq', group: 'I' },
  { name: 'Noruega', code: 'no', group: 'I' },
  // Group J
  { name: 'Argentina', code: 'ar', group: 'J' },
  { name: 'Argélia', code: 'dz', group: 'J' },
  { name: 'Áustria', code: 'at', group: 'J' },
  { name: 'Jordânia', code: 'jo', group: 'J' },
  // Group K
  { name: 'Portugal', code: 'pt', group: 'K' },
  { name: 'Congo RD', code: 'cd', group: 'K' },
  { name: 'Uzbequistão', code: 'uz', group: 'K' },
  { name: 'Colômbia', code: 'co', group: 'K' },
  // Group L
  { name: 'Inglaterra', code: 'gb-eng', group: 'L' },
  { name: 'Croácia', code: 'hr', group: 'L' },
  { name: 'Gana', code: 'gh', group: 'L' },
  { name: 'Panamá', code: 'pa', group: 'L' }
];

// Lookup map to find team code by name
const teamCodeMap = {};
teams.forEach(t => {
  teamCodeMap[t.name] = t.code;
});

// Group configs
const groupStages = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];

/**
 * Calculate the points earned for a prediction
 */
function calculatePoints(bet, match) {
  if (match.scoreA === null || match.scoreB === null) return 0;
  
  const betA = bet.scoreA;
  const betB = bet.scoreB;
  const realA = match.scoreA;
  const realB = match.scoreB;

  // Rule 1: Exact score (5 points)
  if (betA === realA && betB === realB) {
    return 5;
  }

  // Rule 2: Correct outcome (win/draw/loss) but incorrect score (3 points)
  const betOutcome = Math.sign(betA - betB);
  const realOutcome = Math.sign(realA - realB);
  if (betOutcome === realOutcome) {
    return 3;
  }

  // Rule 3: Wrong outcome (0 points)
  return 0;
}

/**
 * Seed matches into the database if not already seeded
 */
async function seedMatches() {
  const count = await Match.countDocuments();
  if (count > 0) {
    console.log('Matches already seeded. Skipping...');
    return;
  }

  console.log('Seeding tournament matches with real FIFA 2026 schedule...');
  const matchDocs = [];
  let matchNumber = 1;

  // -------------------------------------------------------------------------
  // 1. Group stage (Matches 1–72) — real FIFA 2026 dates (BRT = UTC-3)
  // -------------------------------------------------------------------------
  const getGroupTeams = (g) => teams.filter(t => t.group === g);

  // Round-robin pairings (same for every group):
  //  Matchday 1: team[0] vs team[1], team[2] vs team[3]
  //  Matchday 2: team[0] vs team[2], team[1] vs team[3]
  //  Matchday 3: team[3] vs team[0], team[1] vs team[2]  ← both simultaneous
  const roundPairs = [
    [[0, 1], [2, 3]],
    [[0, 2], [1, 3]],
    [[3, 0], [1, 2]]
  ];

  // Exact UTC kickoff times for every group stage match (source: official FIFA 2026 schedule).
  // Key format: 'GROUP-MATCHDAY-PAIRIDX'
  // PAIRIDX 0 = first pair of the matchday, 1 = second pair (see roundPairs above).
  // All timestamps are UTC; BRT = UTC-3.
  const groupMatchSchedule = {
    // --- Matchday 1 ---
    'A-1-0': '2026-06-11T19:00:00Z', // México vs África do Sul       → 16:00 BRT
    'A-1-1': '2026-06-12T02:00:00Z', // Coreia do Sul vs Rep. Tcheca  → 23:00 BRT
    'B-1-0': '2026-06-12T19:00:00Z', // Canadá vs Bósnia              → 16:00 BRT
    'B-1-1': '2026-06-13T19:00:00Z', // Catar vs Suíça                → 16:00 BRT (13/jun)
    'C-1-0': '2026-06-13T22:00:00Z', // Brasil vs Marrocos            → 19:00 BRT
    'C-1-1': '2026-06-14T01:00:00Z', // Haiti vs Escócia              → 22:00 BRT
    'D-1-0': '2026-06-13T01:00:00Z', // Estados Unidos vs Paraguai    → 22:00 BRT (12/jun)
    'D-1-1': '2026-06-14T04:00:00Z', // Austrália vs Turquia          → 01:00 BRT (14/jun)
    'E-1-0': '2026-06-14T17:00:00Z', // Alemanha vs Curaçao           → 14:00 BRT
    'E-1-1': '2026-06-14T23:00:00Z', // Costa do Marfim vs Equador    → 20:00 BRT
    'F-1-0': '2026-06-14T20:00:00Z', // Holanda vs Japão              → 17:00 BRT
    'F-1-1': '2026-06-15T02:00:00Z', // Suécia vs Tunísia             → 23:00 BRT
    'G-1-0': '2026-06-15T19:00:00Z', // Bélgica vs Egito              → 16:00 BRT
    'G-1-1': '2026-06-16T01:00:00Z', // Irã vs Nova Zelândia          → 22:00 BRT
    'H-1-0': '2026-06-15T16:00:00Z', // Espanha vs Cabo Verde         → 13:00 BRT
    'H-1-1': '2026-06-15T22:00:00Z', // Arábia Saudita vs Uruguai     → 19:00 BRT
    'I-1-0': '2026-06-16T19:00:00Z', // França vs Senegal             → 16:00 BRT
    'I-1-1': '2026-06-16T22:00:00Z', // Iraque vs Noruega             → 19:00 BRT
    'J-1-0': '2026-06-17T01:00:00Z', // Argentina vs Argélia          → 22:00 BRT (16/jun)
    'J-1-1': '2026-06-17T04:00:00Z', // Áustria vs Jordânia           → 01:00 BRT (17/jun)
    'K-1-0': '2026-06-17T17:00:00Z', // Portugal vs Congo RD          → 14:00 BRT
    'K-1-1': '2026-06-18T02:00:00Z', // Uzbequistão vs Colômbia       → 23:00 BRT
    'L-1-0': '2026-06-17T20:00:00Z', // Inglaterra vs Croácia         → 17:00 BRT
    'L-1-1': '2026-06-17T23:00:00Z', // Gana vs Panamá                → 20:00 BRT
    // --- Matchday 2 ---
    'A-2-0': '2026-06-19T01:00:00Z', // México vs Coreia do Sul       → 22:00 BRT (18/jun)
    'A-2-1': '2026-06-18T16:00:00Z', // África do Sul vs Rep. Tcheca  → 13:00 BRT
    'B-2-0': '2026-06-18T22:00:00Z', // Canadá vs Catar               → 19:00 BRT
    'B-2-1': '2026-06-18T19:00:00Z', // Bósnia vs Suíça               → 16:00 BRT
    'C-2-0': '2026-06-20T00:30:00Z', // Brasil vs Haiti                → 21:30 BRT (19/jun)
    'C-2-1': '2026-06-19T22:00:00Z', // Marrocos vs Escócia           → 19:00 BRT
    'D-2-0': '2026-06-19T19:00:00Z', // Estados Unidos vs Austrália   → 16:00 BRT
    'D-2-1': '2026-06-20T03:00:00Z', // Paraguai vs Turquia           → 00:00 BRT (20/jun)
    'E-2-0': '2026-06-20T20:00:00Z', // Alemanha vs Costa do Marfim   → 17:00 BRT
    'E-2-1': '2026-06-21T00:00:00Z', // Curaçao vs Equador            → 21:00 BRT (20/jun)
    'F-2-0': '2026-06-20T17:00:00Z', // Holanda vs Suécia             → 14:00 BRT
    'F-2-1': '2026-06-21T04:00:00Z', // Japão vs Tunísia              → 01:00 BRT (21/jun)
    'G-2-0': '2026-06-21T19:00:00Z', // Bélgica vs Irã                → 16:00 BRT
    'G-2-1': '2026-06-22T01:00:00Z', // Egito vs Nova Zelândia        → 22:00 BRT
    'H-2-0': '2026-06-21T16:00:00Z', // Espanha vs Arábia Saudita     → 13:00 BRT
    'H-2-1': '2026-06-21T22:00:00Z', // Cabo Verde vs Uruguai         → 19:00 BRT
    'I-2-0': '2026-06-22T21:00:00Z', // França vs Iraque              → 18:00 BRT
    'I-2-1': '2026-06-23T00:00:00Z', // Senegal vs Noruega            → 21:00 BRT
    'J-2-0': '2026-06-22T17:00:00Z', // Argentina vs Áustria          → 14:00 BRT
    'J-2-1': '2026-06-23T03:00:00Z', // Argélia vs Jordânia           → 00:00 BRT (23/jun)
    'K-2-0': '2026-06-23T17:00:00Z', // Portugal vs Uzbequistão       → 14:00 BRT
    'K-2-1': '2026-06-24T02:00:00Z', // Congo RD vs Colômbia          → 23:00 BRT
    'L-2-0': '2026-06-23T20:00:00Z', // Inglaterra vs Gana            → 17:00 BRT
    'L-2-1': '2026-06-23T23:00:00Z', // Croácia vs Panamá             → 20:00 BRT
    // --- Matchday 3 (jogos simultâneos dentro de cada grupo) ---
    'A-3-0': '2026-06-25T01:00:00Z', // Rep. Tcheca vs México         → 22:00 BRT (24/jun)
    'A-3-1': '2026-06-25T01:00:00Z', // África do Sul vs Coreia do Sul→ 22:00 BRT (24/jun)
    'B-3-0': '2026-06-24T19:00:00Z', // Suíça vs Canadá               → 16:00 BRT
    'B-3-1': '2026-06-24T19:00:00Z', // Bósnia vs Catar               → 16:00 BRT
    'C-3-0': '2026-06-24T22:00:00Z', // Escócia vs Brasil             → 19:00 BRT
    'C-3-1': '2026-06-24T22:00:00Z', // Marrocos vs Haiti             → 19:00 BRT
    'D-3-0': '2026-06-26T02:00:00Z', // Turquia vs EUA                → 23:00 BRT (25/jun)
    'D-3-1': '2026-06-26T02:00:00Z', // Paraguai vs Austrália         → 23:00 BRT (25/jun)
    'E-3-0': '2026-06-25T20:00:00Z', // Equador vs Alemanha           → 17:00 BRT
    'E-3-1': '2026-06-25T20:00:00Z', // Curaçao vs Costa do Marfim    → 17:00 BRT
    'F-3-0': '2026-06-25T23:00:00Z', // Tunísia vs Holanda            → 20:00 BRT
    'F-3-1': '2026-06-25T23:00:00Z', // Japão vs Suécia               → 20:00 BRT
    'G-3-0': '2026-06-27T03:00:00Z', // Nova Zelândia vs Bélgica      → 00:00 BRT (27/jun)
    'G-3-1': '2026-06-27T03:00:00Z', // Egito vs Irã                  → 00:00 BRT (27/jun)
    'H-3-0': '2026-06-27T00:00:00Z', // Uruguai vs Espanha            → 21:00 BRT (26/jun)
    'H-3-1': '2026-06-27T00:00:00Z', // Cabo Verde vs Arábia Saudita  → 21:00 BRT (26/jun)
    'I-3-0': '2026-06-26T19:00:00Z', // Noruega vs França             → 16:00 BRT
    'I-3-1': '2026-06-26T19:00:00Z', // Senegal vs Iraque             → 16:00 BRT
    'J-3-0': '2026-06-28T02:00:00Z', // Jordânia vs Argentina         → 23:00 BRT (27/jun)
    'J-3-1': '2026-06-28T02:00:00Z', // Argélia vs Áustria            → 23:00 BRT (27/jun)
    'K-3-0': '2026-06-27T23:30:00Z', // Colômbia vs Portugal          → 20:30 BRT
    'K-3-1': '2026-06-27T23:30:00Z', // Congo RD vs Uzbequistão       → 20:30 BRT
    'L-3-0': '2026-06-27T21:00:00Z', // Panamá vs Inglaterra          → 18:00 BRT
    'L-3-1': '2026-06-27T21:00:00Z', // Croácia vs Gana               → 18:00 BRT
  };

  // groupDates is used only to determine the sort order (and thus match numbers).
  // The actual kickoff times come from groupMatchSchedule above.
  const groupDates = {
    A: ['2026-06-11', '2026-06-18', '2026-06-24'],
    B: ['2026-06-12', '2026-06-18', '2026-06-24'],
    C: ['2026-06-13', '2026-06-19', '2026-06-24'],
    D: ['2026-06-12', '2026-06-19', '2026-06-25'],
    E: ['2026-06-14', '2026-06-20', '2026-06-25'],
    F: ['2026-06-14', '2026-06-20', '2026-06-25'],
    G: ['2026-06-15', '2026-06-21', '2026-06-26'],
    H: ['2026-06-15', '2026-06-21', '2026-06-26'],
    I: ['2026-06-16', '2026-06-22', '2026-06-26'],
    J: ['2026-06-16', '2026-06-22', '2026-06-27'],
    K: ['2026-06-17', '2026-06-23', '2026-06-27'],
    L: ['2026-06-17', '2026-06-23', '2026-06-27']
  };

  // Build chronological order for the 72 group matches.
  // We process matchday 1, then 2, then 3, iterating over groups in date order.
  const scheduleEntries = [];
  for (let md = 1; md <= 3; md++) {
    const sortedGroups = [...groupStages].sort((a, b) =>
      groupDates[a][md - 1].localeCompare(groupDates[b][md - 1]) || a.localeCompare(b)
    );
    for (const g of sortedGroups) {
      const pairs = roundPairs[md - 1];
      for (let pairIdx = 0; pairIdx < pairs.length; pairIdx++) {
        scheduleEntries.push({ group: g, matchday: md, pairIdx });
      }
    }
  }

  // Generate match documents from the schedule
  for (const entry of scheduleEntries) {
    const { group, matchday, pairIdx } = entry;
    const t = getGroupTeams(group);
    const [idxA, idxB] = roundPairs[matchday - 1][pairIdx];
    const scheduleKey = `${group}-${matchday}-${pairIdx}`;
    const matchDate = new Date(groupMatchSchedule[scheduleKey]);

    // Real stadium names for the host cities (approximated by group/matchday)
    const venues = {
      A: 'Estadio Azteca, Cidade do México',
      B: 'BMO Field, Toronto',
      C: 'MetLife Stadium, Nova Jersey',
      D: 'AT&T Stadium, Dallas',
      E: 'Allianz Arena, Nova Jersey',
      F: 'SoFi Stadium, Los Angeles',
      G: 'Lumen Field, Seattle',
      H: 'Hard Rock Stadium, Miami',
      I: 'Gillette Stadium, Boston',
      J: 'BC Place, Vancouver',
      K: 'Lincoln Financial Field, Filadélfia',
      L: 'Mercedes-Benz Stadium, Atlanta'
    };

    // Match 1 (Mexico vs South Africa) was already played on June 11 – mark it finished
    const isMatch1 = matchNumber === 1;

    matchDocs.push({
      matchNumber: matchNumber++,
      stage: 'group',
      groupName: group,
      teamA: t[idxA].name,
      teamB: t[idxB].name,
      teamA_code: t[idxA].code,
      teamB_code: t[idxB].code,
      date: matchDate,
      venue: venues[group] || `Copa 2026 – Grupo ${group}`,
      ...(isMatch1 && { status: 'finished', scoreA: 2, scoreB: 0 })
    });
  }

  // -------------------------------------------------------------------------
  // 2. Round of 32 — Matches 73–88 (official FIFA 2026 bracket)
  // -------------------------------------------------------------------------
  const round32Config = [
    // Match 73: Runner-up A vs Runner-up B
    { matchNumber: 73, teamA: '2º Grupo A', teamB: '2º Grupo B', nextMatchNumber: 90, nextMatchPlaceholder: 'teamA' },
    // Match 74: Winner E vs Best 3rd (A/B/C/D/F)
    { matchNumber: 74, teamA: '1º Grupo E', teamB: 'Melhor 3º (1)', nextMatchNumber: 89, nextMatchPlaceholder: 'teamA' },
    // Match 75: Winner F vs Runner-up C
    { matchNumber: 75, teamA: '1º Grupo F', teamB: '2º Grupo C', nextMatchNumber: 90, nextMatchPlaceholder: 'teamB' },
    // Match 76: Winner C vs Runner-up F
    { matchNumber: 76, teamA: '1º Grupo C', teamB: '2º Grupo F', nextMatchNumber: 91, nextMatchPlaceholder: 'teamA' },
    // Match 77: Winner I vs Best 3rd (C/D/F/G/H)
    { matchNumber: 77, teamA: '1º Grupo I', teamB: 'Melhor 3º (2)', nextMatchNumber: 89, nextMatchPlaceholder: 'teamB' },
    // Match 78: Runner-up E vs Runner-up I
    { matchNumber: 78, teamA: '2º Grupo E', teamB: '2º Grupo I', nextMatchNumber: 91, nextMatchPlaceholder: 'teamB' },
    // Match 79: Winner A vs Best 3rd (C/E/F/H/I)
    { matchNumber: 79, teamA: '1º Grupo A', teamB: 'Melhor 3º (3)', nextMatchNumber: 92, nextMatchPlaceholder: 'teamA' },
    // Match 80: Winner L vs Best 3rd (E/H/I/J/K)
    { matchNumber: 80, teamA: '1º Grupo L', teamB: 'Melhor 3º (4)', nextMatchNumber: 92, nextMatchPlaceholder: 'teamB' },
    // Match 81: Winner D vs Best 3rd (B/E/F/I/J)
    { matchNumber: 81, teamA: '1º Grupo D', teamB: 'Melhor 3º (5)', nextMatchNumber: 94, nextMatchPlaceholder: 'teamA' },
    // Match 82: Winner G vs Best 3rd (A/E/H/I/J)
    { matchNumber: 82, teamA: '1º Grupo G', teamB: 'Melhor 3º (6)', nextMatchNumber: 94, nextMatchPlaceholder: 'teamB' },
    // Match 83: Runner-up K vs Runner-up L
    { matchNumber: 83, teamA: '2º Grupo K', teamB: '2º Grupo L', nextMatchNumber: 93, nextMatchPlaceholder: 'teamA' },
    // Match 84: Winner H vs Runner-up J
    { matchNumber: 84, teamA: '1º Grupo H', teamB: '2º Grupo J', nextMatchNumber: 93, nextMatchPlaceholder: 'teamB' },
    // Match 85: Winner B vs Best 3rd (E/F/G/I/J)
    { matchNumber: 85, teamA: '1º Grupo B', teamB: 'Melhor 3º (7)', nextMatchNumber: 96, nextMatchPlaceholder: 'teamA' },
    // Match 86: Winner J vs Runner-up H
    { matchNumber: 86, teamA: '1º Grupo J', teamB: '2º Grupo H', nextMatchNumber: 95, nextMatchPlaceholder: 'teamA' },
    // Match 87: Winner K vs Best 3rd (D/E/I/J/L)
    { matchNumber: 87, teamA: '1º Grupo K', teamB: 'Melhor 3º (8)', nextMatchNumber: 96, nextMatchPlaceholder: 'teamB' },
    // Match 88: Runner-up D vs Runner-up G
    { matchNumber: 88, teamA: '2º Grupo D', teamB: '2º Grupo G', nextMatchNumber: 95, nextMatchPlaceholder: 'teamB' }
  ];

  const r32Venues = [
    'MetLife Stadium, Nova Jersey', 'AT&T Stadium, Dallas',
    'SoFi Stadium, Los Angeles', 'Hard Rock Stadium, Miami',
    'Gillette Stadium, Boston', 'Lumen Field, Seattle',
    'BC Place, Vancouver', 'Mercedes-Benz Stadium, Atlanta',
    'Estadio Azteca, Cidade do México', 'Arrowhead Stadium, Kansas City',
    'NRG Stadium, Houston', 'Lincoln Financial Field, Filadélfia',
    'Estadio BBVA, Monterrey', 'Bank of America Stadium, Charlotte',
    'Estadio Akron, Guadalajara', 'Empower Field, Denver'
  ];

  // Exact UTC kickoff times for each R32 match (matches 73–88)
  const r32Dates = [
    '2026-06-28T19:00:00Z', // Match 73 – 16:00 BRT
    '2026-06-29T20:30:00Z', // Match 74 – 17:30 BRT
    '2026-06-30T01:00:00Z', // Match 75 – 22:00 BRT (29/jun)
    '2026-06-29T17:00:00Z', // Match 76 – 14:00 BRT
    '2026-06-30T21:00:00Z', // Match 77 – 18:00 BRT
    '2026-06-30T17:00:00Z', // Match 78 – 14:00 BRT
    '2026-07-01T01:00:00Z', // Match 79 – 22:00 BRT (30/jun)
    '2026-07-01T16:00:00Z', // Match 80 – 13:00 BRT
    '2026-07-02T00:00:00Z', // Match 81 – 21:00 BRT (1/jul)
    '2026-07-01T20:00:00Z', // Match 82 – 17:00 BRT
    '2026-07-02T23:00:00Z', // Match 83 – 20:00 BRT
    '2026-07-02T19:00:00Z', // Match 84 – 16:00 BRT
    '2026-07-03T03:00:00Z', // Match 85 – 00:00 BRT (3/jul)
    '2026-07-03T22:00:00Z', // Match 86 – 19:00 BRT
    '2026-07-04T01:30:00Z', // Match 87 – 22:30 BRT (3/jul)
    '2026-07-03T18:00:00Z', // Match 88 – 15:00 BRT
  ];

  for (let i = 0; i < round32Config.length; i++) {
    const config = round32Config[i];
    matchDocs.push({
      ...config,
      stage: 'round_32',
      date: new Date(r32Dates[i]),
      venue: r32Venues[i] || `Arena Copa 2026 – Rodada de 32`
    });
  }

  // -------------------------------------------------------------------------
  // 3. Round of 16 — Matches 89–96
  // -------------------------------------------------------------------------
  const round16Config = [
    { matchNumber: 89, teamA: 'Vencedor Jogo 74', teamB: 'Vencedor Jogo 77', nextMatchNumber: 97, nextMatchPlaceholder: 'teamA' },
    { matchNumber: 90, teamA: 'Vencedor Jogo 73', teamB: 'Vencedor Jogo 75', nextMatchNumber: 97, nextMatchPlaceholder: 'teamB' },
    { matchNumber: 91, teamA: 'Vencedor Jogo 76', teamB: 'Vencedor Jogo 78', nextMatchNumber: 99, nextMatchPlaceholder: 'teamA' },
    { matchNumber: 92, teamA: 'Vencedor Jogo 79', teamB: 'Vencedor Jogo 80', nextMatchNumber: 99, nextMatchPlaceholder: 'teamB' },
    { matchNumber: 93, teamA: 'Vencedor Jogo 83', teamB: 'Vencedor Jogo 84', nextMatchNumber: 98, nextMatchPlaceholder: 'teamA' },
    { matchNumber: 94, teamA: 'Vencedor Jogo 81', teamB: 'Vencedor Jogo 82', nextMatchNumber: 98, nextMatchPlaceholder: 'teamB' },
    { matchNumber: 95, teamA: 'Vencedor Jogo 86', teamB: 'Vencedor Jogo 88', nextMatchNumber: 100, nextMatchPlaceholder: 'teamA' },
    { matchNumber: 96, teamA: 'Vencedor Jogo 85', teamB: 'Vencedor Jogo 87', nextMatchNumber: 100, nextMatchPlaceholder: 'teamB' }
  ];

  // Exact UTC kickoff times for each R16 match (matches 89–96)
  const r16Dates = [
    '2026-07-04T17:00:00Z', // Match 89 – 14:00 BRT
    '2026-07-04T21:00:00Z', // Match 90 – 18:00 BRT
    '2026-07-05T20:00:00Z', // Match 91 – 17:00 BRT
    '2026-07-06T00:00:00Z', // Match 92 – 21:00 BRT (5/jul)
    '2026-07-06T19:00:00Z', // Match 93 – 16:00 BRT
    '2026-07-07T00:00:00Z', // Match 94 – 21:00 BRT (6/jul)
    '2026-07-07T16:00:00Z', // Match 95 – 13:00 BRT
    '2026-07-07T20:00:00Z', // Match 96 – 17:00 BRT
  ];

  for (let i = 0; i < round16Config.length; i++) {
    const config = round16Config[i];
    matchDocs.push({
      ...config,
      stage: 'round_16',
      date: new Date(r16Dates[i]),
      venue: `Copa 2026 – Oitavas ${i + 1}`
    });
  }

  // -------------------------------------------------------------------------
  // 4. Quarter-finals — Matches 97–100
  // -------------------------------------------------------------------------
  const qfConfig = [
    { matchNumber: 97, teamA: 'Vencedor Jogo 89', teamB: 'Vencedor Jogo 90', nextMatchNumber: 101, nextMatchPlaceholder: 'teamA' },
    { matchNumber: 98, teamA: 'Vencedor Jogo 93', teamB: 'Vencedor Jogo 94', nextMatchNumber: 101, nextMatchPlaceholder: 'teamB' },
    { matchNumber: 99, teamA: 'Vencedor Jogo 91', teamB: 'Vencedor Jogo 92', nextMatchNumber: 102, nextMatchPlaceholder: 'teamA' },
    { matchNumber: 100, teamA: 'Vencedor Jogo 95', teamB: 'Vencedor Jogo 96', nextMatchNumber: 102, nextMatchPlaceholder: 'teamB' }
  ];

  // Exact UTC kickoff times for each QF match (matches 97–100)
  const qfDates = [
    '2026-07-09T20:00:00Z', // Match 97 – 17:00 BRT
    '2026-07-10T19:00:00Z', // Match 98 – 16:00 BRT
    '2026-07-11T21:00:00Z', // Match 99 – 18:00 BRT
    '2026-07-12T01:00:00Z', // Match 100 – 22:00 BRT (11/jul)
  ];

  for (let i = 0; i < qfConfig.length; i++) {
    const config = qfConfig[i];
    matchDocs.push({
      ...config,
      stage: 'quarter_final',
      date: new Date(qfDates[i]),
      venue: `Copa 2026 – Quartas ${i + 1}`
    });
  }

  // -------------------------------------------------------------------------
  // 5. Semi-finals — Matches 101–102
  // -------------------------------------------------------------------------
  const sfConfig = [
    { matchNumber: 101, teamA: 'Vencedor Jogo 97', teamB: 'Vencedor Jogo 98', nextMatchNumber: 104, nextMatchPlaceholder: 'teamA' },
    { matchNumber: 102, teamA: 'Vencedor Jogo 99', teamB: 'Vencedor Jogo 100', nextMatchNumber: 104, nextMatchPlaceholder: 'teamB' }
  ];

  // Exact UTC kickoff times for each SF match (matches 101–102)
  const sfDates = [
    '2026-07-14T19:00:00Z', // Match 101 – 16:00 BRT
    '2026-07-15T19:00:00Z', // Match 102 – 16:00 BRT
  ];

  for (let i = 0; i < sfConfig.length; i++) {
    const config = sfConfig[i];
    matchDocs.push({
      ...config,
      stage: 'semi_final',
      date: new Date(sfDates[i]),
      venue: `Copa 2026 – Semifinal ${i + 1}`
    });
  }

  // -------------------------------------------------------------------------
  // 6. Third place & Final — Matches 103–104
  // -------------------------------------------------------------------------
  matchDocs.push({
    matchNumber: 103,
    stage: 'third_place',
    teamA: 'Perdedor Jogo 101',
    teamB: 'Perdedor Jogo 102',
    date: new Date('2026-07-18T21:00:00Z'), // 18:00 BRT
    venue: 'MetLife Stadium, Nova Jersey'
  });
  matchDocs.push({
    matchNumber: 104,
    stage: 'final',
    teamA: 'Vencedor Jogo 101',
    teamB: 'Vencedor Jogo 102',
    date: new Date('2026-07-19T19:00:00Z'), // 16:00 BRT
    venue: 'MetLife Stadium, Nova Jersey'
  });

  await Match.insertMany(matchDocs);
  console.log(`Database seeded with ${matchDocs.length} matches. Match 1 (México 2×0 África do Sul) already marked as finished.`);
}

/**
 * Calculates group standings and populates the Round of 32
 */
async function resolveGroupStageAndProgress() {
  console.log('Evaluating group stage results...');
  
  // Verify that all 72 group matches are finished
  const unfinishedGroupMatches = await Match.countDocuments({ stage: 'group', status: 'scheduled' });
  if (unfinishedGroupMatches > 0) {
    console.log(`Fase de grupos ainda não terminou (${unfinishedGroupMatches} jogos restantes).`);
    return false;
  }

  // Load all group matches
  const groupMatches = await Match.find({ stage: 'group' });

  // Initialize statistics for each team
  const teamStats = {};
  teams.forEach(t => {
    teamStats[t.name] = {
      name: t.name,
      code: t.code,
      group: t.group,
      points: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDiff: 0,
      wins: 0
    };
  });

  // Accumulate results
  groupMatches.forEach(m => {
    const tA = teamStats[m.teamA];
    const tB = teamStats[m.teamB];

    if (!tA || !tB) return;

    tA.goalsFor += m.scoreA;
    tA.goalsAgainst += m.scoreB;
    tA.goalDiff = tA.goalsFor - tA.goalsAgainst;

    tB.goalsFor += m.scoreB;
    tB.goalsAgainst += m.scoreA;
    tB.goalDiff = tB.goalsFor - tB.goalsAgainst;

    if (m.scoreA > m.scoreB) {
      tA.points += 3;
      tA.wins += 1;
    } else if (m.scoreA < m.scoreB) {
      tB.points += 3;
      tB.wins += 1;
    } else {
      tA.points += 1;
      tB.points += 1;
    }
  });

  // Calculate standings per group
  const groupStandings = {};
  groupStages.forEach(g => {
    const groupTeams = Object.values(teamStats).filter(t => t.group === g);
    
    // Sort group according to FIFA rules: points, goal difference, goals scored, wins
    groupTeams.sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
      if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
      return b.wins - a.wins;
    });

    groupStandings[g] = groupTeams;
  });

  // Find 3rd placed teams and rank them to find the top 8
  const thirdPlacedTeams = [];
  groupStages.forEach(g => {
    thirdPlacedTeams.push(groupStandings[g][2]); // Index 2 is 3rd placed team
  });

  // Sort 3rd placed teams
  thirdPlacedTeams.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    return b.wins - a.wins;
  });

  const top8ThirdPlaced = thirdPlacedTeams.slice(0, 8);

  // Round of 32 mappings — real FIFA 2026 bracket
  // Maps placeholder text to its resolved team object
  const mapping = {
    // Match 73: 2A vs 2B
    '2º Grupo A': groupStandings['A'][1],
    '2º Grupo B': groupStandings['B'][1],
    // Match 74: 1E vs Best 3rd (A/B/C/D/F)
    '1º Grupo E': groupStandings['E'][0],
    'Melhor 3º (1)': top8ThirdPlaced[0],
    // Match 75: 1F vs 2C
    '1º Grupo F': groupStandings['F'][0],
    '2º Grupo C': groupStandings['C'][1],
    // Match 76: 1C vs 2F
    '1º Grupo C': groupStandings['C'][0],
    '2º Grupo F': groupStandings['F'][1],
    // Match 77: 1I vs Best 3rd (C/D/F/G/H)
    '1º Grupo I': groupStandings['I'][0],
    'Melhor 3º (2)': top8ThirdPlaced[1],
    // Match 78: 2E vs 2I
    '2º Grupo E': groupStandings['E'][1],
    '2º Grupo I': groupStandings['I'][1],
    // Match 79: 1A vs Best 3rd (C/E/F/H/I)
    '1º Grupo A': groupStandings['A'][0],
    'Melhor 3º (3)': top8ThirdPlaced[2],
    // Match 80: 1L vs Best 3rd (E/H/I/J/K)
    '1º Grupo L': groupStandings['L'][0],
    'Melhor 3º (4)': top8ThirdPlaced[3],
    // Match 81: 1D vs Best 3rd (B/E/F/I/J)
    '1º Grupo D': groupStandings['D'][0],
    'Melhor 3º (5)': top8ThirdPlaced[4],
    // Match 82: 1G vs Best 3rd (A/E/H/I/J)
    '1º Grupo G': groupStandings['G'][0],
    'Melhor 3º (6)': top8ThirdPlaced[5],
    // Match 83: 2K vs 2L
    '2º Grupo K': groupStandings['K'][1],
    '2º Grupo L': groupStandings['L'][1],
    // Match 84: 1H vs 2J
    '1º Grupo H': groupStandings['H'][0],
    '2º Grupo J': groupStandings['J'][1],
    // Match 85: 1B vs Best 3rd (E/F/G/I/J)
    '1º Grupo B': groupStandings['B'][0],
    'Melhor 3º (7)': top8ThirdPlaced[6],
    // Match 86: 1J vs 2H
    '1º Grupo J': groupStandings['J'][0],
    '2º Grupo H': groupStandings['H'][1],
    // Match 87: 1K vs Best 3rd (D/E/I/J/L)
    '1º Grupo K': groupStandings['K'][0],
    'Melhor 3º (8)': top8ThirdPlaced[7],
    // Match 88: 2D vs 2G
    '2º Grupo D': groupStandings['D'][1],
    '2º Grupo G': groupStandings['G'][1]
  };

  const legacyPlaceholderAliases = {
    'Vencedor Grupo L': mapping['1º Grupo L'],
    'Vencedor Grupo K': mapping['1º Grupo K'],
    '3º Grupo C/E': mapping['Melhor 3º (3)'],
    '3º Grupo I/J/K': mapping['Melhor 3º (4)'],
    '3º Grupo A/I/J': mapping['Melhor 3º (6)'],
    '3º Grupo G/J': mapping['Melhor 3º (7)'],
    '3º Grupo E/I/L': mapping['Melhor 3º (8)']
  };

  Object.assign(mapping, legacyPlaceholderAliases);

  // Update Round of 32 matches (73 to 88)
  const round32Matches = await Match.find({ stage: 'round_32' });
  
  for (const m of round32Matches) {
    const resolvedA = mapping[m.teamA] || mapping[m.teamA.trim()];
    const resolvedB = mapping[m.teamB] || mapping[m.teamB.trim()];

    if (resolvedA) {
      m.teamA = resolvedA.name;
      m.teamA_code = resolvedA.code;
    }
    if (resolvedB) {
      m.teamB = resolvedB.name;
      m.teamB_code = resolvedB.code;
    }
    await m.save();
  }

  console.log('Fase de grupos fechada e classificados distribuídos na Rodada de 32.');
  return true;
}

/**
 * Progress knockout stages once a match finishes
 */
async function progressKnockoutMatch(match) {
  if (match.status !== 'finished' || match.stage === 'final' || match.stage === 'third_place') {
    return;
  }

  let winnerTeam = '';
  let winnerCode = '';
  let loserTeam = '';
  let loserCode = '';

  if (match.scoreA > match.scoreB) {
    winnerTeam = match.teamA;
    winnerCode = match.teamA_code;
    loserTeam = match.teamB;
    loserCode = match.teamB_code;
  } else if (match.scoreA < match.scoreB) {
    winnerTeam = match.teamB;
    winnerCode = match.teamB_code;
    loserTeam = match.teamA;
    loserCode = match.teamA_code;
  } else {
    // Tied. Must evaluate penalties
    if (match.penaltyA > match.penaltyB) {
      winnerTeam = match.teamA;
      winnerCode = match.teamA_code;
      loserTeam = match.teamB;
      loserCode = match.teamB_code;
    } else {
      winnerTeam = match.teamB;
      winnerCode = match.teamB_code;
      loserTeam = match.teamA;
      loserCode = match.teamA_code;
    }
  }

  // Update the winner into the next match
  if (match.nextMatchNumber) {
    const nextMatch = await Match.findOne({ matchNumber: match.nextMatchNumber });
    if (nextMatch) {
      if (match.nextMatchPlaceholder === 'teamA') {
        nextMatch.teamA = winnerTeam;
        nextMatch.teamA_code = winnerCode;
      } else if (match.nextMatchPlaceholder === 'teamB') {
        nextMatch.teamB = winnerTeam;
        nextMatch.teamB_code = winnerCode;
      }
      await nextMatch.save();
      console.log(`Próximo jogo ${nextMatch.matchNumber} atualizado com ${winnerTeam}.`);
    }
  }

  // Special logic for Semi-finals (Match 101 and 102): losers go to 3rd place match (Match 103)
  if (match.stage === 'semi_final') {
    const thirdPlaceMatch = await Match.findOne({ matchNumber: 103 });
    if (thirdPlaceMatch) {
      if (match.matchNumber === 101) {
        thirdPlaceMatch.teamA = loserTeam;
        thirdPlaceMatch.teamA_code = loserCode;
      } else if (match.matchNumber === 102) {
        thirdPlaceMatch.teamB = loserTeam;
        thirdPlaceMatch.teamB_code = loserCode;
      }
      await thirdPlaceMatch.save();
      console.log(`Disputa de 3º lugar atualizada com o perdedor ${loserTeam}.`);
    }
  }
}

/**
 * Re-calculate points for all users when a match is updated
 */
async function updateBetsAndUserScores(match) {
  // 1. Get all predictions for this match
  const bets = await Bet.find({ matchId: match._id });
  
  // 2. Loop through predictions and calculate points earned
  for (const bet of bets) {
    const points = calculatePoints(bet, match);
    bet.pointsEarned = points;
    await bet.save();
  }

  // 3. Recalculate each user's total points
  const users = await User.find();
  for (const user of users) {
    const userBets = await Bet.find({ userId: user._id, pointsEarned: { $ne: null } });
    const totalPoints = userBets.reduce((sum, b) => sum + (b.pointsEarned || 0), 0);
    user.points = totalPoints;
    await user.save();
  }

  console.log(`Pontuações de palpites e usuários recalculadas para o jogo ${match.matchNumber}.`);
}

module.exports = {
  teams,
  teamCodeMap,
  seedMatches,
  calculatePoints,
  resolveGroupStageAndProgress,
  progressKnockoutMatch,
  updateBetsAndUserScores
};
