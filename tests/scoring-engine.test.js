'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const Hex = require('../js/hex-utils.js');
const Cards = require('../js/scoring-cards.js');
const Engine = require('../js/scoring-engine.js');
const Renderer = require('../js/scoring-card-renderer.js');

// Helper to build a clean board state from an array of { row, col, token?, habitats? }
function makeBoard(entries) {
	const placedTiles = {};
	const placedTokens = {};
	for (const e of entries) {
		const id = Hex.makeTileId(e.row, e.col);
		placedTiles[id] = {
			row: e.row,
			column: e.col,
			habitats: e.habitats || ['mountain']
		};
		if (e.token) {
			placedTokens[id] = e.token;
		}
	}
	return { placedTiles, placedTokens };
}

// Helper to build tiles from cube coords relative to an origin (default row 20, col 20)
function makeCubeBoard(cubeEntries, originRow = 20, originCol = 20) {
	const origin = Hex.offsetToCube(originRow, originCol);
	const entries = cubeEntries.map((e) => {
		const c = Hex.cubeAdd(origin, { q: e.q, r: e.r, s: -(e.q + e.r) });
		const pos = Hex.cubeToOffset(c);
		return {
			row: pos.row,
			col: pos.col,
			token: e.token,
			habitats: e.habitats || ['mountain']
		};
	});
	return makeBoard(entries);
}

// ===================== HEX UTILITIES TESTS =====================
test('Hex odd-r <-> cube round-trip & neighbor alignment matches scripts.js linkedTileSides', () => {
	for (let r = 10; r <= 30; r++) {
		for (let c = 10; c <= 30; c++) {
			const cube = Hex.offsetToCube(r, c);
			assert.equal(cube.q + cube.r + cube.s, 0);
			const back = Hex.cubeToOffset(cube);
			assert.deepEqual(back, { row: r, col: c });
		}
	}

	// Verify exact neighbor IDs on an even row (row 20, col 20)
	assert.deepEqual(Hex.getNeighborIds('row-20-column-20'), [
		'row-19-column-20', // NE
		'row-20-column-21', // E
		'row-21-column-20', // SE
		'row-21-column-19', // SW
		'row-20-column-19', // W
		'row-19-column-19'  // NW
	]);

	// Verify exact neighbor IDs on an odd row (row 21, col 20)
	assert.deepEqual(Hex.getNeighborIds('row-21-column-20'), [
		'row-20-column-21', // NE
		'row-21-column-21', // E
		'row-22-column-21', // SE
		'row-22-column-20', // SW
		'row-21-column-19', // W
		'row-20-column-20'  // NW
	]);
});

test('Hex line-of-sight works along all 3 axes and detects off-axis pairs', () => {
	const a = 'row-20-column-20';
	const e3 = 'row-20-column-23'; // 3 steps East
	const los = Hex.getLineOfSight(a, e3);
	assert.equal(los.aligned, true);
	assert.equal(los.distance, 3);
	assert.deepEqual(los.betweenIds, ['row-20-column-21', 'row-20-column-22']);

	const offAxis = Hex.getLineOfSight('row-20-column-20', 'row-19-column-21');
	assert.equal(offAxis.aligned, false);
});

// ===================== ALL 35 CARDS EXIST & SCORE 0 ON EMPTY BOARD =====================
test('All 35 cards exist in registry and return 0 on empty board', () => {
	for (const animal of Cards.ANIMALS) {
		for (const letter of Cards.CARD_LETTERS) {
			const card = Cards.getCard(animal, letter);
			assert.equal(card.animal, animal);
			assert.equal(card.letter, letter);
			assert.equal(card.useStaticImage, letter === 'A');
			const res = Engine.scoreWildlife(animal, letter, { placedTiles: {}, placedTokens: {} });
			assert.equal(res.totalScore, 0, `${animal} ${letter} should score 0 on empty board`);
		}
	}
});

// ===================== BEAR CARDS A–G =====================
test('Bear A: isolated pairs, ignores trios, clamps at 4+ pairs (5 pairs = 27)', () => {
	const board = makeCubeBoard([
		// Pair 1
		{ q: 0, r: 0, token: 'bear' }, { q: 1, r: 0, token: 'bear' },
		// Pair 2
		{ q: 4, r: 0, token: 'bear' }, { q: 5, r: 0, token: 'bear' },
		// Pair 3
		{ q: 0, r: 3, token: 'bear' }, { q: 1, r: 3, token: 'bear' },
		// Pair 4
		{ q: 4, r: 3, token: 'bear' }, { q: 5, r: 3, token: 'bear' },
		// Pair 5 (should clamp at 4 -> 27, not undefined!)
		{ q: 0, r: 6, token: 'bear' }, { q: 1, r: 6, token: 'bear' },
		// Trio (invalid for A)
		{ q: 4, r: 6, token: 'bear' }, { q: 5, r: 6, token: 'bear' }, { q: 6, r: 6, token: 'bear' }
	]);
	assert.equal(Engine.scoreWildlife('bear', 'A', board).totalScore, 27);
});

