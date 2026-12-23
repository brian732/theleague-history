// This report has its own regular-season scope, independent of the All-Time filters.
(() => {
  const tab = document.getElementById('tab-all-play');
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
  const seasonSelect = tab.querySelector('#apSeason');
  const sortSelect = tab.querySelector('#apSort');
  const results = tab.querySelector('#apResults');
  let view = 'records', owner = null, detailYear = null;
  const record = row => [row.w,row.l,row.t].join('–');
  const percent = row => (AllPlay.pct(row)*100).toFixed(1)+'%';

  function weeklyDetail(id, row) {
    const seasons = [...new Set(row.weeks.map(w => w.year))].reverse();
    if (!seasons.includes(detailYear)) detailYear = seasons[0];
    const weekly = row.weeks.filter(w => w.year === detailYear);
    const yearOptions = seasons.map(y => '<option'+(y===detailYear?' selected':'')+'>'+y+'</option>').join('');
    return `<tr><td colspan="4" class="ap-expanded"><section aria-label="${escape(name(id))} weekly breakdown">
      <div class="ap-detail-head"><h3>${escape(name(id))} by week</h3>
      ${seasons.length>1 ? '<label>Season <select id="apDetailYear">'+yearOptions+'</select></label>' : '<b>'+detailYear+'</b>'}</div>
      <table class="ap-week-table" aria-label="Weekly scores and all-play records"><thead><tr><th>Week</th><th>Points</th><th>Finish</th><th>W–L–T</th></tr></thead>
      <tbody>${weekly.map(w => '<tr><th scope="row">'+w.week+'</th><td>'+(w.score/100).toFixed(2)+'</td><td>'+(w.t?'T':'')+'#'+(1+w.l)+'</td><td>'+record(w)+'</td></tr>').join('')}</tbody></table>
    </section></td></tr>`;
  }

  function standingsTable(career) {
    const metric = r => sortSelect.value==='rings' ? r.years.length : sortSelect.value==='w' ? r.w : AllPlay.pct(r);
    const rows = [...career].filter(([id])=>names.has(id)).sort(([a,x],[b,y]) =>
      metric(y)-metric(x) || AllPlay.pct(y)-AllPlay.pct(x) || name(a).localeCompare(name(b)));
    if (!rows.length) return '<p>No completed regular-season weeks yet.</p>';
    const body = rows.map(([id,r],i) => {
      const expanded = id === owner;
      return `<tr class="ap-owner-row${expanded?' ap-selected':''}">
        <th scope="row"><button type="button" data-owner="${escape(id)}" aria-expanded="${expanded}">
          <small>${i+1}</small>${escape(name(id))}<span aria-hidden="true" class="ap-chevron">${expanded?'▾':'▸'}</span></button></th>
        <td>${record(r)}</td><td><strong>${percent(r)}</strong><span class="ap-track" aria-hidden="true"><i style="width:${percent(r)}"></i></span></td>
        <td><b class="ap-count">${r.years.length}</b>${r.years.length?'<small class="ap-years">'+r.years.join(' · ')+'</small>':''}</td>
        </tr>${expanded?weeklyDetail(id,r):''}`;
    }).join('');
    return `<p class="ap-hint">Select an owner for weekly scores and finishes.</p>
      <table class="ap-main" aria-label="All-play standings"><thead><tr><th>Owner</th><th>W–L–T</th><th>Win %</th><th>Alt rings</th></tr></thead><tbody>${body}</tbody></table>`;
  }

  function championsTable(years) {
    const decided = years.filter(y => y.complete && y.champion);
    const matches = decided.filter(y => y.leaders.includes(y.champion));
    const agreement = decided.length ? ' The same owner won both in '+matches.length+' of '+decided.length+' decided seasons.' : '';
    const rows = [...years].reverse().map(y => {
      const leaders = fmtList.format(y.leaders.map(name)) || 'Open';
      return `<tr><th scope="row"><button data-year="${y.year}" aria-label="See ${y.year} standings">${y.year} <span aria-hidden="true">›</span></button></th>
        <td>${escape(leaders)}${!y.complete && y.played?' (leading)':''}</td><td>${y.champion?escape(name(y.champion)):'Open'}</td></tr>`;
    }).join('');
    return `<p class="ap-hint">Select a year to see the standings behind its alternate ring.${agreement}</p>
      <table class="ap-main" aria-label="Championship history"><thead><tr><th>Season</th><th>All-play winner</th><th>Actual champion</th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  function draw() {
    const focus = document.activeElement;
    const selected = [...archive.values()].filter(s => !seasonSelect.value || s.year===Number(seasonSelect.value));
    const {career, years} = AllPlay.standings(selected);
    const coverage = years.at(-1);
    tab.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed',String(b.dataset.view===view)));
    tab.querySelector('#apSortLabel').hidden = view!=='records';
    results.innerHTML = (view==='records'?standingsTable(career):championsTable(years))+
      '<p class="ap-note">Ties count as half a win. Owners tied for the best season record share the alternate ring. '+
      (isSleeper?'Guha starts in 2021. Oliver’s 2020 scores count for his opponents.':'Jacob starts in 2022. Tom’s 2021 scores count for his opponents.')+'</p>';
    if (focus?.dataset.owner) Array.from(results.querySelectorAll('[data-owner]')).find(b=>b.dataset.owner===focus.dataset.owner)?.focus({preventScroll:true});
    if (focus?.dataset.year) results.querySelector('[data-year="'+focus.dataset.year+'"]')?.focus({preventScroll:true});
    if (focus?.id==='apDetailYear') results.querySelector('#apDetailYear')?.focus({preventScroll:true});
    if (coverage) tab.querySelector('#apSource').textContent = coverage.year+' coverage: '+coverage.played+' of '+coverage.length+' regular-season weeks. '+source;
  }

  let source = '';
  function render(status) {
    source = status;
    const years = [...archive.keys()].sort((a,b)=>b-a);
    const selected = seasonSelect.value;
    if (seasonSelect.options.length !== years.length+1) {
      seasonSelect.innerHTML = '<option value="">All seasons</option>'+years.map(y=>'<option>'+y+'</option>').join('');
      seasonSelect.value = selected;
    }
    tab.querySelector('.ap-tools').hidden = false;
    draw();
  }

  tab.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || !config) return;
    if (b.dataset.view) view = b.dataset.view;
    else if (b.dataset.owner) {
      owner = owner===b.dataset.owner ? null : b.dataset.owner;
      detailYear = null;
    } else if (b.dataset.year) {
      seasonSelect.value = b.dataset.year;
      view='records'; owner=null;
      seasonSelect.focus();
    } else return;
    draw();
  });
  tab.addEventListener('change', e => {
    if (e.target===seasonSelect) { owner=null; detailYear=null; }
    if (e.target.id==='apDetailYear') detailYear = Number(e.target.value);
    draw();
  });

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
      else results.textContent = 'The all-play archive could not be loaded. Refresh this page to retry.';
    } finally { checked = Date.now(); busy = false; }
  }
  new MutationObserver(refresh).observe(tab, {attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',refresh);
  setInterval(refresh,300000);
  refresh();
})();
