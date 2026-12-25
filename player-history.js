/* Roster history is a separately dated archive; load it only on its own page. */
(() => {
  const panel=document.getElementById('tab-players');if(!panel)return;
  const find=id=>document.getElementById(id);
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let archive=null,loading=null,limit=50;
  const date=value=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(value+'T12:00:00Z'));
  const position=value=>value==='DEF'?'D/ST':value;
  function weekRanges(weeks){
    const sorted=[...new Set(weeks)].sort((a,b)=>a-b),ranges=[];
    for(let i=0;i<sorted.length;i++){let end=sorted[i];const start=end;while(sorted[i+1]===end+1){i++;end=sorted[i];}ranges.push(start===end?String(start):`${start}–${end}`);}
    return `${sorted.length===1?'Week':'Weeks'} ${ranges.join(', ')}`;
  }
  function owner(id){
    const current=typeof DATA!=='undefined'&&DATA?.owners.find(o=>o.sleeperUserId===id);
    return current?{name:current.name,team:current.displayTeam||current.team}:archive.owners.find(o=>o.id===id);
  }
  function seasonLabel(history){
    const parts=[];
    if(history.weeks.length)parts.push(weekRanges(history.weeks));
    else if(history.current)parts.push('Current roster');
    else if(history.rosterSnapshot)parts.push('Season roster snapshot');
    else parts.push('Draft / transaction record');
    if(history.current&&history.weeks.length)parts.push('Current roster');
    return `<div class="player-history-season"><b>${history.year}</b><span>${escape(parts.join(' · '))}</span><span class="pill gray">${escape(history.source)}</span></div>`;
  }
  function historyMarkup(player){
    const grouped=new Map();player.history.forEach(h=>{if(!grouped.has(h.ownerId))grouped.set(h.ownerId,[]);grouped.get(h.ownerId).push(h);});
    const rows=[...grouped.entries()].sort((a,b)=>Math.max(...b[1].map(h=>h.year))-Math.max(...a[1].map(h=>h.year))||owner(a[0]).name.localeCompare(owner(b[0]).name));
    return `<div class="player-history-detail"><div class="tbl-wrap"><table><caption>${escape(player.name)} · ${player.teamCount} distinct league teams</caption><thead><tr><th scope="col">League team</th><th scope="col">When rostered</th></tr></thead><tbody>${rows.map(([id,seasons])=>{
      const o=owner(id),events=seasons.flatMap(h=>h.events.map(e=>({...e,year:h.year,source:h.source}))).sort((a,b)=>b.year-a.year||(b.date||'').localeCompare(a.date||'')||(b.period||0)-(a.period||0)||a.kind.localeCompare(b.kind));
      return `<tr><th scope="row"><span class="tname">${escape(o.team)}</span><span class="oname">${escape(o.name)}</span></th><td>${seasons.sort((a,b)=>b.year-a.year).map(seasonLabel).join('')}${events.length?`<details class="player-history-events"><summary>Drafts &amp; transactions (${events.length})</summary><ul>${events.map(e=>`<li><span>${e.year}</span> ${escape(e.kind)}${e.date?' · '+escape(date(e.date)):e.period?' · '+escape(e.source==='ESPN'?'ESPN period '+e.period:'Week '+e.period):''}</li>`).join('')}</ul></details>`:''}</td></tr>`;
    }).join('')}</tbody></table></div></div>`;
  }
  function dealSidesMarkup(deal,player){
    const participants=[...new Set(deal.transfers.flatMap(a=>[a.fromOwnerId,a.toOwnerId]))];
    return `<div class="player-deal-sides">${participants.map(id=>{
      const o=owner(id),received=deal.transfers.filter(a=>a.toOwnerId===id);
      return `<section class="player-deal-side"><h5>${escape(o.name)}</h5><p class="oname">${escape(o.team)}</p><p class="player-deal-received">Received</p><ul>${received.map(a=>{
        let label,info=`From ${owner(a.fromOwnerId).name}`;
        if(a.type==='player'){label=a.name;info=`${position(a.position)} · ${info}`;}
        else if(a.type==='pick'){label=`${a.season} Round ${a.round} pick`;if(a.originalOwnerId)info+=` · Originally ${owner(a.originalOwnerId).name}’s pick`;}
        else label=`$${Number(a.amount).toLocaleString('en-US')} FAAB`;
        return `<li class="${a.type==='player'&&a.playerId===player.id?'player-deal-selected':''}"><b>${escape(label)}</b><span>${escape(info)}</span></li>`;
      }).join('')||'<li>No incoming assets recorded.</li>'}</ul></section>`;
    }).join('')}</div>`;
  }
  function tradeMarkup(player){
    const trades=PlayerHistoryModel.tradeTimeline(player,archive.deals||{},archive.updatedAt);
    return `<div class="player-history-detail player-trades-only"><p class="tiny">Completed trades only · oldest to newest. Each card shows the full recorded deal.</p>${trades.map(trade=>{
      const deal=archive.deals[trade.dealId],from=owner(trade.fromOwnerId),to=owner(trade.toOwnerId),when=trade.date?date(trade.date):`${trade.year} · ${trade.source==='ESPN'?'ESPN period':'Week'} ${trade.period||'unknown'}`;
      return `<article class="player-trade-card" data-deal-id="${escape(deal.id)}"><header><h4>${escape(when)}</h4><span class="pill gray">${escape(trade.source)}</span></header><p class="player-trade-path"><b>${escape(player.name)}</b> · ${escape(from.name)} → ${escape(to.name)}</p><p class="oname">${escape(from.team)} → ${escape(to.team)}</p>${dealSidesMarkup(deal,player)}</article>`;
    }).join('')||'<p>No completed trade packages are available for this player.</p>'}</div>`;
  }
  function timelineMarkup(player){
    const seasons = [];
    for (const row of PlayerHistoryModel.timeline(player,archive.updatedAt)) {
      let season = seasons.at(-1);
      if (!season || season.year !== row.year || season.source !== row.source) {
        season = {year:row.year, source:row.source, groups:[]};
        seasons.push(season);
      }
      let group = season.groups.at(-1);
      if (row.kind === 'Traded' || !group || group.trade || group.ownerId !== row.ownerId) {
        group = {ownerId:row.ownerId, trade:row.kind === 'Traded', rows:[]};
        season.groups.push(group);
      }
      group.rows.push(row);
    }

    function eventLine(row){
      let when = 'Date unavailable';
      if (row.date) when = date(row.date).replace(/, \d{4}$/, '');
      else if (row.weekStart) when = row.weekStart === row.weekEnd ? 'Week '+row.weekStart : 'Weeks '+row.weekStart+'–'+row.weekEnd;
      else if (row.period) when = (row.source === 'ESPN' ? 'Scoring period ' : 'Week ')+row.period;
      const deal = row.kind === 'Traded' && archive.deals?.[row.dealId];
      return `<li><div class="roster-event"><span>${escape(when)}</span><b>${escape(row.kind)}</b></div>
        ${deal ? '<details class="player-history-events"><summary>View full deal</summary>'+dealSidesMarkup(deal,player)+'</details>' : ''}</li>`;
    }
    function groupMarkup(group){
      const first = group.rows[0];
      const to = owner(group.trade ? first.toOwnerId : group.ownerId);
      const from = group.trade ? owner(first.fromOwnerId) : null;
      const heading = from ? from.name+' → '+to.name : to.name;
      const teams = from ? from.team+' → '+to.team : to.team;
      return `<div class="roster-stint"><h5>${escape(heading)}</h5><p>${escape(teams)}</p>
        <ul>${group.rows.map(eventLine).join('')}</ul></div>`;
    }
    return `<div class="player-history-detail roster-timeline">${seasons.map((s,i) => `
      <details class="roster-season"${i===0?' open':''}><summary><strong>${s.year}</strong>
      <span>${escape(s.source)}</span></summary><div class="roster-season-events">${s.groups.map(groupMarkup).join('')}</div></details>`).join('')}</div>`;
  }
  function detailMarkup(player){if(find('playerHistorySort').value==='trades')return tradeMarkup(player);return find('playerHistoryView').value==='timeline'?timelineMarkup(player):historyMarkup(player);}
  function results(){
    if(!archive)return;
    const query=find('playerHistorySearch').value.trim().toLocaleLowerCase(),pos=find('playerHistoryPosition').value,sort=find('playerHistorySort').value;
    find('playerHistoryView').closest('label').hidden=sort==='trades';
    find('playerHistoryView').disabled=sort==='trades';
    find('playerTradeCaveat').hidden=sort!=='trades';
    find('playerHistoryTitle').textContent=sort==='trades'?'Most Traded Players':'Player Roster History';
    const ordered=PlayerHistoryModel.sorted(archive.players,sort),metric=sort==='trades'?'tradeCount':'teamCount';
    const players=ordered.filter(p=>(!query||p.name.toLocaleLowerCase().includes(query))&&(pos==='all'||p.position===pos));
    const ranks=new Map();ordered.forEach((p,i)=>{if(!ranks.has(p[metric]||0))ranks.set(p[metric]||0,i+1);});
    find('playerHistoryResults').textContent=`${players.length} player${players.length===1?'':'s'}${sort==='trades'?' with completed trades':''}${players.length>limit?` · showing ${limit}`:''}`;
    const list=find('playerHistoryList'),opened=new Set([...list.querySelectorAll('.player-history-record[open]')].map(d=>d.dataset.playerId));
    list.innerHTML=players.slice(0,limit).map(p=>`<details class="player-history-record" data-player-id="${escape(p.id)}"><summary><span class="player-history-rank">${ranks.get(p[metric]||0)}</span><span class="player-history-name">${escape(p.name)}<span>${escape(position(p.position))}</span></span><span class="player-history-count"><b>${sort==='trades'?(p.tradeCount||0):p.teamCount}</b> ${sort==='trades'?((p.tradeCount||0)===1?'recorded trade':'recorded trades'):'teams'}</span><span class="player-history-chevron" aria-hidden="true">+</span></summary><div class="player-history-body"></div></details>`).join('')||'<p class="loading">No players match these filters. Only players rostered by at least three league teams are included.</p>';
    list.querySelectorAll('.player-history-record').forEach((detail,i)=>{
      const render=()=>{if(detail.open&&!detail.dataset.loaded){detail.querySelector('.player-history-body').innerHTML=detailMarkup(players[i]);detail.dataset.loaded='true';}};
      detail.addEventListener('toggle',render);if(opened.has(detail.dataset.playerId)){detail.open=true;render();}
    });
    find('playerHistoryMore').hidden=players.length<=limit;
    find('playerHistoryMore').textContent=`Show ${Math.min(50,Math.max(0,players.length-limit))} more players`;
  }
  window.loadPlayerHistory=async()=>{
    if(archive){results();return;}
    if(loading)return loading;
    find('playerHistoryStatus').textContent='Loading roster history…';
    loading=(async()=>{
      try{
        const response=await fetch('data/player-history.json?v=20261117-leaderboard',{cache:'no-cache',signal:AbortSignal.timeout(15000)});if(!response.ok)throw new Error('Roster history could not be loaded.');
        const data=await response.json();if(!Array.isArray(data.players)||!Array.isArray(data.coverage))throw new Error('Roster history is unavailable.');archive=data;
        const updated=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'America/New_York'}).format(new Date(data.updatedAt));
        find('playerHistoryStatus').textContent=`${data.coverage[0].year}–${data.coverage.at(-1).year} · ESPN + Sleeper · Roster history snapshot: ${updated}`;
        find('playerHistoryCoverage').innerHTML=`<p>Team ranking counts distinct owner teams across seasons. Trade ranking counts each completed player transfer once using its transaction ID; a trade’s sending and receiving entries do not count twice. Draft selections and waiver moves are not trades. Each recorded deal includes all returned player assets, exchanged draft picks, and FAAB. Automatic drops made during a trade are excluded from the deal package. Most times traded shows only players with recorded trades and expands to completed trade packages only. ESPN trade counts are minimums because archived player-level trade details are incomplete. Renamed teams count once, and a player returning to the same owner does not add another team. Starters, bench players, and players evidenced by completed drafts, acquisitions, drops or trades are included; failed and pending transactions are excluded. D/ST units are listed separately by position.</p><p>Weekly ranges are observed roster snapshots, not guaranteed uninterrupted stays. Draft and transaction details also capture short stays between snapshots. Sleeper transaction dates are completion dates; ESPN entries use completion dates where supplied, otherwise the scoring period. Oliver McDonough’s 2020 roster is excluded; Guha’s history begins in 2021.</p><ul>${data.coverage.map(s=>`<li><b>${s.year} · ${escape(s.source)}</b> — roster weeks ${s.rosterWeeks[0]}–${s.rosterWeeks.at(-1)}, ${s.draftPicks} draft picks and ${s.completedTransactions} completed transactions.</li>`).join('')}</ul><p>${(data.limitations||[]).map(escape).join(' ')}</p><p>This archive is scheduled to refresh daily. The snapshot date shows its last successful update. Dates and weeks refer to the fantasy season shown.</p>`;
        results();
      }catch(error){find('playerHistoryStatus').textContent='Roster history could not be loaded. Reload the page to try again.';}
      finally{loading=null;}
    })();return loading;
  };
  function leaderboardResults(){
    if(!archive)return;
    const rows=PlayerHistoryModel.ownerLeaderboard(archive.owners,archive.deals,find('tradeLeaderboardSeason').value);
    const dealCount=new Set(rows.flatMap(o=>o.deals.map(d=>d.id))).size;
    find('tradeLeaderboardResults').textContent=`${rows.length} owners · ${dealCount} recorded completed deals · most to least · select an owner for details${dealCount?'':'. No completed deal details are available for this season; this does not mean no trades occurred.'}`;
    const list=find('tradeLeaderboardList');
    const query=find('tradeOwnerSearch').value.trim().toLowerCase();
    const matches=rows.filter(row=>[owner(row.id).name,owner(row.id).team].some(value=>value.toLowerCase().includes(query)));
    list.innerHTML=matches.map((row,i)=>{
      const o=owner(row.id);
      return `<details class="player-history-record" data-owner-index="${i}"><summary><span class="player-history-rank">${row.rank}</span><span class="player-history-name">${escape(o.name)}<span>${escape(o.team)}</span></span><span class="player-history-count"><b>${row.tradeCount}</b> ${row.tradeCount===1?'trade':'trades'}</span><span class="player-history-chevron" aria-hidden="true">+</span></summary><div class="player-history-body"></div></details>`;
    }).join('');
    if(!matches.length)list.textContent='No matching owners.';
    list.querySelectorAll('details').forEach((detail,i)=>detail.addEventListener('toggle',()=>{
      if(!detail.open||detail.dataset.loaded)return;
      detail.dataset.loaded='true';
      detail.querySelector('.player-history-body').innerHTML=`<div class="player-history-detail"><p class="tiny">Completed deals · newest first</p>${matches[i].deals.map(deal=>{
        const participants=[...new Set(deal.transfers.flatMap(a=>[a.fromOwnerId,a.toOwnerId]))];
        const when=deal.date?date(deal.date):`${deal.year} · ${deal.source==='ESPN'?'ESPN period':'Week'} ${deal.period||'unknown'}`;
        return `<article class="player-trade-card"><header><h4>${escape(when)}</h4><span class="pill gray">${escape(deal.source)}</span></header><p class="player-trade-path">${participants.map(id=>escape(owner(id).name)).join(' ↔ ')}</p>${dealSidesMarkup(deal,{id:null})}</article>`;
      }).join('')||'<p>No completed trades recorded for this season. Older ESPN records may be unavailable.</p>'}</div>`;
    }));
  }
  window.loadTradeLeaderboard=async()=>{
    find('tradeLeaderboardStatus').textContent='Loading trade history…';
    await window.loadPlayerHistory();
    if(!archive){find('tradeLeaderboardStatus').textContent='Trade history could not be loaded. Reload the page to try again.';return;}
    const select=find('tradeLeaderboardSeason');
    if(select.options.length===1)select.insertAdjacentHTML('beforeend',archive.coverage.slice().reverse().map(s=>`<option value="${s.year}">${s.year}</option>`).join(''));
    find('tradeLeaderboardStatus').textContent=find('playerHistoryStatus').textContent.replace('Roster history snapshot:','Trade history snapshot:');
    leaderboardResults();
  };
  find('tradeOwnerSearch').addEventListener('input',leaderboardResults);
  find('tradeLeaderboardSeason').addEventListener('change',leaderboardResults);
  find('playerHistoryFilters').addEventListener('submit',e=>e.preventDefault());
  find('playerHistorySearch').addEventListener('input',()=>{limit=50;results();});
  find('playerHistoryPosition').addEventListener('change',()=>{limit=50;results();});
  for(const id of ['playerHistorySort','playerHistoryView'])find(id).addEventListener('change',()=>{limit=50;results();});
  find('playerHistoryMore').addEventListener('click',()=>{limit+=50;results();});
})();