test('Bear B: 10 pts per exact trio, ignores pairs and quads', () => {
	const board = makeCubeBoard([
		// Trio 1 (bent)
		{ q: 0, r: 0, token: 'bear' }, { q: 1, r: 0, token: 'bear' }, { q: 1, r: -1, token: 'bear' },
		// Trio 2 (line)
		{ q: 4, r: 0, token: 'bear' }, { q: 5, r: 0, token: 'bear' }, { q: 6, r: 0, token: 'bear' },
		// Quad (invalid)
		{ q: 0, r: 4, token: 'bear' }, { q: 1, r: 4, token: 'bear' }, { q: 2, r: 4, token: 'bear' }, { q: 3, r: 4, token: 'bear' },
		// Pair (invalid)
		{ q: 6, r: 4, token: 'bear' }, { q: 7, r: 4, token: 'bear' }
	]);
	assert.equal(Engine.scoreWildlife('bear', 'B', board).totalScore, 20);
});

test('Bear C: groups of 1/2/3 + 3pt bonus when all three sizes present', () => {
	const withBonus = makeCubeBoard([
		{ q: 0, r: 0, token: 'bear' }, // 1 -> 2
		{ q: 3, r: 0, token: 'bear' }, { q: 4, r: 0, token: 'bear' }, // 2 -> 5
		{ q: 0, r: 3, token: 'bear' }, { q: 1, r: 3, token: 'bear' }, { q: 2, r: 3, token: 'bear' }, // 3 -> 8
		// 4-group scores 0
		{ q: 5, r: 3, token: 'bear' }, { q: 6, r: 3, token: 'bear' }, { q: 7, r: 3, token: 'bear' }, { q: 8, r: 3, token: 'bear' }
	]);
	assert.equal(Engine.scoreWildlife('bear', 'C', withBonus).totalScore, 2 + 5 + 8 + 3);

	const withoutBonus = makeCubeBoard([
		{ q: 0, r: 0, token: 'bear' }, // 2
		{ q: 3, r: 0, token: 'bear' }, { q: 4, r: 0, token: 'bear' } // 5
	]);
	assert.equal(Engine.scoreWildlife('bear', 'C', withoutBonus).totalScore, 7);
});

test('Bear D: groups of 2 (5), 3 (8), 4 (13); ignores 1 and 5', () => {
	const board = makeCubeBoard([
		{ q: 0, r: 0, token: 'bear' }, // 1 -> 0
		{ q: 3, r: 0, token: 'bear' }, { q: 4, r: 0, token: 'bear' }, // 2 -> 5
		{ q: 0, r: 3, token: 'bear' }, { q: 1, r: 3, token: 'bear' }, { q: 2, r: 3, token: 'bear' }, // 3 -> 8
		{ q: 5, r: 3, token: 'bear' }, { q: 6, r: 3, token: 'bear' }, { q: 7, r: 3, token: 'bear' }, { q: 8, r: 3, token: 'bear' }, // 4 -> 13
		{ q: 0, r: 6, token: 'bear' }, { q: 1, r: 6, token: 'bear' }, { q: 2, r: 6, token: 'bear' }, { q: 3, r: 6, token: 'bear' }, { q: 4, r: 6, token: 'bear' } // 5 -> 0
	]);
	assert.equal(Engine.scoreWildlife('bear', 'D', board).totalScore, 5 + 8 + 13);
});

test('Bear E: 3 pts per solitary bear adjacent to an unoccupied space (no habitat tile)', () => {
	// Bear 1 at (0,0) surrounded by all 6 habitat tiles (even without tokens!) -> does NOT score
	// Bear 2 at (3,0) missing at least one neighbor tile -> scores 3
	// Bear 3+4 pair at (0,3),(1,3) on edge -> NOT solitary -> scores 0
	const board = makeCubeBoard([
		{ q: 0, r: 0, token: 'bear' },
		{ q: 1, r: -1 }, { q: 1, r: 0 }, { q: 0, r: 1 }, { q: -1, r: 1 }, { q: -1, r: 0 }, { q: 0, r: -1 },
		{ q: 3, r: 0, token: 'bear' },
		{ q: 0, r: 3, token: 'bear' }, { q: 1, r: 3, token: 'bear' }
	]);
	assert.equal(Engine.scoreWildlife('bear', 'E', board).totalScore, 3);
});

test('Bear F: 12 pts per bear group of 3+ adjacent to all 4 other wildlife types', () => {
	const board = makeCubeBoard([
		// Group of 3 bears touching elk, fox, hawk, salmon -> 12
		{ q: 0, r: 0, token: 'bear' }, { q: 1, r: 0, token: 'bear' }, { q: 2, r: 0, token: 'bear' },
		{ q: 0, r: -1, token: 'elk' },
		{ q: 1, r: -1, token: 'fox' },
		{ q: 2, r: -1, token: 'hawk' },
		{ q: 0, r: 1, token: 'salmon' },
		// Group of 2 bears touching all 4 -> size < 3 -> 0
		{ q: 0, r: 4, token: 'bear' }, { q: 1, r: 4, token: 'bear' },
		{ q: 0, r: 3, token: 'elk' }, { q: 1, r: 3, token: 'fox' }, { q: 0, r: 5, token: 'hawk' }, { q: 1, r: 5, token: 'salmon' }
	]);
	assert.equal(Engine.scoreWildlife('bear', 'F', board).totalScore, 12);
});

