// Connect Four solver: iterative deepening alpha-beta, up to 5 plies, no dependencies.
// A board is 7 arrays (columns); each holds HUMAN or CPU from bottom to top.
(root => {
  const ORDER = [3, 2, 4, 1, 5, 0, 6];
  const DEPTH = 5;
  const NODE_LIMIT = 2500;
  const HUMAN = 1, CPU = 2;
  const board = () => Array.from({ length: 7 }, () => []);
  const legal = b => ORDER.filter(c => b[c].length < 6);

  // Cells of a winning line through (c, r), or null.
  function line(b, c, r, side) {
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      const cells = [[c, r]];
      for (const d of [-1, 1]) {
        for (let n = 1; b[c + dx * n * d]?.[r + dy * n * d] === side; n++) cells.push([c + dx * n * d, r + dy * n * d]);
      }
      if (cells.length >= 4) return cells;
    }
    return null;
  }
  const won = (b, c, r, side) => line(b, c, r, side) !== null;

  function wins(b, c, side) {
    b[c].push(side);
    const result = won(b, c, b[c].length - 1, side);
    b[c].pop();
    return result;
  }

  // Only rewards the center. Tactics come from the search itself.
  function score(b) {
    let value = 0;
    for (let c = 0; c < 7; c++) for (const side of b[c]) value += (side === CPU ? 1 : -1) * (4 - Math.abs(c - 3));
    return value;
  }

  function choose(b, maxDepth = DEPTH, random = Math.random) {
    const pick = moves => moves[Math.floor(random() * moves.length)];
    const cols = legal(b);
    if (!cols.length) return null;
    const finish = cols.filter(c => wins(b, c, CPU));
    if (finish.length) return pick(finish);
    const threats = cols.filter(c => wins(b, c, HUMAN));
    if (threats.length === 1) return threats[0];

    let nodes = 0, exhausted = false;
    function search(side, depth, alpha, beta) {
      if (++nodes > NODE_LIMIT) { exhausted = true; return score(b); }
      const moves = legal(b);
      if (!depth || !moves.length) return score(b);
      let best = side === CPU ? -Infinity : Infinity;
      for (const c of moves) {
        b[c].push(side);
        const value = won(b, c, b[c].length - 1, side)
          ? (side === CPU ? 10000 + depth : -10000 - depth)
          : search(side === CPU ? HUMAN : CPU, depth - 1, alpha, beta);
        b[c].pop();
        if (side === CPU) { best = Math.max(best, value); alpha = Math.max(alpha, best); }
        else { best = Math.min(best, value); beta = Math.min(beta, best); }
        if (exhausted || alpha >= beta) break;
      }
      return best;
    }

    // Only a fully finished depth counts, so running out of nodes never skews the choice.
    const candidates = threats.length ? threats : cols;
    let chosen = pick(candidates);
    for (let depth = 1; depth <= maxDepth; depth++) {
      let best = -Infinity, ties = [];
      for (const c of candidates) {
        b[c].push(CPU);
        const value = search(HUMAN, depth - 1, -Infinity, Infinity);
        b[c].pop();
        if (exhausted) break;
        if (value > best) { best = value; ties = [c]; }
        else if (value === best) ties.push(c);
      }
      if (exhausted) break;
      chosen = pick(ties);
    }
    return chosen;
  }

  const api = { board, legal, line, won, choose, HUMAN, CPU };
  if (typeof module !== 'undefined') module.exports = api; else root.solver = api;
})(globalThis);
