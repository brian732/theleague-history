// This report has its own regular-season scope, independent of the All-Time filters.
(() => {
  const tab = document.getElementById('tab-all-play');
  const paper = tab.querySelector('.ap-paper');
  const isSleeper = tab.dataset.platform === 'sleeper';
  const fmtList = new Intl.ListFormat('en', {style:'long', type:'conjunction'});
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const names = new Map();
  const archive = new Map();
  let config, busy = false, checked = 0, archiveDate;
  const json = async url => {
    const response = await fetch(url, {cache:'no-cache', signal:AbortSignal.timeout(10000)});
    if (!response.ok) throw Error(String(response.status));
    return response.json();
  };
  const update = s => archive.set(s.year, AllPlay.merge(archive.get(s.year), s));

  async function loadArchive() {
    const [league, espn, playoffs, saved, current] = await Promise.all([
      json('data/league.json'), json('data/espn-history.json'), json('data/playoffs.json'),
      isSleeper ? json('data/sleeper-history.json') : null,
      isSleeper ? json('data/all-play-current.json') : null
    ]);
    const nicknames = {'Connor Gross':'Gross', 'Jonathan Pan':'Pan'};
    for (const o of league.owners) names.set(o.sleeperUserId || o.ownerId, nicknames[o.name] || o.name.split(' ')[0]);
    espn.seasons.map(AllPlay.espnArchive).forEach(update);
    if (saved) saved.seasons.map(AllPlay.sleeper).forEach(update);
    if (current) update(current.season);
    for (const g of playoffs.games) if (g.stage === 'Championship' && archive.has(g.year)) archive.get(g.year).champion = g.winner;
    config = league;
    archiveDate = (current || saved || espn).updatedAt;
  }

  async function refreshSleeper() {
    const base = 'https://api.sleeper.app/v1/league/' + config.league.sleeperLeagueId;
    const [league, rosters, winnersBracket] = await Promise.all([json(base), json(base+'/rosters'), json(base+'/winners_bracket')]);
    const end = Math.min(league.settings.playoff_week_start-1, league.settings.last_scored_leg || 0);
    const matchups = Object.fromEntries(await Promise.all(Array.from({length:end}, async (_, i) =>
      [i+1, await json(base+'/matchups/'+(i+1))])));
    const season = AllPlay.sleeper({league, rosters, winnersBracket, matchups});
    if (Object.values(season.weeks).some(w => !AllPlay.validWeek(w, season.size))) throw Error('Incomplete scores');
    update(season);
  }

  const name = id => names.get(id) || 'Former owner';
  const label = ids => fmtList.format(ids.map(name));
  function render(status) {
    const {career, years} = AllPlay.standings([...archive.values()]);
    const ranking = [...career].filter(([id]) => names.has(id)).sort((a,b) =>
      AllPlay.pct(b[1])-AllPlay.pct(a[1]) || name(a[0]).localeCompare(name(b[0])));
    const most = Math.max(0,...ranking.map(([,r]) => r.years.length));
    const leaders = ranking.filter(([,r]) => r.years.length === most).map(([id]) => id);
    const number = ['zero','one','two','three','four','five','six','seven','eight','nine','ten'][most] || most;
    const title = most ? label(leaders)+' would have '+number+' title'+(most===1?'':'s')+(leaders.length>1?' each':'') : 'Who would win in all-play?';
    const maxPct = Math.max(...ranking.map(([,r]) => AllPlay.pct(r)),0.01);
    const rows = ranking.map(([id,r]) => {
      const pct = AllPlay.pct(r);
      return '<tr class="'+(most && r.years.length===most?'ap-lead':'')+'"><th scope="row">'+escape(name(id))+'</th><td><span class="ap-bar" style="--bar:'+100*pct/maxPct+'%" aria-hidden="true"></span></td><td><strong>'+pct.toFixed(3).replace(/^0/,'')+'</strong>, '+r.w+'–'+r.l+(r.t?'–'+r.t:'')+'</td><td>'+(r.years.length?'<span class="ap-medal">'+r.years.length+' · '+r.years.join(', ')+'</span>':'<span class="ap-zero">0</span>')+'</td></tr>';
    }).join('');
    const matches = years.filter(y => y.complete && y.champion && y.leaders.includes(y.champion));
    const annual = years.map(y => '<tr class="'+(matches.includes(y)?'ap-match':'')+'"><td>'+y.year+'</td><td>'+escape(label(y.leaders) || 'Open')+(!y.complete && y.played?' (leading)':'')+'</td><td>'+escape(y.champion?name(y.champion):'Open')+'</td></tr>').join('');
    const matchNote = matches.length===1 ? name(matches[0].champion)+' in '+matches[0].year+' is the only match.' :
      'The all-play and actual champions match in '+matches.length+' of '+years.filter(y=>y.champion && y.complete).length+' decided seasons.';
    const realRings = new Map();
    years.filter(y => names.has(y.champion)).forEach(y => realRings.set(y.champion, (realRings.get(y.champion) || 0) + 1));
    const missing = [...realRings].filter(([id,n]) => n >= 2 && !career.get(id)?.years.length).sort((a,b) => b[1]-a[1])[0];
    const comparison = missing ? ' '+name(missing[0])+' has '+missing[1]+' real titles and none here.' : '';
    const coverage = years.at(-1);
    paper.innerHTML = '<h2>'+escape(title)+'</h2><p>If everyone played everyone every week since '+years[0].year+', with the best regular-season record winning the Super Bowl.</p>'+
      '<div class="ap-layout"><table class="ap-chart" aria-label="Career all-play records and alternate rings"><thead><tr><th colspan="2">All-time win percentage</th><th>Record</th><th>Alt rings · years</th></tr></thead><tbody>'+rows+'</tbody></table>'+
      '<div><table class="ap-year" aria-label="All-play and actual champions"><thead><tr><th>Year</th><th>Would win</th><th>Really won</th></tr></thead><tbody>'+annual+'</tbody></table><p>'+escape(matchNote + comparison)+'</p></div></div>'+
      '<p class="ap-fine">Regular season only. Each completed week counts once against every other team. Ties count as half a win. A tie for the season lead shares the ring. '+
      (isSleeper?'Guha starts in 2021. Oliver’s 2020 scores count for his opponents.':'Jacob starts in 2022. Tom’s 2021 scores count for his opponents.')+'</p>'+
      '<p class="ap-fine">'+coverage.year+' coverage: '+coverage.played+' of '+coverage.length+' regular-season weeks. '+escape(status)+'</p>';
  }

  async function refresh() {
    if (busy || !tab.classList.contains('active') || document.hidden || Date.now()-checked < 290000) return;
    busy = true;
    try {
      if (!config) await loadArchive();
      const saved = () => 'Source: '+(isSleeper?'Sleeper and ESPN':'ESPN')+' · saved '+new Date(archiveDate).toLocaleDateString()+'.';
      render(saved());
      if (isSleeper) {
        await refreshSleeper();
      } else {
        const [feed, bracket] = await Promise.all([json('data/espn-history.json'), json('data/playoffs.json')]);
        feed.seasons.map(AllPlay.espnArchive).forEach(update);
        bracket.games.filter(g => g.stage === 'Championship').forEach(g => {
          if (archive.has(g.year)) archive.get(g.year).champion = g.winner;
        });
        archiveDate = feed.updatedAt;
        const year = Math.max(...archive.keys());
        const raw = await json('https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/'+year+'/segments/0/leagues/436050287?view=mTeam&view=mSettings&view=mMatchup');
        if (raw.id !== 436050287 || raw.seasonId !== year) throw Error('Wrong season');
        update(AllPlay.espnLive(raw));
      }
      render('Source: '+(isSleeper?'ESPN archive and live Sleeper':'live ESPN')+' · checked '+new Date().toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})+'.');
    } catch {
      if (config) render('Showing saved '+(isSleeper?'Sleeper and ESPN':'ESPN')+' scores from '+new Date(archiveDate).toLocaleDateString()+'. Live scores are unavailable.');
      else paper.textContent = 'The all-play archive could not be loaded. Refresh this page to retry.';
    } finally { checked = Date.now(); busy = false; }
  }
  new MutationObserver(refresh).observe(tab, {attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',refresh);
  setInterval(refresh,300000);
  refresh();
})();