test('Bear G: isolated bear pairs where at least one tile has forest (dual habitat counts)', () => {
	const board = makeCubeBoard([
		// Pair 1: one dual mountain+forest tile -> qualifies
		{ q: 0, r: 0, token: 'bear', habitats: ['mountain'] },
		{ q: 1, r: 0, token: 'bear', habitats: ['mountain', 'forest'] },
		// Pair 2: both forest -> qualifies
		{ q: 4, r: 0, token: 'bear', habitats: ['forest'] },
		{ q: 5, r: 0, token: 'bear', habitats: ['forest'] },
		// Pair 3: no forest -> does not qualify
		{ q: 0, r: 3, token: 'bear', habitats: ['desert'] },
		{ q: 1, r: 3, token: 'bear', habitats: ['lake'] }
	]);
	// 2 qualifying pairs -> 13 pts
	assert.equal(Engine.scoreWildlife('bear', 'G', board).totalScore, 13);
});

// ===================== ELK CARDS A–G =====================
test('Elk A: optimal straight line splitting (line of 5 -> 4+1 = 15, X-crossing optimal)', () => {
	const line5 = makeCubeBoard([
		{ q: 0, r: 0, token: 'elk' },
		{ q: 1, r: 0, token: 'elk' },
		{ q: 2, r: 0, token: 'elk' },
		{ q: 3, r: 0, token: 'elk' },
		{ q: 4, r: 0, token: 'elk' }
	]);
	assert.equal(Engine.scoreWildlife('elk', 'A', line5).totalScore, 15);

	// X-intersection: E line of 3 + SE line of 3 sharing center (0,0) = 5 elk total.
	// Best split: one line of 3 (9) + two singles (2+2) = 13, OR two lines of 2 (5+5) + 1 single (2) = 12 -> optimal is 13!
	const xCross = makeCubeBoard([
		{ q: -1, r: 0, token: 'elk' }, { q: 0, r: 0, token: 'elk' }, { q: 1, r: 0, token: 'elk' },
		{ q: 0, r: -1, token: 'elk' }, { q: 0, r: 1, token: 'elk' }
	]);
	assert.equal(Engine.scoreWildlife('elk', 'A', xCross).totalScore, 13);
});

test('Elk B: exact shapes (single 2, pair 5, triangle 9, diamond 13) in any rotation', () => {
	const board = makeCubeBoard([
		// Diamond (4) -> 13
		{ q: 0, r: 0, token: 'elk' }, { q: 1, r: -1, token: 'elk' }, { q: 1, r: 0, token: 'elk' }, { q: 2, r: -1, token: 'elk' },
		// Rotated triangle (3) -> 9
		{ q: 5, r: 0, token: 'elk' }, { q: 5, r: 1, token: 'elk' }, { q: 6, r: 0, token: 'elk' },
		// Straight line of 3 (not a triangle!) -> best is pair(5) + single(2) = 7
		{ q: 0, r: 4, token: 'elk' }, { q: 1, r: 4, token: 'elk' }, { q: 2, r: 4, token: 'elk' }
	]);
	assert.equal(Engine.scoreWildlife('elk', 'B', board).totalScore, 13 + 9 + 7);
});

test('Elk C: contiguous herds of any shape', () => {
	const board = makeCubeBoard([
		// Herd of 5 -> 14
		{ q: 0, r: 0, token: 'elk' }, { q: 1, r: 0, token: 'elk' }, { q: 1, r: -1, token: 'elk' }, { q: 2, r: -1, token: 'elk' }, { q: 2, r: 0, token: 'elk' },
		// Herd of 2 -> 4
		{ q: 5, r: 0, token: 'elk' }, { q: 6, r: 0, token: 'elk' }
	]);
	assert.equal(Engine.scoreWildlife('elk', 'C', board).totalScore, 18);
});

test('Elk D: full ring of 6 (21) and partial 4-arc (12)', () => {
	const board = makeCubeBoard([
		// Full 6-ring around (0,0) -> 21
		{ q: 1, r: -1, token: 'elk' }, { q: 1, r: 0, token: 'elk' }, { q: 0, r: 1, token: 'elk' },
		{ q: -1, r: 1, token: 'elk' }, { q: -1, r: 0, token: 'elk' }, { q: 0, r: -1, token: 'elk' },
		// 4-arc around (5,0) -> 12
		{ q: 6, r: -1, token: 'elk' }, { q: 6, r: 0, token: 'elk' }, { q: 5, r: 1, token: 'elk' }, { q: 4, r: 1, token: 'elk' }
	]);
	assert.equal(Engine.scoreWildlife('elk', 'D', board).totalScore, 21 + 12);
});

