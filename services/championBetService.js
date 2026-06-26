const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const CHAMPION_BET_WINDOW_KEY = 'champion_bet_window_start';
const CHAMPION_BET_POINTS = 30;

function extractChampionTeams(matches) {
  const teamsMap = new Map();

  matches
    .filter(match => match.stage === 'group')
    .forEach(match => {
      const candidates = [
        { name: match.teamA, code: match.teamA_code || '' },
        { name: match.teamB, code: match.teamB_code || '' }
      ];

      candidates.forEach(team => {
        const cleanName = (team.name || '').trim();
        if (!cleanName) return;

        const key = cleanName.toLowerCase();
        if (!teamsMap.has(key)) {
          teamsMap.set(key, {
            name: cleanName,
            code: (team.code || '').toLowerCase()
          });
        }
      });
    });

  return Array.from(teamsMap.values()).sort((a, b) =>
    a.name.localeCompare(b.name, 'pt-BR')
  );
}

function getChampionBetWindow(startAt, now = new Date()) {
  if (!startAt) {
    return {
      opensAt: null,
      closesAt: null,
      isOpen: false,
      remainingDays: 0
    };
  }

  const opensAt = new Date(startAt);
  const closesAt = new Date(opensAt.getTime() + SEVEN_DAYS_MS);
  const remainingMs = Math.max(closesAt.getTime() - now.getTime(), 0);

  return {
    opensAt,
    closesAt,
    isOpen: now < closesAt,
    remainingDays: Math.ceil(remainingMs / (24 * 60 * 60 * 1000))
  };
}

async function getChampionBetWindowFromConfig(AppConfigModel, now = new Date()) {
  const config = await AppConfigModel.findOneAndUpdate(
    { key: CHAMPION_BET_WINDOW_KEY },
    { $setOnInsert: { key: CHAMPION_BET_WINDOW_KEY, valueDate: now } },
    {
      upsert: true,
      returnDocument: 'after',
      setDefaultsOnInsert: true
    }
  ).lean();

  return getChampionBetWindow(config.valueDate, now);
}

module.exports = {
  extractChampionTeams,
  getChampionBetWindow,
  getChampionBetWindowFromConfig,
  CHAMPION_BET_POINTS
};
