const test = require('node:test');
const assert = require('node:assert/strict');
const { board, legal, line, won, choose, HUMAN, CPU } = require('./solver');

test('takes a win, otherwise blocks one, and leaves the board unchanged', () => {
  const b = board();
  b[0].push(CPU, CPU, CPU);
  b[6].push(HUMAN, HUMAN, HUMAN);
  const before = JSON.stringify(b);
  assert.equal(choose(b), 0);
  assert.equal(JSON.stringify(b), before);
  b[0].pop();
  assert.equal(choose(b), 6);
});

test('finds lines in all four directions', () => {
  const H = HUMAN, C = CPU;
  assert.equal(line([[H], [H], [H], [H], [], [], []], 1, 0, H).length, 4);
  assert.ok(won([[H, H, H, H], [], [], [], [], [], []], 0, 3, H));
  assert.ok(won([[H], [C, H], [C, C, H], [C, C, C, H], [], [], []], 3, 3, H));
  assert.ok(won([[C, C, C, H], [C, C, H], [C, H], [H], [], [], []], 0, 3, H));
  assert.equal(line([[H], [H], [H], [C], [], [], []], 1, 0, H), null);
});

test('plays 200 legal games and almost never loses to random moves', () => {
  let seed = 7;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  let lost = 0;
  for (let g = 0; g < 200; g++) {
    const b = board();
    for (let side = HUMAN; legal(b).length; side = 3 - side) {
      const moves = legal(b);
      const c = side === CPU ? choose(b, 5, random) : moves[Math.floor(random() * moves.length)];
      assert.ok(moves.includes(c));
      b[c].push(side);
      if (won(b, c, b[c].length - 1, side)) { if (side === HUMAN) lost++; break; }
    }
  }
  assert.ok(lost <= 2, `lost ${lost} of 200`);
});
