import { REWARDS } from "./domain.mjs";
// Additive adapter: callers merge these choices with existing photo/badge/ribbon
// controls. It never reads localStorage as proof of an award or changes artwork.
export function earnedCrownChoices(view, wallet) {
  if (view?.me?.wallet !== wallet) return [];
  return (view.me.rewards || [])
    .filter(
      (g) =>
        g.wallet === wallet &&
        g.eventId === view.id &&
        REWARDS[g.key] &&
        g.asset === REWARDS[g.key].asset &&
        ["pending", "granted"].includes(g.status),
    )
    .map((g) => ({
      id: g.id,
      eventId: g.eventId,
      kind: g.key.endsWith("Frame") ? "frame" : "badge",
      label: g.label,
      asset: g.asset,
      earnedAt: g.earnedAt,
      permanent: true,
      official: true,
    }));
}
export function createCrownRewardsClient({
  getSession,
  fetchImpl = fetch,
  onChange = () => {},
}) {
  let serial = 0;
  return {
    invalidate() {
      serial++;
      onChange([]);
    },
    async refresh() {
      const request = ++serial,
        s = getSession();
      if (!s) {
        onChange([]);
        return [];
      }
      const response = await fetchImpl("/api/canopy-crown", {
        headers: { Authorization: "Bearer " + s.token },
        cache: "no-store",
      });
      const view = await response.json();
      if (
        request !== serial ||
        getSession()?.wallet !== s.wallet ||
        getSession()?.token !== s.token
      )
        return [];
      if (!response.ok) throw Error(view.message || "Rewards unavailable");
      const choices = earnedCrownChoices(view, s.wallet);
      onChange(choices);
      return choices;
    },
  };
}
