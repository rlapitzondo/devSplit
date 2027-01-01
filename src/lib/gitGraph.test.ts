import { describe, expect, it } from 'vitest';
import { layoutGitGraph } from './gitGraph';
import type { GitGraphCommit } from './native';

const commit = (hash: string, ...parents: string[]): GitGraphCommit =>
  ({ hash, parents, refs: [], author: 'Test', date: '', subject: hash });

describe('Git graph layout', () => {
  it('draws a merge and reconnects both parents', () => {
    const { rows, lanes } = layoutGitGraph([commit('merge', 'a', 'b'), commit('a', 'base'), commit('b', 'base'), commit('base')]);
    expect(lanes).toBe(2);
    expect(rows[0]).toMatchObject({ lane: 0, incoming: false, outgoing: [0, 1] });
    expect(rows[2]).toMatchObject({ lane: 1, incoming: true, through: [0], outgoing: [0] });
    expect(rows[3]).toMatchObject({ lane: 0, incoming: true, outgoing: [] });
  });
  it('reuses lanes for disconnected histories', () => {
    const { rows, lanes } = layoutGitGraph([commit('a'), commit('b')]);
    expect(lanes).toBe(1);
    expect(rows.map(r => r.lane)).toEqual([0, 0]);
  });
});
