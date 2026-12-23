// Every score is an integer number of hundredths. Owners are identified per season.
const AllPlay = (() => {
  function espnArchive(season) {
    const teams = new Map(season.teams.map(t => [t.teamId, t.sleeperUserId || t.ownerId || 'former-' + t.teamId]));
    const weeks = {};
    for (const g of season.games) {
      if (g.week > season.regularWeeks) continue;
      (weeks[g.week] ||= []).push([teams.get(g.homeTeamId), g.hp], [teams.get(g.awayTeamId), g.ap]);
    }
    return {year: season.year, length: season.regularWeeks, size: teams.size, weeks};
  }

  function sleeper({league, rosters, winnersBracket, matchups}) {
    const owners = new Map(rosters.map(t => [t.roster_id, t.owner_id || 'former-' + t.roster_id]));
    const length = league.settings.playoff_week_start - 1;
    const weeks = {};
    for (const [week, rows] of Object.entries(matchups)) {
      if (+week > length || +week > league.settings.last_scored_leg) continue;
      weeks[week] = rows.map(r => {
        const points = r.custom_points ?? r.points;
        return [owners.get(r.roster_id), Number.isFinite(points) ? Math.round(points * 100) : null];
      });
    }
    const final = winnersBracket.find(g => g.p === 1 && g.w != null && g.l != null);
    return {year: +league.season, size: rosters.length, length, weeks, champion: final && owners.get(final.w)};
  }

  function espnLive(raw) {
    const schedule = raw.settings.scheduleSettings;
    const owners = new Map(raw.teams.map(t => [t.id, t.owners[0] || 'former-' + t.id]));
    const weeks = {};
    for (const g of raw.schedule) {
      if (g.matchupPeriodId > schedule.matchupPeriodCount || !['HOME','AWAY','TIE'].includes(g.winner)) continue;
      for (const side of [g.home, g.away]) {
        for (const week of schedule.matchupPeriods[g.matchupPeriodId]) {
          if (week >= raw.status.latestScoringPeriod) continue;
          const points = side?.pointsByScoringPeriod?.[week] ??
            (schedule.matchupPeriods[g.matchupPeriodId].length === 1 ? side?.totalPoints : null);
          (weeks[week] ||= []).push([owners.get(side?.teamId), Number.isFinite(points) ? Math.round(points * 100) : null]);
        }
      }
    }
    const length = Math.max(...schedule.matchupPeriods[schedule.matchupPeriodCount]);
    const finished = raw.status.isActive === false || raw.status.latestScoringPeriod > raw.status.finalScoringPeriod;
    const champion = finished && raw.teams.find(t => t.rankCalculatedFinal === 1);
    return {year: raw.seasonId, length, size: owners.size, weeks, champion: champion ? owners.get(champion.id) : null};
  }

  function validWeek(scores, size) {
    return size >= 2 && scores?.length === size && new Set(scores.map(s => s[0])).size === size &&
      scores.every(([id, points]) => id && Number.isSafeInteger(points));
  }

  // A failed or partial refresh cannot displace an already verified week.
  function merge(saved, incoming) {
    if (!saved) saved = {...incoming, weeks: {}};
    if (saved.year !== incoming.year || saved.size !== incoming.size || saved.length !== incoming.length)
      throw new Error('Season structure changed');
    const weeks = {...saved.weeks};
    for (const [w, scores] of Object.entries(incoming.weeks)) {
      if (validWeek(scores, incoming.size)) weeks[w] = scores;
    }
    return {...saved, weeks, champion: incoming.champion || saved.champion || null};
  }

  function record() { return {w: 0, l: 0, t: 0, years: [], weeks: []}; }
  const pct = r => (r.w + r.t / 2) / (r.w + r.l + r.t || 1);
  function standings(seasons) {
    const career = new Map(), years = [];
    for (const s of seasons.slice().sort((a,b) => a.year - b.year)) {
      const annual = new Map();
      let played = 0;
      for (let week = 1; week <= s.length; week++) {
        const scores = s.weeks[week];
        if (!validWeek(scores, s.size)) continue;
        played++;
        for (const [id, score] of scores) {
          if (!annual.has(id)) annual.set(id, record());
          if (!career.has(id)) career.set(id, record());
          const weekly = {year:s.year, week, score, w:0, l:0, t:0};
          for (const [opponent, other] of scores) {
            if (id === opponent) continue;
            const result = score > other ? 'w' : score < other ? 'l' : 't';
            weekly[result]++;
            annual.get(id)[result]++;
            career.get(id)[result]++;
          }
          career.get(id).weeks.push(weekly);
        }
      }
      const best = Math.max(...Array.from(annual.values(), pct));
      const leaders = Array.from(annual.keys()).filter(id => pct(annual.get(id)) === best);
      const complete = played === s.length && played > 0;
      if (complete) leaders.forEach(id => career.get(id).years.push(s.year));
      years.push({year: s.year, leaders, complete, played, length:s.length, champion:s.champion});
    }
    return {career, years};
  }
  return {espnArchive, sleeper, espnLive, merge, standings, validWeek, pct};
})();
if (typeof module !== 'undefined') module.exports = AllPlay;