test('Elk E: exact isolated 3-elk semicircle (10 pts); straight line, triangle, and 4-group score 0', () => {
	const board = makeCubeBoard([
		// Valid semicircle -> 10
		{ q: 1, r: -1, token: 'elk' }, { q: 1, r: 0, token: 'elk' }, { q: 0, r: 1, token: 'elk' },
		// Straight line of 3 -> 0
		{ q: 4, r: 0, token: 'elk' }, { q: 5, r: 0, token: 'elk' }, { q: 6, r: 0, token: 'elk' },
		// Triangle of 3 -> 0
		{ q: 0, r: 4, token: 'elk' }, { q: 1, r: 4, token: 'elk' }, { q: 1, r: 3, token: 'elk' },
		// Semicircle + 4th touching elk -> 0
		{ q: 5, r: 4, token: 'elk' }, { q: 5, r: 5, token: 'elk' }, { q: 4, r: 6, token: 'elk' }, { q: 3, r: 6, token: 'elk' }
	]);
	assert.equal(Engine.scoreWildlife('elk', 'E', board).totalScore, 10);
});

test('Elk F: secluded triads (13 minus 1 per adjacent animal, including other elk)', () => {
	const board = makeCubeBoard([
		// Triad 1: completely isolated -> 13
		{ q: 0, r: 0, token: 'elk' }, { q: 1, r: -1, token: 'elk' }, { q: 1, r: 0, token: 'elk' },
		// Triad 2: adjacent to 1 bear (touching 2 elk of triad = still -1) and 1 stray elk (-1) -> 11
		{ q: 5, r: 0, token: 'elk' }, { q: 6, r: -1, token: 'elk' }, { q: 6, r: 0, token: 'elk' },
		{ q: 5, r: -1, token: 'bear' },
		{ q: 7, r: 0, token: 'elk' }
	]);
	assert.equal(Engine.scoreWildlife('elk', 'F', board).totalScore, 13 + 11);
});

test('Elk G: pair (6), triad (11), diamond (16) requiring at least one prairie (desert) tile', () => {
	const board = makeCubeBoard([
		// Triad with one prairie tile -> 11
		{ q: 0, r: 0, token: 'elk', habitats: ['forest'] },
		{ q: 1, r: -1, token: 'elk', habitats: ['forest', 'desert'] },
		{ q: 1, r: 0, token: 'elk', habitats: ['mountain'] },
		// Diamond with NO prairie tile -> 0
		{ q: 5, r: 0, token: 'elk', habitats: ['forest'] },
		{ q: 6, r: -1, token: 'elk', habitats: ['forest'] },
		{ q: 6, r: 0, token: 'elk', habitats: ['forest'] },
		{ q: 7, r: -1, token: 'elk', habitats: ['forest'] }
	]);
	assert.equal(Engine.scoreWildlife('elk', 'G', board).totalScore, 11);
});

// ===================== FOX CARDS A–G =====================
test('Fox A: unique adjacent animals including other foxes', () => {
	const board = makeCubeBoard([
		{ q: 0, r: 0, token: 'fox' },
		{ q: 1, r: 0, token: 'fox' },
		{ q: 0, r: 1, token: 'bear' },
		{ q: -1, r: 1, token: 'bear' },
		{ q: -1, r: 0, token: 'elk' }
	]);
	// Fox at (0,0) touches fox, bear, elk -> 3
	// Fox at (1,0) touches fox, bear -> 2
	assert.equal(Engine.scoreWildlife('fox', 'A', board).totalScore, 5);
});

test('Fox B: unique adjacent pairs of non-fox animals (4 bears = 1 pair)', () => {
	const board = makeCubeBoard([
		{ q: 0, r: 0, token: 'fox' },
		{ q: 1, r: -1, token: 'bear' }, { q: 1, r: 0, token: 'bear' },
		{ q: 0, r: 1, token: 'bear' }, { q: -1, r: 1, token: 'bear' },
		{ q: -1, r: 0, token: 'elk' }, { q: 0, r: -1, token: 'elk' }
	]);
	// 1 pair of bears + 1 pair of elk = 2 unique pairs -> 5 pts
	assert.equal(Engine.scoreWildlife('fox', 'B', board).totalScore, 5);
});

test('Fox C: count of single most numerous adjacent non-fox species', () => {
	const board = makeCubeBoard([
		{ q: 0, r: 0, token: 'fox' },
		{ q: 1, r: -1, token: 'salmon' }, { q: 1, r: 0, token: 'salmon' }, { q: 0, r: 1, token: 'salmon' },
		{ q: -1, r: 1, token: 'bear' }, { q: -1, r: 0, token: 'fox' }
	]);
	// Fox at (0,0) sees 3 salmon (max=3); Fox at (-1,0) sees 1 bear (max=1) -> total 4
	assert.equal(Engine.scoreWildlife('fox', 'C', board).totalScore, 4);
});

