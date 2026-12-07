import type { SwapQuoteRequest } from './tree-swap-route.ts';

export type PreviewRoute = {
  id: string;
  type: 'direct' | 'multi-hop';
  venue: 'suidex' | 'v3' | 'turbos' | 'cetus' | 'aftermath';
  venueLabel: string;
  executionKind: string;
  pairId: string;
  poolIds: string[];
  tokenIn: string;
  tokenOut: string;
  amountIn: string;
  amountOut: string;
  minAmountOut: string;
  priceImpactPercent: number;
  priceImpactTier?: string;
  gasEstimate: string | null;
  feePercent: number;
  coinAType: string | null;
  coinBType: string | null;
  aToB?: boolean;
  feeType?: string;
  nextTickIndex?: number;
  hops?: PreviewRoute[];
  adapterData?: Record<string, unknown>;
};

export type Coverage = {
  id: string;
  venue: string;
  label: string;
  status: 'available' | 'unavailable';
  reason?: string;
  poolIds: string[];
  availableForAmountIn?: string[];
};

export type QuoteSet = {
  routes: PreviewRoute[];
  coverage: Coverage[];
  warnings?: string[];
  expiresAt?: string;
};

export type SplitPlan = {
  id: string;
  type: 'direct' | 'split';
  tokenIn: string;
  tokenOut: string;
  amountIn: string;
  amountOut: string;
  minAmountOut: string;
  legs: PreviewRoute[];
  slippageBps: number;
  minVisibleBps: number;
  visibleAmountIn: string;
  outputLossBps: number;
  gasEstimate: string | null;
  generatedAt: string;
  expiresAt: string;
};

export type SplitQuoteRequest = SwapQuoteRequest & {
  maxOutputLossBps?: number;
};

export type QuoteContext = { signal?: AbortSignal };
export type QuoteProvider = (request: SwapQuoteRequest, context?: QuoteContext) => Promise<QuoteSet>;

export type AutomaticTreeQuoteRequest = Pick<SwapQuoteRequest, 'tokenIn' | 'tokenOut' | 'amountIn' | 'slippageBps'>;

export type AutomaticTreeSellPolicy = Readonly<{
  id: 'tree-four-pool-visible-5-v1';
  minParallelLegs: 4;
  requiredPoolIds: readonly string[];
  minVisibleBps: 500;
  minVisibleSui: '10000000';
  maxOutputLossBps: 50;
  gasIncludedInRanking: false;
  previewOnly: true;
}>;

export type AutomaticTreeBuyPolicy = AutomaticTreeSellPolicy;

export type AutomaticTreePolicy = AutomaticTreeSellPolicy | AutomaticTreeBuyPolicy;

export type TreeGasSearch = {
  method: 'quoted-subset-shortlist';
  maxCandidates: 8;
  eligibleSubsets: number;
  candidateCount: number;
  requiresWallet: true;
  globalOptimumClaimed: false;
};

export type AutomaticTreeQuote = {
  schemaVersion: 2;
  mode: 'automatic';
  status: 'ok' | 'unavailable';
  tokenIn: string;
  tokenOut: string;
  amountIn: string;
  decimalsIn: number;
  decimalsOut: number;
  slippageBps: number;
  generatedAt: string;
  expiresAt: string;
  selectedPlan: SplitPlan | null;
  gasCandidates: SplitPlan[];
  gasSearch: TreeGasSearch;
  baselineAmountOut: string | null;
  baselineKind?: 'sampled-aggregate';
  reason?: string;
  policy: AutomaticTreePolicy;
  coverage: Coverage[];
  warnings: string[];
  search: {
    method: string;
    sampledInputBps: number[];
    maxParallelLegs: number;
    globalOptimumClaimed: boolean;
    gridStepBps?: number;
    requestedAmountCount?: number;
    quotedAmountCount?: number;
    complete?: boolean;
    candidateAllocations?: number;
  };
};

export type TreeWalletTestExecution = Readonly<{
  chain: 'sui:mainnet';
  requiredPool: string;
  requiresWalletApproval: true;
} & (
  { id: 'tree-sell-10000-v1'; amountIn: '10000000000' }
  | { id: 'tree-buy-1-sui-v1'; amountIn: '1000000000' }
)>;

export type TreeWalletTestQuote = Omit<AutomaticTreeQuote, 'schemaVersion' | 'mode' | 'policy'> & {
  schemaVersion: 3;
  mode: 'wallet-test';
  policy: Omit<AutomaticTreeSellPolicy, 'previewOnly'> & { previewOnly: false };
  execution: TreeWalletTestExecution;
};

/** Normal swaps bind wallet approval to the exact direction, amount and pool set. */
export type TreeWalletSwapExecution = Readonly<{
  id: 'tree-buy-sui-v1' | 'tree-sell-tree-v1';
  chain: 'sui:mainnet';
  tokenIn: string;
  tokenOut: string;
  amountIn: string;
  requiredPoolIds: readonly string[];
  requiresWalletApproval: true;
}>;

export type TreeWalletSwapQuote = Omit<AutomaticTreeQuote, 'schemaVersion' | 'mode' | 'policy'> & {
  schemaVersion: 4;
  mode: 'wallet-swap';
  policy: Omit<AutomaticTreeSellPolicy, 'previewOnly'> & { previewOnly: false };
  execution: TreeWalletSwapExecution;
};
