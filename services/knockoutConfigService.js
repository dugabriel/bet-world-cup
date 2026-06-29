const RESEARCHED_KNOCKOUT_SOURCE = 'https://en.wikipedia.org/w/index.php?title=2026_FIFA_World_Cup_knockout_stage&action=raw';

const RESEARCHED_ROUND32_MATCHUPS = [
  { matchNumber: 73, teamA: 'África do Sul', teamA_code: 'za', teamB: 'Canadá', teamB_code: 'ca' },
  { matchNumber: 74, teamA: 'Alemanha', teamA_code: 'de', teamB: 'Paraguai', teamB_code: 'py' },
  { matchNumber: 75, teamA: 'Holanda', teamA_code: 'nl', teamB: 'Marrocos', teamB_code: 'ma' },
  { matchNumber: 76, teamA: 'Brasil', teamA_code: 'br', teamB: 'Japão', teamB_code: 'jp' },
  { matchNumber: 77, teamA: 'França', teamA_code: 'fr', teamB: 'Suécia', teamB_code: 'se' },
  { matchNumber: 78, teamA: 'Costa do Marfim', teamA_code: 'ci', teamB: 'Noruega', teamB_code: 'no' },
  { matchNumber: 79, teamA: 'México', teamA_code: 'mx', teamB: 'Equador', teamB_code: 'ec' },
  { matchNumber: 80, teamA: 'Inglaterra', teamA_code: 'gb-eng', teamB: 'Congo RD', teamB_code: 'cd' },
  { matchNumber: 81, teamA: 'Estados Unidos', teamA_code: 'us', teamB: 'Bósnia e Herzegovina', teamB_code: 'ba' },
  { matchNumber: 82, teamA: 'Bélgica', teamA_code: 'be', teamB: 'Senegal', teamB_code: 'sn' },
  { matchNumber: 83, teamA: 'Portugal', teamA_code: 'pt', teamB: 'Croácia', teamB_code: 'hr' },
  { matchNumber: 84, teamA: 'Espanha', teamA_code: 'es', teamB: 'Áustria', teamB_code: 'at' },
  { matchNumber: 85, teamA: 'Suíça', teamA_code: 'ch', teamB: 'Argélia', teamB_code: 'dz' },
  { matchNumber: 86, teamA: 'Argentina', teamA_code: 'ar', teamB: 'Cabo Verde', teamB_code: 'cv' },
  { matchNumber: 87, teamA: 'Colômbia', teamA_code: 'co', teamB: 'Gana', teamB_code: 'gh' },
  { matchNumber: 88, teamA: 'Austrália', teamA_code: 'au', teamB: 'Egito', teamB_code: 'eg' }
];

async function applyResearchedRound32Matches(matches) {
  const byNumber = new Map(matches.map(match => [match.matchNumber, match]));
  let updatedCount = 0;

  for (const researchedMatch of RESEARCHED_ROUND32_MATCHUPS) {
    const dbMatch = byNumber.get(researchedMatch.matchNumber);
    if (!dbMatch || dbMatch.status === 'finished') continue;

    const changed =
      dbMatch.teamA !== researchedMatch.teamA ||
      dbMatch.teamA_code !== researchedMatch.teamA_code ||
      dbMatch.teamB !== researchedMatch.teamB ||
      dbMatch.teamB_code !== researchedMatch.teamB_code;

    if (!changed) continue;

    dbMatch.teamA = researchedMatch.teamA;
    dbMatch.teamA_code = researchedMatch.teamA_code;
    dbMatch.teamB = researchedMatch.teamB;
    dbMatch.teamB_code = researchedMatch.teamB_code;
    await dbMatch.save();
    updatedCount += 1;
  }

  return updatedCount;
}

module.exports = {
  RESEARCHED_KNOCKOUT_SOURCE,
  RESEARCHED_ROUND32_MATCHUPS,
  applyResearchedRound32Matches
};