test('Fox D: isolated fox pairs score unique adjacent non-fox pairs; 3-fox group scores 0', () => {
	const board = makeCubeBoard([
		// Isolated pair of foxes at (0,0) and (1,0)
		{ q: 0, r: 0, token: 'fox' }, { q: 1, r: 0, token: 'fox' },
		{ q: 0, r: -1, token: 'bear' }, { q: 1, r: -1, token: 'bear' }, // bear pair
		{ q: 0, r: 1, token: 'elk' }, { q: 2, r: 0, token: 'elk' }, // elk pair
		{ q: -1, r: 0, token: 'hawk' }, // single hawk
		// 3-fox cluster -> invalid -> 0
		{ q: 5, r: 5, token: 'fox' }, { q: 6, r: 5, token: 'fox' }, { q: 7, r: 5, token: 'fox' },
		{ q: 5, r: 4, token: 'bear' }, { q: 6, r: 4, token: 'bear' }
	]);
	// 2 adjacent pairs for the valid fox pair -> 7 pts
	assert.equal(Engine.scoreWildlife('fox', 'D', board).totalScore, 7);
});

test('Fox E: 4-5 adjacent animals -> 2 pts, 6 adjacent -> 4 pts, <=3 -> 0 pts', () => {
	const board = makeCubeBoard([
		// Fox 1 surrounded by 6 animals -> 4
		{ q: 0, r: 0, token: 'fox' },
		{ q: 1, r: -1, token: 'bear' }, { q: 1, r: 0, token: 'elk' }, { q: 0, r: 1, token: 'hawk' },
		{ q: -1, r: 1, token: 'salmon' }, { q: -1, r: 0, token: 'bear' }, { q: 0, r: -1, token: 'elk' },
		// Fox 2 surrounded by 4 animals -> 2
		{ q: 5, r: 0, token: 'fox' },
		{ q: 6, r: -1, token: 'bear' }, { q: 6, r: 0, token: 'bear' }, { q: 5, r: 1, token: 'bear' }, { q: 4, r: 1, token: 'bear' }
	]);
	assert.equal(Engine.scoreWildlife('fox', 'E', board).totalScore, 6);
});

test('Fox F: 3 pts for each fox adjacent to exact 2 unique wildlife types', () => {
	const board = makeCubeBoard([
		// Fox 1: touches 2 bears + 1 elk = exactly 2 types -> 3
		{ q: 0, r: 0, token: 'fox' },
		{ q: 1, r: 0, token: 'bear' }, { q: 0, r: 1, token: 'bear' }, { q: -1, r: 0, token: 'elk' },
		// Fox 2: touches bear, elk, hawk = 3 types -> 0
		{ q: 5, r: 0, token: 'fox' },
		{ q: 6, r: 0, token: 'bear' }, { q: 5, r: 1, token: 'elk' }, { q: 4, r: 0, token: 'hawk' }
	]);
	assert.equal(Engine.scoreWildlife('fox', 'F', board).totalScore, 3);
});

test('Fox G: unique habitat types on directly adjacent tiles (own tile excluded)', () => {
	const board = makeCubeBoard([
		{ q: 0, r: 0, token: 'fox', habitats: ['mountain'] }, // mountain on own tile shouldn't count!
		{ q: 1, r: 0, habitats: ['forest', 'lake'] },
		{ q: -1, r: 0, habitats: ['desert', 'swamp'] }
	]);
	// 4 unique adjacent habitats (forest, lake, desert, swamp) -> 4 pts
	assert.equal(Engine.scoreWildlife('fox', 'G', board).totalScore, 4);
});

// ===================== HAWK CARDS A–G =====================
test('Hawk A: isolated hawks count (adjacent hawks score 0)', () => {
	const board = makeCubeBoard([
		{ q: 0, r: 0, token: 'hawk' },
		{ q: 2, r: 0, token: 'hawk' },
		{ q: 4, r: 0, token: 'hawk' },
		// Adjacent pair -> neither isolated
		{ q: 0, r: 3, token: 'hawk' }, { q: 1, r: 3, token: 'hawk' }
	]);
	// 3 isolated -> 8 pts
	assert.equal(Engine.scoreWildlife('hawk', 'A', board).totalScore, 8);
});

test('Hawk B: isolated hawks with LoS to another hawk (even across empty gap)', () => {
	const board = makeCubeBoard([
		{ q: 0, r: 0, token: 'hawk' }, // isolated, sees (3,0) across empty space
		{ q: 3, r: 0, token: 'hawk' }, // isolated, sees (0,0)
		{ q: 5, r: 2, token: 'hawk' }  // isolated, but off-axis from both -> does NOT score
	]);
	// 2 qualifying hawks -> 5 pts
	assert.equal(Engine.scoreWildlife('hawk', 'B', board).totalScore, 5);
});

test('Hawk C: 3 pts per unobstructed LoS; middle hawk blocks outer pair', () => {
	const board = makeCubeBoard([
		{ q: 0, r: 0, token: 'hawk' },
		{ q: 2, r: 0, token: 'hawk' },
		{ q: 4, r: 0, token: 'hawk' }
	]);
	// (0,0)-(2,0) and (2,0)-(4,0) only; (0,0)-(4,0) is blocked by (2,0) -> 2 * 3 = 6
	assert.equal(Engine.scoreWildlife('hawk', 'C', board).totalScore, 6);
});

