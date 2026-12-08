// Keep old bookmarks and the Command Center tab on the same game.
export function mountChallengeEntry(root) {
  const game = '/dapp/canopy-dash/';
  const params = new URLSearchParams(location.search);
  const view = params.get('challenge');
  const archive = view === 'history';
  const finalRound = view === 'final';
  const legacy = archive || finalRound;
  const nav = document.querySelector('.app-nav');
  const links = [...(nav?.querySelectorAll('a') || [])].filter(a =>
    a.getAttribute('href') === '#canopy-draw' || a.getAttribute('href') === game);
  let entry = links.shift();
  links.forEach(link => link.remove());
  if (nav && !entry) {
    entry = document.createElement('a');
    const icon = document.createElement('span');
    icon.setAttribute('aria-hidden','true');
    icon.textContent = '🏆';
    const label = document.createElement('b');
    label.textContent = 'Win Crypto';
    entry.append(icon,label);
    nav.insertBefore(entry,nav.querySelector('a[href="#leaderboard"]'));
  }
  if (entry) {
    entry.href = game;
    const label = entry.querySelector('b');
    if (label) label.textContent = 'Win Crypto';
    else entry.textContent = 'Win Crypto';
  }
  const route = () => {
    if (!legacy && ['#canopy-draw','#challenge'].includes(location.hash)) location.replace(game);
  };
  window.addEventListener('hashchange',route);
  window.addEventListener('tree:panel-shown',route);
  route();

  if (archive) {
    root.classList.add('knowledge-archive');
    const css = document.createElement('style');
    css.textContent = `
      #canopy-draw.knowledge-archive > :not(.section-heading):not(#raffleEntriesPanel):not(#knowledgeStandingsPanel),
      #canopy-draw.knowledge-archive #raffleEntriesPanel > :not(#knowledgeFundingControl),
      #canopy-draw.knowledge-archive #knowledgeStandingsPanel > :not(.knowledge-history-card),
      #canopy-draw.knowledge-archive .section-heading .eyebrow,
      #canopy-draw.knowledge-archive #knowledgeTrialState {display:none!important}
    `;
    root.append(css);
    root.querySelector('#canopy-title').textContent='Questionnaire history & claims';
    root.querySelector('#knowledgeTrialMeta').textContent='Connect the winning Sui wallet to claim a previous questionnaire prize.';
    root.querySelector('#raffleEntriesPanel').hidden=false;
    root.querySelector('#knowledgeStandingsPanel').hidden=false;
  }
  return {archive,finalRound};
}
