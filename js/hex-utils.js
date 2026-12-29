(function (root, factory) {
	if (typeof module === 'object' && module.exports) {
		module.exports = factory();
	} else {
		root.CascadiaHex = factory();
	}
}(typeof self !== 'undefined' ? self : this, function () {
	'use strict';

	// Pointy-top odd-r hex directions in clockwise order matching scripts.js linkedTileSides:
	// 0: NE, 1: E, 2: SE, 3: SW, 4: W, 5: NW
	const CUBE_DIRECTIONS = [
		{ name: 'NE', q: 1, r: -1, s: 0 },
		{ name: 'E', q: 1, r: 0, s: -1 },
		{ name: 'SE', q: 0, r: 1, s: -1 },
		{ name: 'SW', q: -1, r: 1, s: 0 },
		{ name: 'W', q: -1, r: 0, s: 1 },
		{ name: 'NW', q: 0, r: -1, s: 1 }
	];

	function parseTileId(tileId) {
		const parts = tileId.split('-');
		return {
			row: parseInt(parts[1], 10),
			col: parseInt(parts[3], 10)
		};
	}

	function makeTileId(row, col) {
		return 'row-' + row + '-column-' + col;
	}

	function compareTileIds(a, b) {
		const pa = parseTileId(a);
		const pb = parseTileId(b);
		if (pa.row !== pb.row) return pa.row - pb.row;
		return pa.col - pb.col;
	}

	// Pointy-top odd-r offset <-> cube conversion
	function offsetToCube(row, col) {
		const q = col - Math.floor(row / 2);
		const r = row;
		const s = -q - r;
		return { q: q, r: r, s: s };
	}

	function cubeToOffset(coord) {
		const row = coord.r;
		const col = coord.q + Math.floor(coord.r / 2);
		return { row: row, col: col };
	}

	function tileIdToCube(tileId) {
		const pos = parseTileId(tileId);
		return offsetToCube(pos.row, pos.col);
	}

	function cubeToTileId(coord) {
		const pos = cubeToOffset(coord);
		return makeTileId(pos.row, pos.col);
	}

	function cubeKey(coord) {
		return coord.q + ',' + coord.r + ',' + coord.s;
	}

	function cubeAdd(a, b) {
		return { q: a.q + b.q, r: a.r + b.r, s: a.s + b.s };
	}

	function cubeSub(a, b) {
		return { q: a.q - b.q, r: a.r - b.r, s: a.s - b.s };
	}

	function cubeScale(a, k) {
		return { q: a.q * k, r: a.r * k, s: a.s * k };
	}

	function cubeDistance(a, b) {
		return Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.s - b.s));
	}

	function compareCube(a, b) {
		if (a.q !== b.q) return a.q - b.q;
		if (a.r !== b.r) return a.r - b.r;
		return a.s - b.s;
	}

	// 60-degree clockwise rotation around origin in cube coordinates
	function rotateCube60(coord, steps) {
		const n = ((steps % 6) + 6) % 6;
		let q = coord.q;
		let r = coord.r;
		let s = coord.s;
		for (let i = 0; i < n; i++) {
			const nq = -r;
			const nr = -s;
			const ns = -q;
			q = nq;
			r = nr;
			s = ns;
		}
		return { q: q, r: r, s: s };
	}

	// Reflection across the q-axis in cube coordinates
	function reflectCube(coord) {
		return { q: coord.q, r: coord.s, s: coord.r };
	}

	function canonicalizeShape(coords) {
		const sorted = coords.slice().sort(compareCube);
		const origin = sorted[0];
		const shifted = sorted.map(function (c) {
			return cubeSub(c, origin);
		});
		const key = shifted.map(cubeKey).join('|');
		return { key: key, coords: shifted };
	}

	function generateShapeOrientations(coords, allowMirror) {
		const seen = Object.create(null);
		const result = [];
		const bases = [coords];
		if (allowMirror) {
			bases.push(coords.map(reflectCube));
		}
		for (let b = 0; b < bases.length; b++) {
			for (let step = 0; step < 6; step++) {
				const rotated = bases[b].map(function (c) {
					return rotateCube60(c, step);
				});
				const canon = canonicalizeShape(rotated);
				if (!seen[canon.key]) {
					seen[canon.key] = true;
					result.push(canon.coords);
				}
			}
		}
		return result;
	}

	function getNeighborIds(tileId) {
		const c = tileIdToCube(tileId);
		const out = [];
		for (let i = 0; i < CUBE_DIRECTIONS.length; i++) {
			out.push(cubeToTileId(cubeAdd(c, CUBE_DIRECTIONS[i])));
		}
		return out;
	}

	function getConnectedComponents(tileIds) {
		const sortedIds = tileIds.slice().sort(compareTileIds);
		const idSet = new Set(sortedIds);
		const visited = new Set();
		const components = [];

		for (let i = 0; i < sortedIds.length; i++) {
			const start = sortedIds[i];
			if (visited.has(start)) continue;

			const comp = [];
			const queue = [start];
			visited.add(start);

			while (queue.length > 0) {
				const curr = queue.shift();
				comp.push(curr);
				const neighbors = getNeighborIds(curr);
				for (let n = 0; n < neighbors.length; n++) {
					const nb = neighbors[n];
					if (idSet.has(nb) && !visited.has(nb)) {
						visited.add(nb);
						queue.push(nb);
					}
				}
			}

			comp.sort(compareTileIds);
			components.push(comp);
		}

		return components;
	}

	// Checks if two tiles lie on a straight flat-side hex axis.
	// Returns { aligned, directionIndex, distance, betweenIds }.
	function getLineOfSight(idA, idB) {
		if (idA === idB) {
			return { aligned: false, directionIndex: -1, distance: 0, betweenIds: [] };
		}
		const a = tileIdToCube(idA);
		const b = tileIdToCube(idB);
		const diff = cubeSub(b, a);

		if (diff.q !== 0 && diff.r !== 0 && diff.s !== 0) {
			return { aligned: false, directionIndex: -1, distance: cubeDistance(a, b), betweenIds: [] };
		}

		const dist = cubeDistance(a, b);
		const step = {
			q: diff.q / dist,
			r: diff.r / dist,
			s: diff.s / dist
		};

		let dirIdx = -1;
		for (let i = 0; i < CUBE_DIRECTIONS.length; i++) {
			const d = CUBE_DIRECTIONS[i];
			if (d.q === step.q && d.r === step.r && d.s === step.s) {
				dirIdx = i;
				break;
			}
		}

		const betweenIds = [];
		for (let k = 1; k < dist; k++) {
			betweenIds.push(cubeToTileId(cubeAdd(a, cubeScale(step, k))));
		}

		return {
			aligned: true,
			directionIndex: dirIdx,
			distance: dist,
			betweenIds: betweenIds
		};
	}

	// Exact, deterministic Maximum-Weight Disjoint Set Packing solver.
	// Each candidate: { tokens: string[], score: number, meta?: any }
	// Returns { totalScore: number, chosen: candidate[] }
	function solveMaxWeightDisjointSet(candidates) {
		if (!candidates || candidates.length === 0) {
			return { totalScore: 0, chosen: [] };
		}

		// Canonicalize and deduplicate identical token subsets, keeping highest score
		const bestByKey = Object.create(null);
		for (let i = 0; i < candidates.length; i++) {
			const c = candidates[i];
			if (!c || c.score <= 0 || !c.tokens || c.tokens.length === 0) continue;
			const sortedTokens = c.tokens.slice().sort(compareTileIds);
			const key = sortedTokens.join('|');
			if (!bestByKey[key] || c.score > bestByKey[key].score) {
				bestByKey[key] = {
					tokens: sortedTokens,
					score: c.score,
					key: key,
					meta: c.meta
				};
			}
		}

		const uniqueCandidates = Object.keys(bestByKey).sort().map(function (k) {
			return bestByKey[k];
		});

		if (uniqueCandidates.length === 0) {
			return { totalScore: 0, chosen: [] };
		}

		// Build connected components of candidates sharing at least one token
		const tokenToCandIndices = Object.create(null);
		for (let i = 0; i < uniqueCandidates.length; i++) {
			const toks = uniqueCandidates[i].tokens;
			for (let j = 0; j < toks.length; j++) {
				if (!tokenToCandIndices[toks[j]]) tokenToCandIndices[toks[j]] = [];
				tokenToCandIndices[toks[j]].push(i);
			}
		}

		const visited = new Array(uniqueCandidates.length).fill(false);
		let totalScore = 0;
		const allChosen = [];

		for (let start = 0; start < uniqueCandidates.length; start++) {
			if (visited[start]) continue;

			const compIndices = [];
			const queue = [start];
			visited[start] = true;

			while (queue.length > 0) {
				const idx = queue.shift();
				compIndices.push(idx);
				const toks = uniqueCandidates[idx].tokens;
				for (let j = 0; j < toks.length; j++) {
					const linked = tokenToCandIndices[toks[j]];
					for (let l = 0; l < linked.length; l++) {
						const nextIdx = linked[l];
						if (!visited[nextIdx]) {
							visited[nextIdx] = true;
							queue.push(nextIdx);
						}
					}
				}
			}

			const compCands = compIndices.map(function (idx) {
				return uniqueCandidates[idx];
			});

			const solved = solveComponentPacking(compCands);
			totalScore += solved.totalScore;
			for (let k = 0; k < solved.chosen.length; k++) {
				allChosen.push(solved.chosen[k]);
			}
		}

		allChosen.sort(function (a, b) {
			return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
		});

		return { totalScore: totalScore, chosen: allChosen };
	}

	function solveComponentPacking(compCands) {
		// Deterministic canonical ordering: highest score first, then largest token count, then canonical key
		compCands.sort(function (a, b) {
			if (b.score !== a.score) return b.score - a.score;
			if (b.tokens.length !== a.tokens.length) return b.tokens.length - a.tokens.length;
			return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
		});

		// Map component tokens to sorted indices 0..numTokens-1
		const tokenSet = new Set();
		for (let i = 0; i < compCands.length; i++) {
			for (let j = 0; j < compCands[i].tokens.length; j++) {
				tokenSet.add(compCands[i].tokens[j]);
			}
		}
		const tokenList = Array.from(tokenSet).sort(compareTileIds);
		const tokenIndex = Object.create(null);
		for (let t = 0; t < tokenList.length; t++) {
			tokenIndex[tokenList[t]] = t;
		}
		const numTokens = tokenList.length;

		// Use BigInt masks for safety with any number of tokens
		const candMasks = new Array(compCands.length);
		const candTokenIndices = new Array(compCands.length);
		const candByToken = Array.from({ length: numTokens }, function () { return []; });

		for (let i = 0; i < compCands.length; i++) {
			let mask = 0n;
			const idxs = [];
			for (let j = 0; j < compCands[i].tokens.length; j++) {
				const ti = tokenIndex[compCands[i].tokens[j]];
				mask |= (1n << BigInt(ti));
				idxs.push(ti);
				candByToken[ti].push(i);
			}
			candMasks[i] = mask;
			candTokenIndices[i] = idxs;
		}

		// Precompute per-token max unit score across all candidates in component (fast admissible bound)
		const globalMaxUnit = new Array(numTokens).fill(0);
		for (let i = 0; i < compCands.length; i++) {
			const unit = compCands[i].score / compCands[i].tokens.length;
			const idxs = candTokenIndices[i];
			for (let j = 0; j < idxs.length; j++) {
				if (unit > globalMaxUnit[idxs[j]]) {
					globalMaxUnit[idxs[j]] = unit;
				}
			}
		}

		// Memoization for exact DP when numTokens <= 22 (guarantees instant optimal solution on dense blobs)
		const useMemo = numTokens <= 22;
		const memo = useMemo ? new Map() : null;

		let bestScore = 0;
		let bestSelection = [];
		const currentSelection = [];

		function computeUpperBound(usedMask, blockedMask) {
			const unavailable = usedMask | blockedMask;
			let bound = 0;
			for (let t = 0; t < numTokens; t++) {
				if ((unavailable & (1n << BigInt(t))) === 0n) {
					// Refine upper bound dynamically for unused tokens using only compatible candidates
					let bestUnit = 0;
					const list = candByToken[t];
					for (let k = 0; k < list.length; k++) {
						const ci = list[k];
						if ((candMasks[ci] & unavailable) === 0n) {
							const unit = compCands[ci].score / compCands[ci].tokens.length;
							if (unit > bestUnit) bestUnit = unit;
						}
					}
					bound += bestUnit;
				}
			}
			return Math.floor(bound + 1e-9);
		}

		function search(usedMask, blockedMask, currentScore) {
			if (currentScore > bestScore) {
				bestScore = currentScore;
				bestSelection = currentSelection.slice();
			}

			const unavailable = usedMask | blockedMask;
			const upper = computeUpperBound(usedMask, blockedMask);
			if (currentScore + upper <= bestScore) {
				return;
			}

			if (useMemo) {
				const prev = memo.get(unavailable);
				if (prev !== undefined && prev >= currentScore) {
					return;
				}
				memo.set(unavailable, currentScore);
			}

			// Pick an available token deterministically using Minimum Remaining Values (fewest compatible candidates)
			let chosenToken = -1;
			let chosenCompatible = null;
			let minCount = Infinity;

			for (let t = 0; t < numTokens; t++) {
				if ((unavailable & (1n << BigInt(t))) !== 0n) continue;
				const list = candByToken[t];
				const compat = [];
				for (let k = 0; k < list.length; k++) {
					const ci = list[k];
					if ((candMasks[ci] & unavailable) === 0n) {
						compat.push(ci);
					}
				}
				if (compat.length === 0) {
					// Token cannot be covered by any remaining candidate; mark blocked
					blockedMask |= (1n << BigInt(t));
					continue;
				}
				if (compat.length < minCount) {
					minCount = compat.length;
					chosenToken = t;
					chosenCompatible = compat;
					if (minCount === 1) break;
				}
			}

			if (chosenToken === -1) return;

			// Try each compatible candidate covering chosenToken (already in canonical score-desc order)
			for (let k = 0; k < chosenCompatible.length; k++) {
				const ci = chosenCompatible[k];
				currentSelection.push(compCands[ci]);
				search(usedMask | candMasks[ci], blockedMask, currentScore + compCands[ci].score);
				currentSelection.pop();
			}

			// Also try leaving chosenToken unused (unless a singleton for chosenToken is dominated? No—always safe if not a pure 1-token candidate with no conflicts)
			const hasSingleton = chosenCompatible.some(function (ci) {
				return compCands[ci].tokens.length === 1;
			});
			if (!hasSingleton) {
				search(usedMask, blockedMask | (1n << BigInt(chosenToken)), currentScore);
			}
		}

		search(0n, 0n, 0);

		return {
			totalScore: bestScore,
			chosen: bestSelection
		};
	}

	return {
		CUBE_DIRECTIONS: CUBE_DIRECTIONS,
		parseTileId: parseTileId,
		makeTileId: makeTileId,
		compareTileIds: compareTileIds,
		offsetToCube: offsetToCube,
		cubeToOffset: cubeToOffset,
		tileIdToCube: tileIdToCube,
		cubeToTileId: cubeToTileId,
		cubeKey: cubeKey,
		cubeAdd: cubeAdd,
		cubeSub: cubeSub,
		cubeScale: cubeScale,
		cubeDistance: cubeDistance,
		compareCube: compareCube,
		rotateCube60: rotateCube60,
		reflectCube: reflectCube,
		canonicalizeShape: canonicalizeShape,
		generateShapeOrientations: generateShapeOrientations,
		getNeighborIds: getNeighborIds,
		getConnectedComponents: getConnectedComponents,
		getLineOfSight: getLineOfSight,
		solveMaxWeightDisjointSet: solveMaxWeightDisjointSet
	};
}));