test('Hawk D: optimal disjoint matching of hawk pairs by unique wildlife between them', () => {
	// Hawk M at (0,0) sees H1 at (3,0) with 2 types between (7 pts) AND H2 at (0,3) with 3 types between (9 pts).
	// Optimal matching picks M-H2 = 9 pts.
	const board = makeCubeBoard([
		{ q: 0, r: 0, token: 'hawk' },
		{ q: 1, r: 0, token: 'bear' }, { q: 2, r: 0, token: 'elk' },
		{ q: 3, r: 0, token: 'hawk' },
		{ q: 0, r: 1, token: 'bear' }, { q: 0, r: 2, token: 'fox' }, { q: 0, r: 3, token: 'salmon' },
		{ q: 0, r: 4, token: 'hawk' }
	]);
	assert.equal(Engine.scoreWildlife('hawk', 'D', board).totalScore, 9);
});

test('Hawk E: 7 pts per exclusive LoS pair (neither hawk sees any other hawk)', () => {
	const board = makeCubeBoard([
		// Exclusive pair 1: (0,0,0) and (2,0,-2)
		{ q: 0, r: 0, token: 'hawk' }, { q: 2, r: 0, token: 'hawk' },
		// Chain of 3 on disjoint q/r/s axes: (-1,4,-3), (1,4,-5), (3,4,-7) -> middle sees both -> disqualifies BOTH edges!
		{ q: -1, r: 4, token: 'hawk' }, { q: 1, r: 4, token: 'hawk' }, { q: 3, r: 4, token: 'hawk' }
	]);
	assert.equal(Engine.scoreWildlife('hawk', 'E', board).totalScore, 7);
});

test('Hawk F: hawks with non-adjacent LoS to a fox; adjacent fox blocks fox behind it', () => {
	const board = makeCubeBoard([
		// Hawk 1 sees fox at distance 2 across empty space -> qualifies
		{ q: 0, r: 0, token: 'hawk' }, { q: 2, r: 0, token: 'fox' },
		// Hawk 2 has adjacent fox blocking fox behind it -> does NOT qualify
		{ q: 0, r: 3, token: 'hawk' }, { q: 1, r: 3, token: 'fox' }, { q: 2, r: 3, token: 'fox' }
	]);
	// 1 qualifying hawk -> 2 pts
	assert.equal(Engine.scoreWildlife('hawk', 'F', board).totalScore, 2);
});

test('Hawk G: disjoint hawk pairs with >= 3 unique habitats between them', () => {
	const board = makeCubeBoard([
		{ q: 0, r: 0, token: 'hawk', habitats: ['mountain'] },
		{ q: 1, r: 0, habitats: ['forest', 'lake'] },
		{ q: 2, r: 0, habitats: ['desert'] },
		{ q: 3, r: 0, token: 'hawk', habitats: ['mountain'] }
	]);
	// 3 unique habitats between (forest, lake, desert) -> 1 pair -> 5 pts
	assert.equal(Engine.scoreWildlife('hawk', 'G', board).totalScore, 5);
});

// ===================== SALMON CARDS A–G =====================
test('Salmon A: valid runs including 3-triangle; branching 4-clump invalid', () => {
	const board = makeCubeBoard([
		// Run of 4 -> 11
		{ q: 0, r: 0, token: 'salmon' }, { q: 1, r: 0, token: 'salmon' }, { q: 2, r: 0, token: 'salmon' }, { q: 3, r: 0, token: 'salmon' },
		// Isolated triangle of 3 -> 7
		{ q: 0, r: 3, token: 'salmon' }, { q: 1, r: 3, token: 'salmon' }, { q: 1, r: 2, token: 'salmon' },
		// Invalid branching T of 4 -> 0
		{ q: 5, r: 3, token: 'salmon' }, { q: 6, r: 3, token: 'salmon' }, { q: 7, r: 3, token: 'salmon' }, { q: 6, r: 2, token: 'salmon' }
	]);
	assert.equal(Engine.scoreWildlife('salmon', 'A', board).totalScore, 11 + 7);
});

test('Salmon B: runs capped at 5 (17 pts)', () => {
	const board = makeCubeBoard([
		// Run of 6 -> capped at 5 -> 17
		{ q: 0, r: 0, token: 'salmon' }, { q: 1, r: 0, token: 'salmon' }, { q: 2, r: 0, token: 'salmon' },
		{ q: 3, r: 0, token: 'salmon' }, { q: 4, r: 0, token: 'salmon' }, { q: 5, r: 0, token: 'salmon' }
	]);
	assert.equal(Engine.scoreWildlife('salmon', 'B', board).totalScore, 17);
});

