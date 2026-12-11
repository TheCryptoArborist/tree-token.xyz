const project = 'https://tree-token.xyz';
const base = '/market-insights/';
const assets = {
  btc: ['Bitcoin', 'BTC', '#ffb14a'],
  eth: ['Ethereum', 'ETH', '#acb2ff'],
  sui: ['Sui', 'SUI', '#7ed6ff'],
  bnb: ['BNB', 'BNB', '#f9d465'],
  xmr: ['Monero', 'XMR', '#ff9b6a'],
  tree: ['TREE', 'TREE', '#54eda9'],
  market: ['Crypto Market', '', '#64e9ca'],
};
export const chartShareGroups = {
  price: ['btc', 'eth', 'sui', 'bnb', 'xmr', 'tree'],
  sentiment: ['sui', 'eth', 'bnb', 'btc', 'xmr', 'market'],
};

export function chartShare(kind, id) {
  if (!Object.hasOwn(chartShareGroups, kind) || !chartShareGroups[kind].includes(id)) return null;
  const [name, ticker, accent] = assets[id];
  const label = ticker && ticker.toUpperCase() !== name.toUpperCase() ? name + ' (' + ticker + ')' : name;
  const category = kind === 'price' ? 'Price Chart' : 'Fear & Greed';
  const title = label + ' ' + category;
  const slug = kind + '-' + id;
  const landing = base + 'share/' + slug + '.html';
  const image = base + 'share/' + slug + '.jpg';
  const chart = base + (kind === 'price' ? '?view=prices&asset=' + ticker : '?view=sentiment&sentiment=' + id) + '#market-explorer';
  const description = kind === 'price'
    ? 'Explore ' + label + ' price history and trading volume on TREE Market Insights.'
    : 'See the ' + label + ' Fear & Greed score and its daily sentiment history on TREE Market Insights.';
  return { name, ticker, accent, category, title, description, landing, image, chart,
    url: project + landing, imageUrl: project + image };
}

export const shareCharts = Object.entries(chartShareGroups)
  .flatMap(([kind, ids]) => ids.map(id => chartShare(kind, id)));
