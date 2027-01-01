import type { GitGraphCommit } from './native';

export type GraphRow = { commit: GitGraphCommit; lane: number; incoming: boolean; through: number[]; outgoing: number[] };

export function layoutGitGraph(commits: GitGraphCommit[]): { rows: GraphRow[]; lanes: number } {
  const pending: (string | null)[] = [];
  const rows: GraphRow[] = [];
  let lanes = 1;
  const freeLane = () => {
    const free = pending.indexOf(null);
    if (free >= 0) return free;
    pending.push(null);
    return pending.length - 1;
  };
  for (const commit of commits) {
    let lane = pending.indexOf(commit.hash);
    const incoming = lane >= 0;
    if (!incoming) lane = freeLane();
    const through = pending.flatMap((hash, index) => hash && index !== lane ? [index] : []);
    pending[lane] = null;
    const outgoing: number[] = [];
    commit.parents.forEach((parent, index) => {
      let target = pending.indexOf(parent);
      if (target < 0) {
        target = index === 0 ? lane : freeLane();
        pending[target] = parent;
      }
      if (!outgoing.includes(target)) outgoing.push(target);
    });
    lanes = Math.max(lanes, pending.length, lane + 1);
    rows.push({ commit, lane, incoming, through, outgoing });
  }
  return { rows, lanes };
}