test('Salmon C: only runs of 3+ score (3->10, 4->12, 5+->15)', () => {
	const board = makeCubeBoard([
		{ q: 0, r: 0, token: 'salmon' }, { q: 1, r: 0, token: 'salmon' }, // 2 -> 0
		{ q: 0, r: 3, token: 'salmon' }, { q: 1, r: 3, token: 'salmon' }, { q: 2, r: 3, token: 'salmon' }, // 3 -> 10
		{ q: 5, r: 3, token: 'salmon' }, { q: 6, r: 3, token: 'salmon' }, { q: 7, r: 3, token: 'salmon' }, { q: 8, r: 3, token: 'salmon' } // 4 -> 12
	]);
	assert.equal(Engine.scoreWildlife('salmon', 'C', board).totalScore, 22);
});

test('Salmon D: runs of 3+ score 1 per salmon + 1 per unique adjacent animal', () => {
	const board = makeCubeBoard([
		// Run of 3 + 2 adjacent animals (bear touches two salmon = still counted once!)
		{ q: 0, r: 0, token: 'salmon' }, { q: 1, r: 0, token: 'salmon' }, { q: 2, r: 0, token: 'salmon' },
		{ q: 1, r: -1, token: 'bear' },
		{ q: 2, r: 1, token: 'fox' },
		// Run of 2 + adjacent bear -> run < 3 -> 0
		{ q: 0, r: 4, token: 'salmon' }, { q: 1, r: 4, token: 'salmon' }, { q: 0, r: 5, token: 'bear' }
	]);
	assert.equal(Engine.scoreWildlife('salmon', 'D', board).totalScore, 3 + 2);
});

test('Salmon E: exact zig-zag runs (rotated & mirrored), rejects straight 3-run and curved C-run', () => {
	const board = makeCubeBoard([
		// Valid 5-hex zig-zag (alternating E and NE) -> 20
		{ q: 0, r: 0, token: 'salmon' },
		{ q: 1, r: 0, token: 'salmon' },  // +E
		{ q: 2, r: -1, token: 'salmon' }, // +NE
		{ q: 3, r: -1, token: 'salmon' }, // +E
		{ q: 4, r: -2, token: 'salmon' }, // +NE
		// Straight 3-run -> NOT zig-zag -> 0
		{ q: 0, r: 4, token: 'salmon' }, { q: 1, r: 4, token: 'salmon' }, { q: 2, r: 4, token: 'salmon' }
	]);
	assert.equal(Engine.scoreWildlife('salmon', 'E', board).totalScore, 20);
});

test('Salmon F: straight runs only (rejects bent runs)', () => {
	const board = makeCubeBoard([
		// Straight 4-run -> 14
		{ q: 0, r: 0, token: 'salmon' }, { q: 1, r: 0, token: 'salmon' }, { q: 2, r: 0, token: 'salmon' }, { q: 3, r: 0, token: 'salmon' },
		// Bent 3-run -> 0
		{ q: 0, r: 3, token: 'salmon' }, { q: 1, r: 3, token: 'salmon' }, { q: 2, r: 2, token: 'salmon' }
	]);
	assert.equal(Engine.scoreWildlife('salmon', 'F', board).totalScore, 14);
});

test('Salmon G: run base (max 5) + 1 per river (lake) tile in run', () => {
	const board = makeCubeBoard([
		{ q: 0, r: 0, token: 'salmon', habitats: ['lake'] },
		{ q: 1, r: 0, token: 'salmon', habitats: ['forest', 'lake'] },
		{ q: 2, r: 0, token: 'salmon', habitats: ['mountain'] }
	]);
	// Length 3 base (6) + 2 river tiles = 8
	assert.equal(Engine.scoreWildlife('salmon', 'G', board).totalScore, 8);
});

// ===================== DETERMINISM INVARIANCE TEST =====================
test('All 35 cards are 100% deterministic regardless of tile/token insertion order', () => {
	const baseEntries = [
		{ q: 0, r: 0, token: 'elk', habitats: ['desert', 'forest'] },
		{ q: 1, r: 0, token: 'elk', habitats: ['mountain'] },
		{ q: 2, r: 0, token: 'elk', habitats: ['lake'] },
		{ q: 1, r: -1, token: 'elk', habitats: ['forest'] },
		{ q: 2, r: -1, token: 'elk', habitats: ['desert'] },
		{ q: 0, r: 1, token: 'bear', habitats: ['forest'] },
		{ q: -1, r: 1, token: 'bear', habitats: ['mountain'] },
		{ q: -1, r: 0, token: 'fox', habitats: ['swamp', 'lake'] },
		{ q: 0, r: -1, token: 'hawk', habitats: ['mountain'] },
		{ q: 3, r: -1, token: 'hawk', habitats: ['forest', 'desert'] },
		{ q: 3, r: 0, token: 'salmon', habitats: ['lake'] },
		{ q: 4, r: 0, token: 'salmon', habitats: ['lake', 'swamp'] },
		{ q: 5, r: -1, token: 'salmon', habitats: ['mountain'] },
		{ q: 0, r: 2, token: 'hawk', habitats: ['swamp'] },
		{ q: 2, r: 2, token: 'fox', habitats: ['desert'] },
		{ q: 1, r: 2, token: 'bear', habitats: ['forest'] }
	];

	// Deterministic pseudo-random shuffle (LCG) to test 15 distinct insertion orders
	let seed = 1337;
	function nextRand() {
		seed = (seed * 1664525 + 1013904223) >>> 0;
		return seed / 0x100000000;
	}

	const baseline = {};
	const baseBoard = makeCubeBoard(baseEntries);
	for (const animal of Cards.ANIMALS) {
		baseline[animal] = {};
		for (const letter of Cards.CARD_LETTERS) {
			baseline[animal][letter] = Engine.scoreWildlife(animal, letter, baseBoard);
		}
	}

	for (let trial = 0; trial < 15; trial++) {
		const shuffled = baseEntries.slice();
		for (let i = shuffled.length - 1; i > 0; i--) {
			const j = Math.floor(nextRand() * (i + 1));
			const tmp = shuffled[i];
			shuffled[i] = shuffled[j];
			shuffled[j] = tmp;
		}
		const testBoard = makeCubeBoard(shuffled);
		for (const animal of Cards.ANIMALS) {
			for (const letter of Cards.CARD_LETTERS) {
				const res = Engine.scoreWildlife(animal, letter, testBoard);
				assert.deepEqual(
					res,
					baseline[animal][letter],
					`Non-deterministic result for ${animal} ${letter} on trial ${trial}`
				);
			}
		}
	}
});

