(function (root, factory) {
	if (typeof module === 'object' && module.exports) {
		module.exports = factory(require('./hex-utils.js'), require('./scoring-cards.js'));
	} else {
		root.CascadiaScoringEngine = factory(root.CascadiaHex, root.CascadiaScoringCards);
	}
}(typeof self !== 'undefined' ? self : this, function (Hex, Cards) {
	'use strict';

	const hasOwn = Object.prototype.hasOwnProperty;

	function lookupClamped(table, count) {
		if (count <= 0) return 0;
		const keys = Object.keys(table).map(Number).sort(function (a, b) { return a - b; });
		const maxKey = keys[keys.length - 1];
		const clamped = count > maxKey ? maxKey : count;
		return table[clamped] || 0;
	}

	function getTokensOfSpecies(placedTokens, species) {
		const ids = [];
		const keys = Object.keys(placedTokens);
		for (let i = 0; i < keys.length; i++) {
			if (placedTokens[keys[i]] === species) {
				ids.push(keys[i]);
			}
		}
		ids.sort(Hex.compareTileIds);
		return ids;
	}

	function tileHasHabitat(placedTiles, tileId, habitatKey) {
		if (!placedTiles || !hasOwn.call(placedTiles, tileId)) return false;
		const tile = placedTiles[tileId];
		return Array.isArray(tile.habitats) && tile.habitats.indexOf(habitatKey) !== -1;
	}

	// Precomputed canonical orientations for Elk shape cards (B, E, F, G)
	const ELK_SHAPES = {
		single: Hex.generateShapeOrientations([{ q: 0, r: 0, s: 0 }], false),
		pair: Hex.generateShapeOrientations([{ q: 0, r: 0, s: 0 }, { q: 1, r: 0, s: -1 }], false),
		triad: Hex.generateShapeOrientations([{ q: 0, r: 0, s: 0 }, { q: 1, r: -1, s: 0 }, { q: 1, r: 0, s: -1 }], false),
		diamond: Hex.generateShapeOrientations([
			{ q: 0, r: 0, s: 0 },
			{ q: 1, r: -1, s: 0 },
			{ q: 1, r: 0, s: -1 },
			{ q: 2, r: -1, s: -1 }
		], false),
		semicircle: Hex.generateShapeOrientations([
			{ q: 1, r: -1, s: 0 },
			{ q: 1, r: 0, s: -1 },
			{ q: 0, r: 1, s: -1 }
		], false)
	};

	const SEMICIRCLE_KEYS = new Set(ELK_SHAPES.semicircle.map(function (coords) {
		return Hex.canonicalizeShape(coords).key;
	}));

	function findShapeMatches(tokenIds, tokenSet, orientations) {
		const seen = new Set();
		const matches = [];
		for (let i = 0; i < tokenIds.length; i++) {
			const anchorCube = Hex.tileIdToCube(tokenIds[i]);
			for (let o = 0; o < orientations.length; o++) {
				const shape = orientations[o];
				const tileIds = [];
				let allPresent = true;
				for (let k = 0; k < shape.length; k++) {
					const tid = Hex.cubeToTileId(Hex.cubeAdd(anchorCube, shape[k]));
					if (!tokenSet.has(tid)) {
						allPresent = false;
						break;
					}
					tileIds.push(tid);
				}
				if (allPresent) {
					tileIds.sort(Hex.compareTileIds);
					const key = tileIds.join('|');
					if (!seen.has(key)) {
						seen.add(key);
						matches.push(tileIds);
					}
				}
			}
		}
		return matches;
	}

	// ===================== BEAR SCORING (A–G) =====================
	function scoreBear(letter, placedTiles, placedTokens) {
		const bearIds = getTokensOfSpecies(placedTokens, 'bear');
		const components = Hex.getConnectedComponents(bearIds);
		const groups = [];
		let totalScore = 0;

		if (letter === 'A') {
			const table = { 1: 4, 2: 11, 3: 19, 4: 27 };
			for (let i = 0; i < components.length; i++) {
				if (components[i].length === 2) {
					groups.push({ tokens: components[i], type: 'pair' });
				}
			}
			totalScore = lookupClamped(table, groups.length);
		} else if (letter === 'B') {
			for (let i = 0; i < components.length; i++) {
				if (components[i].length === 3) {
					groups.push({ tokens: components[i], score: 10 });
					totalScore += 10;
				}
			}
		} else if (letter === 'C') {
			const table = { 1: 2, 2: 5, 3: 8 };
			let has1 = false;
			let has2 = false;
			let has3 = false;
			for (let i = 0; i < components.length; i++) {
				const len = components[i].length;
				if (len >= 1 && len <= 3) {
					const pts = table[len];
					totalScore += pts;
					groups.push({ tokens: components[i], score: pts });
					if (len === 1) has1 = true;
					if (len === 2) has2 = true;
					if (len === 3) has3 = true;
				}
			}
			if (has1 && has2 && has3) {
				totalScore += 3;
			}
		} else if (letter === 'D') {
			const table = { 2: 5, 3: 8, 4: 13 };
			for (let i = 0; i < components.length; i++) {
				const len = components[i].length;
				if (len >= 2 && len <= 4) {
					const pts = table[len];
					totalScore += pts;
					groups.push({ tokens: components[i], score: pts });
				}
			}
		} else if (letter === 'E') {
			for (let i = 0; i < components.length; i++) {
				if (components[i].length !== 1) continue;
				const tid = components[i][0];
				const neighbors = Hex.getNeighborIds(tid);
				let touchesUnoccupied = false;
				for (let n = 0; n < neighbors.length; n++) {
					if (!hasOwn.call(placedTiles, neighbors[n])) {
						touchesUnoccupied = true;
						break;
					}
				}
				if (touchesUnoccupied) {
					totalScore += 3;
					groups.push({ tokens: components[i], score: 3 });
				}
			}
		} else if (letter === 'F') {
			const required = ['elk', 'fox', 'hawk', 'salmon'];
			for (let i = 0; i < components.length; i++) {
				if (components[i].length < 3) continue;
				const compSet = new Set(components[i]);
				const adjSpecies = new Set();
				for (let j = 0; j < components[i].length; j++) {
					const neighbors = Hex.getNeighborIds(components[i][j]);
					for (let n = 0; n < neighbors.length; n++) {
						const nb = neighbors[n];
						if (!compSet.has(nb) && hasOwn.call(placedTokens, nb)) {
							adjSpecies.add(placedTokens[nb]);
						}
					}
				}
				const hasAll = required.every(function (sp) { return adjSpecies.has(sp); });
				if (hasAll) {
					totalScore += 12;
					groups.push({ tokens: components[i], score: 12 });
				}
			}
		} else if (letter === 'G') {
			const table = { 1: 5, 2: 13, 3: 22, 4: 31 };
			for (let i = 0; i < components.length; i++) {
				if (components[i].length !== 2) continue;
				const hasForest = components[i].some(function (tid) {
					return tileHasHabitat(placedTiles, tid, 'forest');
				});
				if (hasForest) {
					groups.push({ tokens: components[i], type: 'forest-pair' });
				}
			}
			totalScore = lookupClamped(table, groups.length);
		} else {
			throw new Error('Unknown Bear card: ' + letter);
		}

		return { totalScore: totalScore, groups: groups };
	}

	// ===================== ELK SCORING (A–G) =====================
	function scoreElk(letter, placedTiles, placedTokens) {
		const elkIds = getTokensOfSpecies(placedTokens, 'elk');
		if (elkIds.length === 0) return { totalScore: 0, groups: [] };
		const elkSet = new Set(elkIds);

		if (letter === 'A') {
			const lineTable = { 1: 2, 2: 5, 3: 9, 4: 13 };
			const candidates = [];
			// Singletons
			for (let i = 0; i < elkIds.length; i++) {
				candidates.push({ tokens: [elkIds[i]], score: lineTable[1] });
				const startCube = Hex.tileIdToCube(elkIds[i]);
				// 3 canonical forward directions: NE (0), E (1), SE (2)
				for (let d = 0; d < 3; d++) {
					const dir = Hex.CUBE_DIRECTIONS[d];
					const line = [elkIds[i]];
					for (let step = 1; step <= 3; step++) {
						const nextId = Hex.cubeToTileId(Hex.cubeAdd(startCube, Hex.cubeScale(dir, step)));
						if (!elkSet.has(nextId)) break;
						line.push(nextId);
						candidates.push({ tokens: line.slice(), score: lineTable[line.length] });
					}
				}
			}
			const solved = Hex.solveMaxWeightDisjointSet(candidates);
			return { totalScore: solved.totalScore, groups: solved.chosen };
		}

		if (letter === 'B') {
			const shapeSpecs = [
				{ orientations: ELK_SHAPES.single, score: 2 },
				{ orientations: ELK_SHAPES.pair, score: 5 },
				{ orientations: ELK_SHAPES.triad, score: 9 },
				{ orientations: ELK_SHAPES.diamond, score: 13 }
			];
			const candidates = [];
			for (let s = 0; s < shapeSpecs.length; s++) {
				const matches = findShapeMatches(elkIds, elkSet, shapeSpecs[s].orientations);
				for (let m = 0; m < matches.length; m++) {
					candidates.push({ tokens: matches[m], score: shapeSpecs[s].score });
				}
			}
			const solved = Hex.solveMaxWeightDisjointSet(candidates);
			return { totalScore: solved.totalScore, groups: solved.chosen };
		}

		if (letter === 'C') {
			const herdTable = { 1: 2, 2: 4, 3: 7, 4: 10, 5: 14, 6: 18, 7: 23, 8: 28 };
			const components = Hex.getConnectedComponents(elkIds);
			let totalScore = 0;
			const groups = [];
			for (let i = 0; i < components.length; i++) {
				const pts = lookupClamped(herdTable, components[i].length);
				totalScore += pts;
				groups.push({ tokens: components[i], score: pts });
			}
			return { totalScore: totalScore, groups: groups };
		}

		if (letter === 'D') {
			const ringTable = { 1: 2, 2: 5, 3: 8, 4: 12, 5: 16, 6: 21 };
			const candidates = [];
			const centerSet = new Set();

			for (let i = 0; i < elkIds.length; i++) {
				candidates.push({ tokens: [elkIds[i]], score: ringTable[1] });
				const neighbors = Hex.getNeighborIds(elkIds[i]);
				for (let n = 0; n < neighbors.length; n++) {
					centerSet.add(neighbors[n]);
				}
			}

			const centers = Array.from(centerSet).sort(Hex.compareTileIds);
			for (let c = 0; c < centers.length; c++) {
				const ring = Hex.getNeighborIds(centers[c]); // clockwise NE, E, SE, SW, W, NW
				for (let start = 0; start < 6; start++) {
					const arc = [];
					for (let len = 1; len <= 6; len++) {
						const tid = ring[(start + len - 1) % 6];
						if (!elkSet.has(tid)) break;
						arc.push(tid);
						if (len >= 2) {
							candidates.push({ tokens: arc.slice(), score: ringTable[len] });
						}
					}
				}
			}

			const solved = Hex.solveMaxWeightDisjointSet(candidates);
			return { totalScore: solved.totalScore, groups: solved.chosen };
		}

		if (letter === 'E') {
			// Isolated connected groups of exact size 3 in semicircular formation (10 pts each)
			const components = Hex.getConnectedComponents(elkIds);
			let totalScore = 0;
			const groups = [];
			for (let i = 0; i < components.length; i++) {
				if (components[i].length !== 3) continue;
				const coords = components[i].map(Hex.tileIdToCube);
				const key = Hex.canonicalizeShape(coords).key;
				if (SEMICIRCLE_KEYS.has(key)) {
					totalScore += 10;
					groups.push({ tokens: components[i], score: 10 });
				}
			}
			return { totalScore: totalScore, groups: groups };
		}

		if (letter === 'F') {
			// Triads of 3 elk: 13 pts minus 1 per adjacent animal token (including other elk)
			const triads = findShapeMatches(elkIds, elkSet, ELK_SHAPES.triad);
			const candidates = [];
			for (let t = 0; t < triads.length; t++) {
				const triad = triads[t];
				const triadSet = new Set(triad);
				const adjAnimals = new Set();
				for (let j = 0; j < triad.length; j++) {
					const neighbors = Hex.getNeighborIds(triad[j]);
					for (let n = 0; n < neighbors.length; n++) {
						const nb = neighbors[n];
						if (!triadSet.has(nb) && hasOwn.call(placedTokens, nb)) {
							adjAnimals.add(nb);
						}
					}
				}
				const pts = Math.max(0, 13 - adjAnimals.size);
				if (pts > 0) {
					candidates.push({ tokens: triad, score: pts });
				}
			}
			const solved = Hex.solveMaxWeightDisjointSet(candidates);
			return { totalScore: solved.totalScore, groups: solved.chosen };
		}

		if (letter === 'G') {
			// Pair (6), Triad (11), Diamond (16) requiring at least one Prairie ('desert') tile
			const shapeSpecs = [
				{ orientations: ELK_SHAPES.pair, score: 6 },
				{ orientations: ELK_SHAPES.triad, score: 11 },
				{ orientations: ELK_SHAPES.diamond, score: 16 }
			];
			const candidates = [];
			for (let s = 0; s < shapeSpecs.length; s++) {
				const matches = findShapeMatches(elkIds, elkSet, shapeSpecs[s].orientations);
				for (let m = 0; m < matches.length; m++) {
					const hasPrairie = matches[m].some(function (tid) {
						return tileHasHabitat(placedTiles, tid, 'desert');
					});
					if (hasPrairie) {
						candidates.push({ tokens: matches[m], score: shapeSpecs[s].score });
					}
				}
			}
			const solved = Hex.solveMaxWeightDisjointSet(candidates);
			return { totalScore: solved.totalScore, groups: solved.chosen };
		}

		throw new Error('Unknown Elk card: ' + letter);
	}

	// ===================== FOX SCORING (A–G) =====================
	function scoreFox(letter, placedTiles, placedTokens) {
		const foxIds = getTokensOfSpecies(placedTokens, 'fox');
		let totalScore = 0;
		const groups = [];

		if (letter === 'A') {
			for (let i = 0; i < foxIds.length; i++) {
				const species = new Set();
				const neighbors = Hex.getNeighborIds(foxIds[i]);
				for (let n = 0; n < neighbors.length; n++) {
					const nb = neighbors[n];
					if (hasOwn.call(placedTokens, nb)) {
						species.add(placedTokens[nb]);
					}
				}
				const pts = species.size;
				totalScore += pts;
				if (pts > 0) groups.push({ tokens: [foxIds[i]], score: pts });
			}
		} else if (letter === 'B') {
			const table = { 1: 3, 2: 5, 3: 7 };
			for (let i = 0; i < foxIds.length; i++) {
				const counts = Object.create(null);
				const neighbors = Hex.getNeighborIds(foxIds[i]);
				for (let n = 0; n < neighbors.length; n++) {
					const nb = neighbors[n];
					if (hasOwn.call(placedTokens, nb) && placedTokens[nb] !== 'fox') {
						const sp = placedTokens[nb];
						counts[sp] = (counts[sp] || 0) + 1;
					}
				}
				let pairTypes = 0;
				const speciesList = Object.keys(counts);
				for (let s = 0; s < speciesList.length; s++) {
					if (counts[speciesList[s]] >= 2) pairTypes++;
				}
				const pts = lookupClamped(table, pairTypes);
				totalScore += pts;
				if (pts > 0) groups.push({ tokens: [foxIds[i]], score: pts });
			}
		} else if (letter === 'C') {
			for (let i = 0; i < foxIds.length; i++) {
				const counts = Object.create(null);
				let maxCount = 0;
				const neighbors = Hex.getNeighborIds(foxIds[i]);
				for (let n = 0; n < neighbors.length; n++) {
					const nb = neighbors[n];
					if (hasOwn.call(placedTokens, nb) && placedTokens[nb] !== 'fox') {
						const sp = placedTokens[nb];
						counts[sp] = (counts[sp] || 0) + 1;
						if (counts[sp] > maxCount) maxCount = counts[sp];
					}
				}
				totalScore += maxCount;
				if (maxCount > 0) groups.push({ tokens: [foxIds[i]], score: maxCount });
			}
		} else if (letter === 'D') {
			const table = { 1: 5, 2: 7, 3: 9, 4: 11 };
			const components = Hex.getConnectedComponents(foxIds);
			for (let i = 0; i < components.length; i++) {
				if (components[i].length !== 2) continue;
				const pairSet = new Set(components[i]);
				const surrounding = new Set();
				for (let j = 0; j < components[i].length; j++) {
					const neighbors = Hex.getNeighborIds(components[i][j]);
					for (let n = 0; n < neighbors.length; n++) {
						if (!pairSet.has(neighbors[n])) {
							surrounding.add(neighbors[n]);
						}
					}
				}
				const counts = Object.create(null);
				surrounding.forEach(function (nb) {
					if (hasOwn.call(placedTokens, nb) && placedTokens[nb] !== 'fox') {
						const sp = placedTokens[nb];
						counts[sp] = (counts[sp] || 0) + 1;
					}
				});
				let pairTypes = 0;
				const speciesList = Object.keys(counts);
				for (let s = 0; s < speciesList.length; s++) {
					if (counts[speciesList[s]] >= 2) pairTypes++;
				}
				const pts = lookupClamped(table, pairTypes);
				totalScore += pts;
				if (pts > 0) groups.push({ tokens: components[i], score: pts });
			}
		} else if (letter === 'E') {
			for (let i = 0; i < foxIds.length; i++) {
				const neighbors = Hex.getNeighborIds(foxIds[i]);
				let adjCount = 0;
				for (let n = 0; n < neighbors.length; n++) {
					if (hasOwn.call(placedTokens, neighbors[n])) adjCount++;
				}
				let pts = 0;
				if (adjCount === 6) pts = 4;
				else if (adjCount >= 4) pts = 2;
				totalScore += pts;
				if (pts > 0) groups.push({ tokens: [foxIds[i]], score: pts });
			}
		} else if (letter === 'F') {
			for (let i = 0; i < foxIds.length; i++) {
				const species = new Set();
				const neighbors = Hex.getNeighborIds(foxIds[i]);
				for (let n = 0; n < neighbors.length; n++) {
					const nb = neighbors[n];
					if (hasOwn.call(placedTokens, nb)) {
						species.add(placedTokens[nb]);
					}
				}
				if (species.size === 2) {
					totalScore += 3;
					groups.push({ tokens: [foxIds[i]], score: 3 });
				}
			}
		} else if (letter === 'G') {
			for (let i = 0; i < foxIds.length; i++) {
				const habitats = new Set();
				const neighbors = Hex.getNeighborIds(foxIds[i]);
				for (let n = 0; n < neighbors.length; n++) {
					const nb = neighbors[n];
					if (placedTiles && hasOwn.call(placedTiles, nb)) {
						const hList = placedTiles[nb].habitats || [];
						for (let h = 0; h < hList.length; h++) {
							habitats.add(hList[h]);
						}
					}
				}
				const pts = habitats.size;
				totalScore += pts;
				if (pts > 0) groups.push({ tokens: [foxIds[i]], score: pts });
			}
		} else {
			throw new Error('Unknown Fox card: ' + letter);
		}

		return { totalScore: totalScore, groups: groups };
	}

	// ===================== HAWK SCORING (A–G) =====================
	function getHawkLineOfSightEdges(hawkIds, placedTokens) {
		const edges = [];
		for (let i = 0; i < hawkIds.length; i++) {
			for (let j = i + 1; j < hawkIds.length; j++) {
				const los = Hex.getLineOfSight(hawkIds[i], hawkIds[j]);
				if (!los.aligned || los.distance < 2) continue;
				const blocked = los.betweenIds.some(function (tid) {
					return hasOwn.call(placedTokens, tid) && placedTokens[tid] === 'hawk';
				});
				if (!blocked) {
					edges.push({
						a: hawkIds[i],
						b: hawkIds[j],
						betweenIds: los.betweenIds,
						distance: los.distance
					});
				}
			}
		}
		return edges;
	}

	function isIsolatedHawk(hawkId, placedTokens) {
		const neighbors = Hex.getNeighborIds(hawkId);
		for (let n = 0; n < neighbors.length; n++) {
			if (hasOwn.call(placedTokens, neighbors[n]) && placedTokens[neighbors[n]] === 'hawk') {
				return false;
			}
		}
		return true;
	}

	function scoreHawk(letter, placedTiles, placedTokens) {
		const hawkIds = getTokensOfSpecies(placedTokens, 'hawk');
		if (hawkIds.length === 0) return { totalScore: 0, groups: [] };

		if (letter === 'A') {
			const table = { 1: 2, 2: 5, 3: 8, 4: 11, 5: 14, 6: 18, 7: 22, 8: 26 };
			const isolated = hawkIds.filter(function (h) { return isIsolatedHawk(h, placedTokens); });
			return {
				totalScore: lookupClamped(table, isolated.length),
				groups: isolated.map(function (h) { return { tokens: [h] }; })
			};
		}

		const edges = getHawkLineOfSightEdges(hawkIds, placedTokens);

		if (letter === 'B') {
			const table = { 1: 2, 2: 5, 3: 9, 4: 12, 5: 16, 6: 20, 7: 24, 8: 28 };
			const hasLoS = new Set();
			for (let i = 0; i < edges.length; i++) {
				hasLoS.add(edges[i].a);
				hasLoS.add(edges[i].b);
			}
			const qualifying = hawkIds.filter(function (h) {
				return isIsolatedHawk(h, placedTokens) && hasLoS.has(h);
			});
			return {
				totalScore: lookupClamped(table, qualifying.length),
				groups: qualifying.map(function (h) { return { tokens: [h] }; })
			};
		}

		if (letter === 'C') {
			return {
				totalScore: edges.length * 3,
				groups: edges.map(function (e) { return { tokens: [e.a, e.b], score: 3 }; })
			};
		}

		if (letter === 'D') {
			const table = { 1: 4, 2: 7, 3: 9 };
			const candidates = [];
			for (let i = 0; i < edges.length; i++) {
				const e = edges[i];
				const betweenSpecies = new Set();
				for (let k = 0; k < e.betweenIds.length; k++) {
					const tid = e.betweenIds[k];
					if (hasOwn.call(placedTokens, tid)) {
						betweenSpecies.add(placedTokens[tid]);
					}
				}
				const pts = lookupClamped(table, betweenSpecies.size);
				if (pts > 0) {
					candidates.push({ tokens: [e.a, e.b], score: pts });
				}
			}
			const solved = Hex.solveMaxWeightDisjointSet(candidates);
			return { totalScore: solved.totalScore, groups: solved.chosen };
		}

		if (letter === 'E') {
			const degree = Object.create(null);
			for (let i = 0; i < edges.length; i++) {
				degree[edges[i].a] = (degree[edges[i].a] || 0) + 1;
				degree[edges[i].b] = (degree[edges[i].b] || 0) + 1;
			}
			const exclusivePairs = [];
			for (let i = 0; i < edges.length; i++) {
				const e = edges[i];
				if (degree[e.a] === 1 && degree[e.b] === 1) {
					exclusivePairs.push({ tokens: [e.a, e.b], score: 7 });
				}
			}
			return {
				totalScore: exclusivePairs.length * 7,
				groups: exclusivePairs
			};
		}

		if (letter === 'F') {
			const table = { 1: 2, 2: 5, 3: 8, 4: 11, 5: 14, 6: 18, 7: 22, 8: 26 };
			const foxIds = getTokensOfSpecies(placedTokens, 'fox');
			const qualifying = [];
			for (let i = 0; i < hawkIds.length; i++) {
				const h = hawkIds[i];
				let seesFox = false;
				for (let j = 0; j < foxIds.length; j++) {
					const los = Hex.getLineOfSight(h, foxIds[j]);
					if (!los.aligned || los.distance < 2) continue;
					// Adjacent fox immediately along the ray blocks sight to foxes behind it
					const firstTile = los.betweenIds[0];
					if (hasOwn.call(placedTokens, firstTile) && placedTokens[firstTile] === 'fox') {
						continue;
					}
					// Any hawk strictly between blocks line of sight
					const blockedByHawk = los.betweenIds.some(function (tid) {
						return hasOwn.call(placedTokens, tid) && placedTokens[tid] === 'hawk';
					});
					if (!blockedByHawk) {
						seesFox = true;
						break;
					}
				}
				if (seesFox) qualifying.push(h);
			}
			return {
				totalScore: lookupClamped(table, qualifying.length),
				groups: qualifying.map(function (h) { return { tokens: [h] }; })
			};
		}

		if (letter === 'G') {
			const table = { 1: 5, 2: 11, 3: 18, 4: 26 };
			const candidates = [];
			for (let i = 0; i < edges.length; i++) {
				const e = edges[i];
				const betweenHabitats = new Set();
				for (let k = 0; k < e.betweenIds.length; k++) {
					const tid = e.betweenIds[k];
					if (placedTiles && hasOwn.call(placedTiles, tid)) {
						const hList = placedTiles[tid].habitats || [];
						for (let h = 0; h < hList.length; h++) {
							betweenHabitats.add(hList[h]);
						}
					}
				}
				if (betweenHabitats.size >= 3) {
					candidates.push({ tokens: [e.a, e.b], score: 1 });
				}
			}
			const solved = Hex.solveMaxWeightDisjointSet(candidates);
			return {
				totalScore: lookupClamped(table, solved.totalScore),
				groups: solved.chosen
			};
		}

		throw new Error('Unknown Hawk card: ' + letter);
	}

	// ===================== SALMON SCORING (A–G) =====================
	function getValidSalmonRuns(salmonIds) {
		const components = Hex.getConnectedComponents(salmonIds);
		const validRuns = [];
		for (let i = 0; i < components.length; i++) {
			const comp = components[i];
			const compSet = new Set(comp);
			let valid = true;
			for (let j = 0; j < comp.length; j++) {
				const neighbors = Hex.getNeighborIds(comp[j]);
				let deg = 0;
				for (let n = 0; n < neighbors.length; n++) {
					if (compSet.has(neighbors[n])) deg++;
				}
				if (deg > 2) {
					valid = false;
					break;
				}
			}
			if (valid) validRuns.push(comp);
		}
		return validRuns;
	}

	function extractRunStepDirections(run) {
		if (run.length <= 1) return [];
		const runSet = new Set(run);
		const adj = Object.create(null);
		const endpoints = [];

		for (let i = 0; i < run.length; i++) {
			const id = run[i];
			const neighbors = Hex.getNeighborIds(id);
			const linked = [];
			for (let d = 0; d < neighbors.length; d++) {
				if (runSet.has(neighbors[d])) {
					linked.push({ id: neighbors[d], dir: d });
				}
			}
			adj[id] = linked;
			if (linked.length === 1) endpoints.push(id);
		}

		// Must be an open path (not a closed cycle/triangle) for directional pattern checks
		if (endpoints.length !== 2) return null;

		const dirs = [];
		let prev = null;
		let curr = endpoints[0];
		while (true) {
			const nextEdge = adj[curr].find(function (e) { return e.id !== prev; });
			if (!nextEdge) break;
			dirs.push(nextEdge.dir);
			prev = curr;
			curr = nextEdge.id;
		}
		return dirs;
	}

	function isValidZigZagRun(run) {
		if (run.length <= 2) return true;
		const dirs = extractRunStepDirections(run);
		if (!dirs || dirs.length < 2) return false;
		const d0 = dirs[0];
		const d1 = dirs[1];
		const diff = (d1 - d0 + 6) % 6;
		// Two directions separated by exactly 60 degrees produce a true non-self-touching zig-zag
		if (diff !== 1 && diff !== 5) return false;
		for (let i = 2; i < dirs.length; i++) {
			if (dirs[i] !== dirs[i % 2]) return false;
		}
		return true;
	}

	function isValidStraightRun(run) {
		if (run.length <= 2) return true;
		const dirs = extractRunStepDirections(run);
		if (!dirs || dirs.length < 2) return false;
		const d0 = dirs[0];
		for (let i = 1; i < dirs.length; i++) {
			if (dirs[i] !== d0) return false;
		}
		return true;
	}

	function scoreSalmon(letter, placedTiles, placedTokens) {
		const salmonIds = getTokensOfSpecies(placedTokens, 'salmon');
		const runs = getValidSalmonRuns(salmonIds);
		let totalScore = 0;
		const groups = [];

		if (letter === 'A') {
			const table = { 1: 2, 2: 4, 3: 7, 4: 11, 5: 15, 6: 20, 7: 26 };
			for (let i = 0; i < runs.length; i++) {
				const pts = lookupClamped(table, runs[i].length);
				totalScore += pts;
				groups.push({ tokens: runs[i], score: pts });
			}
		} else if (letter === 'B') {
			const table = { 1: 2, 2: 4, 3: 9, 4: 11, 5: 17 };
			for (let i = 0; i < runs.length; i++) {
				const pts = lookupClamped(table, runs[i].length);
				totalScore += pts;
				groups.push({ tokens: runs[i], score: pts });
			}
		} else if (letter === 'C') {
			const table = { 3: 10, 4: 12, 5: 15 };
			for (let i = 0; i < runs.length; i++) {
				if (runs[i].length >= 3) {
					const pts = lookupClamped(table, runs[i].length);
					totalScore += pts;
					groups.push({ tokens: runs[i], score: pts });
				}
			}
		} else if (letter === 'D') {
			for (let i = 0; i < runs.length; i++) {
				const run = runs[i];
				if (run.length < 3) continue;
				const runSet = new Set(run);
				const adjAnimals = new Set();
				for (let j = 0; j < run.length; j++) {
					const neighbors = Hex.getNeighborIds(run[j]);
					for (let n = 0; n < neighbors.length; n++) {
						const nb = neighbors[n];
						if (!runSet.has(nb) && hasOwn.call(placedTokens, nb)) {
							adjAnimals.add(nb);
						}
					}
				}
				const pts = run.length + adjAnimals.size;
				totalScore += pts;
				groups.push({ tokens: run, score: pts });
			}
		} else if (letter === 'E') {
			const table = { 1: 2, 2: 5, 3: 9, 4: 14, 5: 20, 6: 26 };
			for (let i = 0; i < runs.length; i++) {
				if (isValidZigZagRun(runs[i])) {
					const pts = lookupClamped(table, runs[i].length);
					totalScore += pts;
					groups.push({ tokens: runs[i], score: pts });
				}
			}
		} else if (letter === 'F') {
			const table = { 1: 2, 2: 5, 3: 9, 4: 14, 5: 19, 6: 25, 7: 32 };
			for (let i = 0; i < runs.length; i++) {
				if (isValidStraightRun(runs[i])) {
					const pts = lookupClamped(table, runs[i].length);
					totalScore += pts;
					groups.push({ tokens: runs[i], score: pts });
				}
			}
		} else if (letter === 'G') {
			const table = { 1: 1, 2: 3, 3: 6, 4: 10, 5: 15 };
			for (let i = 0; i < runs.length; i++) {
				const run = runs[i];
				const base = lookupClamped(table, run.length);
				let riverTiles = 0;
				for (let j = 0; j < run.length; j++) {
					if (tileHasHabitat(placedTiles, run[j], 'lake')) {
						riverTiles++;
					}
				}
				const pts = base + riverTiles;
				totalScore += pts;
				groups.push({ tokens: run, score: pts });
			}
		} else {
			throw new Error('Unknown Salmon card: ' + letter);
		}

		return { totalScore: totalScore, groups: groups };
	}

	function scoreWildlife(animal, letter, boardState) {
		const a = String(animal || '').toLowerCase();
		const l = String(letter || 'A').toUpperCase();
		const placedTiles = (boardState && boardState.placedTiles) || {};
		const placedTokens = (boardState && boardState.placedTokens) || {};

		if (a === 'bear') return scoreBear(l, placedTiles, placedTokens);
		if (a === 'elk') return scoreElk(l, placedTiles, placedTokens);
		if (a === 'fox') return scoreFox(l, placedTiles, placedTokens);
		if (a === 'hawk') return scoreHawk(l, placedTiles, placedTokens);
		if (a === 'salmon') return scoreSalmon(l, placedTiles, placedTokens);

		throw new Error('Unknown wildlife species: ' + animal);
	}

	function scoreAllWildlife(selectedCards, boardState) {
		const animals = Cards ? Cards.ANIMALS : ['bear', 'elk', 'fox', 'hawk', 'salmon'];
		const result = {};
		for (let i = 0; i < animals.length; i++) {
			const animal = animals[i];
			const letter = (selectedCards && selectedCards[animal]) || 'A';
			result[animal] = scoreWildlife(animal, letter, boardState);
		}
		return result;
	}

	return {
		scoreWildlife: scoreWildlife,
		scoreAllWildlife: scoreAllWildlife,
		getValidSalmonRuns: getValidSalmonRuns,
		isValidZigZagRun: isValidZigZagRun,
		isValidStraightRun: isValidStraightRun,
		getHawkLineOfSightEdges: getHawkLineOfSightEdges
	};
}));