// ===================== DENSE BOARD STRESS & OPTIMALITY TEST =====================
test('Dense 16-elk blob solves rapidly (< 250ms) and deterministically across all Elk cards A–G', () => {
	const entries = [];
	for (let q = 0; q < 4; q++) {
		for (let r = 0; r < 4; r++) {
			entries.push({ q, r, token: 'elk', habitats: ['desert', 'forest'] });
		}
	}
	const board = makeCubeBoard(entries);

	const start = Date.now();
	for (const letter of Cards.CARD_LETTERS) {
		const res = Engine.scoreWildlife('elk', letter, board);
		assert.equal(typeof res.totalScore, 'number');
		assert.ok(res.totalScore >= 0);
	}
	const elapsed = Date.now() - start;
	assert.ok(elapsed < 250, `Dense 16-elk solve took too long: ${elapsed}ms`);

	// Exact sanity checks on the 4x4 (16-elk) parallelogram:
	// Elk A: 4 parallel straight lines of 4 -> 4 * 13 = 52
	assert.equal(Engine.scoreWildlife('elk', 'A', board).totalScore, 52);
	// Elk B: 4 disjoint diamonds of 4 -> 4 * 13 = 52
	assert.equal(Engine.scoreWildlife('elk', 'B', board).totalScore, 52);
	// Elk C: 1 single herd of 16 -> clamped at 8+ -> 28
	assert.equal(Engine.scoreWildlife('elk', 'C', board).totalScore, 28);
	// Elk E: 1 component of size 16 != 3 -> 0
	assert.equal(Engine.scoreWildlife('elk', 'E', board).totalScore, 0);
	// Elk G: 4 disjoint diamonds of 4 on prairie -> 4 * 16 = 64
	assert.equal(Engine.scoreWildlife('elk', 'G', board).totalScore, 64);
});

// ===================== CARD RENDERER TESTS =====================
test('Card renderer uses static .jpg for Card A and SVG/HTML for Cards B–G across all 5 animals', () => {
	for (const animal of Cards.ANIMALS) {
		// Card A uses existing static .jpg
		const fullA = Renderer.renderFullCardHTML(animal, 'A', { imageVariant: 'large', className: 'goalScoringModalImg' });
		assert.ok(fullA.includes(`img/scoring-goals/${animal}-large.jpg`), `Card A full should use .jpg for ${animal}`);
		assert.ok(!fullA.includes('svgScoringCard'), `Card A should not render SVG card for ${animal}`);

		const thumbA = Renderer.renderDesktopThumbnailHTML(animal, 'A');
		assert.ok(thumbA.includes(`img/scoring-goals/${animal}-thumbnail-desktop.jpg`), `Card A thumb should use .jpg for ${animal}`);

		// Cards B–G use SVG/HTML with token badge and correct card letter
		for (const letter of ['B', 'C', 'D', 'E', 'F', 'G']) {
			const full = Renderer.renderFullCardHTML(animal, letter, { className: 'goalScoring' });
			assert.ok(full.includes('class="svgScoringCard goalScoring"'), `${animal} ${letter} missing svgScoringCard wrapper`);
			assert.ok(full.includes(`data-animal="${animal}" data-card="${letter}"`), `${animal} ${letter} missing data attributes`);
			assert.ok(full.includes(`img/tokens/${animal}.png`), `${animal} ${letter} missing token image`);
			assert.ok(full.includes('</svg>'), `${animal} ${letter} missing closing </svg>`);

			const thumb = Renderer.renderDesktopThumbnailHTML(animal, letter);
			assert.ok(thumb.includes('svgScoringThumbnail'), `${animal} ${letter} thumb missing svgScoringThumbnail`);
			assert.ok(thumb.includes(`>${letter}</text>`), `${animal} ${letter} thumb missing corner letter badge`);
		}
	}
});
