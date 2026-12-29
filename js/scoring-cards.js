(function (root, factory) {
	if (typeof module === 'object' && module.exports) {
		module.exports = factory();
	} else {
		root.CascadiaScoringCards = factory();
	}
}(typeof self !== 'undefined' ? self : this, function () {
	'use strict';

	const ANIMALS = ['bear', 'elk', 'fox', 'hawk', 'salmon'];
	const CARD_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

	const ANIMAL_META = {
		bear: {
			name: 'Bear',
			fullNamePrefix: 'GRIZZLY',
			fullNameMain: 'BEAR',
			color: '#5a351e',
			lightColor: '#c9b3a2',
			accentColor: '#3d2211'
		},
		elk: {
			name: 'Elk',
			fullNamePrefix: 'ROOSEVELT',
			fullNameMain: 'ELK',
			color: '#a88c4a',
			lightColor: '#ddd1b3',
			accentColor: '#7a6330'
		},
		fox: {
			name: 'Fox',
			fullNamePrefix: 'RED',
			fullNameMain: 'FOX',
			color: '#e56a17',
			lightColor: '#f3c19e',
			accentColor: '#b34b08'
		},
		hawk: {
			name: 'Hawk',
			fullNamePrefix: 'RED TAILED',
			fullNameMain: 'HAWK',
			color: '#469fd4',
			lightColor: '#b7daf0',
			accentColor: '#25709e'
		},
		salmon: {
			name: 'Salmon',
			fullNamePrefix: 'CHINOOK',
			fullNameMain: 'SALMON',
			color: '#d42958',
			lightColor: '#efb5c5',
			accentColor: '#9c173c'
		}
	};

	// Maps internal codebase habitat keys (from data.js) to official Cascadia display names
	const HABITAT_META = {
		mountain: { name: 'Mountain', color: '#8f969e' },
		forest: { name: 'Forest', color: '#3b6e38' },
		desert: { name: 'Prairie', color: '#d8b648' },
		swamp: { name: 'Wetland', color: '#6ba08a' },
		lake: { name: 'River', color: '#3c8dc4' }
	};

	const SCORING_CARDS = {
		bear: {
			A: {
				animal: 'bear',
				letter: 'A',
				set: 'base',
				subtitle: 'Mating Pairs',
				useStaticImage: true,
				ruleText: 'Scores per pair of BEARS with no other BEARS next to it',
				tableHeader: ['PAIRS', 'POINTS'],
				scoringTable: [
					{ label: '1', points: 4 },
					{ label: '2', points: 11 },
					{ label: '3', points: 19 },
					{ label: '4+', points: 27 }
				],
				diagramType: 'bear-A'
			},
			B: {
				animal: 'bear',
				letter: 'B',
				set: 'base',
				subtitle: 'Mother & Cubs',
				useStaticImage: false,
				ruleText: 'Scores 10 points for each group of exactly 3 BEARS (no other BEARS adjacent)',
				tableHeader: ['GROUP', 'POINTS'],
				scoringTable: [
					{ label: '3 Bears', points: 10 }
				],
				diagramType: 'bear-B'
			},
			C: {
				animal: 'bear',
				letter: 'C',
				set: 'base',
				subtitle: 'Bear Families',
				useStaticImage: false,
				ruleText: 'Scores per isolated group of 1–3 BEARS; +3 bonus if you have one of each size',
				tableHeader: ['SIZE', 'POINTS'],
				scoringTable: [
					{ label: '1', points: 2 },
					{ label: '2', points: 5 },
					{ label: '3', points: 8 },
					{ label: '1+2+3', points: '+3' }
				],
				diagramType: 'bear-C'
			},
			D: {
				animal: 'bear',
				letter: 'D',
				set: 'base',
				subtitle: 'Bear Communities',
				useStaticImage: false,
				ruleText: 'Scores per isolated group of 2, 3, or 4 BEARS (no other BEARS adjacent)',
				tableHeader: ['SIZE', 'POINTS'],
				scoringTable: [
					{ label: '2', points: 5 },
					{ label: '3', points: 8 },
					{ label: '4', points: 13 }
				],
				diagramType: 'bear-D'
			},
			E: {
				animal: 'bear',
				letter: 'E',
				set: 'landmarks',
				subtitle: 'Edge Foragers',
				useStaticImage: false,
				ruleText: 'Scores 3 points for each solitary BEAR next to at least one unoccupied space',
				tableHeader: ['EACH', 'POINTS'],
				scoringTable: [
					{ label: '1 Bear', points: 3 }
				],
				diagramType: 'bear-E'
			},
			F: {
				animal: 'bear',
				letter: 'F',
				set: 'landmarks',
				subtitle: 'Wilderness Gathering',
				useStaticImage: false,
				ruleText: 'Scores 12 points per group of 3+ BEARS touching all 4 other wildlife types',
				tableHeader: ['3+ GROUP', 'POINTS'],
				scoringTable: [
					{ label: 'All 4', points: 12 }
				],
				diagramType: 'bear-F'
			},
			G: {
				animal: 'bear',
				letter: 'G',
				set: 'landmarks',
				subtitle: 'Forest Pairs',
				useStaticImage: false,
				ruleText: 'Scores per isolated pair of BEARS where at least one tile has FOREST',
				tableHeader: ['PAIRS', 'POINTS'],
				scoringTable: [
					{ label: '1', points: 5 },
					{ label: '2', points: 13 },
					{ label: '3', points: 22 },
					{ label: '4+', points: 31 }
				],
				diagramType: 'bear-G'
			}
		},

		elk: {
			A: {
				animal: 'elk',
				letter: 'A',
				set: 'base',
				subtitle: 'Straight Lines',
				useStaticImage: true,
				ruleText: 'Scores per straight line of ELK (each ELK may only score for a single line)',
				scoringTable: [
					{ label: '1', points: 2 },
					{ label: '2', points: 5 },
					{ label: '3', points: 9 },
					{ label: '4', points: 13 }
				],
				diagramType: 'elk-A'
			},
			B: {
				animal: 'elk',
				letter: 'B',
				set: 'base',
				subtitle: 'Herd Formations',
				useStaticImage: false,
				ruleText: 'Scores per exact ELK shape (any rotation; each ELK scores in only one group)',
				scoringTable: [
					{ label: '1', points: 2 },
					{ label: '2', points: 5 },
					{ label: '3', points: 9 },
					{ label: '4', points: 13 }
				],
				diagramType: 'elk-B'
			},
			C: {
				animal: 'elk',
				letter: 'C',
				set: 'base',
				subtitle: 'Contiguous Herds',
				useStaticImage: false,
				ruleText: 'Scores per contiguous group of ELK of any shape based on herd size',
				scoringTable: [
					{ label: '1', points: 2 },
					{ label: '2', points: 4 },
					{ label: '3', points: 7 },
					{ label: '4', points: 10 },
					{ label: '5', points: 14 },
					{ label: '6', points: 18 },
					{ label: '7', points: 23 },
					{ label: '8+', points: 28 }
				],
				diagramType: 'elk-C'
			},
			D: {
				animal: 'elk',
				letter: 'D',
				set: 'base',
				subtitle: 'Circular Rings',
				useStaticImage: false,
				ruleText: 'Scores per circular ring formation of ELK (any rotation; each ELK scores once)',
				scoringTable: [
					{ label: '1', points: 2 },
					{ label: '2', points: 5 },
					{ label: '3', points: 8 },
					{ label: '4', points: 12 },
					{ label: '5', points: 16 },
					{ label: '6', points: 21 }
				],
				diagramType: 'elk-D'
			},
			E: {
				animal: 'elk',
				letter: 'E',
				set: 'landmarks',
				subtitle: 'Semicircles',
				useStaticImage: false,
				ruleText: 'Scores 10 points per isolated group of 3 ELK in exact semicircle (any rotation)',
				tableHeader: ['3-ARC', 'POINTS'],
				scoringTable: [
					{ label: '3 Elk', points: 10 }
				],
				diagramType: 'elk-E'
			},
			F: {
				animal: 'elk',
				letter: 'F',
				set: 'landmarks',
				subtitle: 'Secluded Triads',
				useStaticImage: false,
				ruleText: 'Scores 13 per ELK triangle minus 1 per adjacent animal (incl. other ELK)',
				tableHeader: ['TRIAD', 'POINTS'],
				scoringTable: [
					{ label: 'Base', points: 13 },
					{ label: 'Adj.', points: '-1' }
				],
				diagramType: 'elk-F'
			},
			G: {
				animal: 'elk',
				letter: 'G',
				set: 'landmarks',
				subtitle: 'Prairie Herds',
				useStaticImage: false,
				ruleText: 'Scores per ELK shape (pair, triad, diamond) with at least one PRAIRIE tile',
				scoringTable: [
					{ label: '2', points: 6 },
					{ label: '3', points: 11 },
					{ label: '4', points: 16 }
				],
				diagramType: 'elk-G'
			}
		},

		fox: {
			A: {
				animal: 'fox',
				letter: 'A',
				set: 'base',
				subtitle: 'Nearby Variety',
				useStaticImage: true,
				ruleText: 'Scores for each FOX, number of unique adjacent animals (FOXES count)',
				scoringTable: [
					{ label: '1', points: 1 },
					{ label: '2', points: 2 },
					{ label: '3', points: 3 },
					{ label: '4', points: 4 },
					{ label: '5', points: 5 }
				],
				diagramType: 'fox-A'
			},
			B: {
				animal: 'fox',
				letter: 'B',
				set: 'base',
				subtitle: 'Adjacent Pairs',
				useStaticImage: false,
				ruleText: 'Scores per FOX for unique adjacent pairs of other animals (no FOXES)',
				scoringTable: [
					{ label: '1 pair', points: 3 },
					{ label: '2 pairs', points: 5 },
					{ label: '3 pairs', points: 7 }
				],
				diagramType: 'fox-B'
			},
			C: {
				animal: 'fox',
				letter: 'C',
				set: 'base',
				subtitle: 'Most Abundant Neighbor',
				useStaticImage: false,
				ruleText: 'Scores per FOX for count of the single most numerous adjacent non-FOX species',
				scoringTable: [
					{ label: '1', points: 1 },
					{ label: '2', points: 2 },
					{ label: '3', points: 3 },
					{ label: '4', points: 4 },
					{ label: '5', points: 5 },
					{ label: '6', points: 6 }
				],
				diagramType: 'fox-C'
			},
			D: {
				animal: 'fox',
				letter: 'D',
				set: 'base',
				subtitle: 'Fox Pairs',
				useStaticImage: false,
				ruleText: 'Scores per isolated pair of FOXES for unique adjacent pairs of other animals',
				scoringTable: [
					{ label: '1 pair', points: 5 },
					{ label: '2 pairs', points: 7 },
					{ label: '3 pairs', points: 9 },
					{ label: '4 pairs', points: 11 }
				],
				diagramType: 'fox-D'
			},
			E: {
				animal: 'fox',
				letter: 'E',
				set: 'landmarks',
				subtitle: 'Crowded Den',
				useStaticImage: false,
				ruleText: 'Scores per FOX based on total adjacent animals (any type, including FOXES)',
				scoringTable: [
					{ label: '4–5', points: 2 },
					{ label: '6', points: 4 }
				],
				diagramType: 'fox-E'
			},
			F: {
				animal: 'fox',
				letter: 'F',
				set: 'landmarks',
				subtitle: 'Selective Company',
				useStaticImage: false,
				ruleText: 'Scores 3 points for each FOX adjacent to exactly 2 unique animal types',
				scoringTable: [
					{ label: 'Exact 2', points: 3 }
				],
				diagramType: 'fox-F'
			},
			G: {
				animal: 'fox',
				letter: 'G',
				set: 'landmarks',
				subtitle: 'Habitat Borders',
				useStaticImage: false,
				ruleText: 'Scores per FOX for unique habitat types on directly adjacent tiles (not own tile)',
				scoringTable: [
					{ label: '1', points: 1 },
					{ label: '2', points: 2 },
					{ label: '3', points: 3 },
					{ label: '4', points: 4 },
					{ label: '5', points: 5 }
				],
				diagramType: 'fox-G'
			}
		},

		hawk: {
			A: {
				animal: 'hawk',
				letter: 'A',
				set: 'base',
				subtitle: 'Solitary Hawks',
				useStaticImage: true,
				ruleText: 'Scores for each HAWK that is not adjacent to any other HAWK',
				scoringTable: [
					{ label: '1', points: 2 },
					{ label: '2', points: 5 },
					{ label: '3', points: 8 },
					{ label: '4', points: 11 },
					{ label: '5', points: 14 },
					{ label: '6', points: 18 },
					{ label: '7', points: 22 },
					{ label: '8+', points: 26 }
				],
				diagramType: 'hawk-A'
			},
			B: {
				animal: 'hawk',
				letter: 'B',
				set: 'base',
				subtitle: 'Isolated Sightlines',
				useStaticImage: false,
				ruleText: 'Scores for non-adjacent HAWKS that have line of sight to another HAWK',
				scoringTable: [
					{ label: '1', points: 2 },
					{ label: '2', points: 5 },
					{ label: '3', points: 9 },
					{ label: '4', points: 12 },
					{ label: '5', points: 16 },
					{ label: '6', points: 20 },
					{ label: '7', points: 24 },
					{ label: '8+', points: 28 }
				],
				diagramType: 'hawk-B'
			},
			C: {
				animal: 'hawk',
				letter: 'C',
				set: 'base',
				subtitle: 'Line of Sight Network',
				useStaticImage: false,
				ruleText: 'Scores 3 points for each unobstructed line of sight between two HAWKS',
				scoringTable: [
					{ label: 'Per LoS', points: 3 }
				],
				diagramType: 'hawk-C'
			},
			D: {
				animal: 'hawk',
				letter: 'D',
				set: 'base',
				subtitle: 'Hunting Grounds',
				useStaticImage: false,
				ruleText: 'Scores disjoint HAWK pairs by unique wildlife types strictly between them',
				scoringTable: [
					{ label: '1 type', points: 4 },
					{ label: '2 types', points: 7 },
					{ label: '3+ types', points: 9 }
				],
				diagramType: 'hawk-D'
			},
			E: {
				animal: 'hawk',
				letter: 'E',
				set: 'landmarks',
				subtitle: 'Exclusive Pairs',
				useStaticImage: false,
				ruleText: 'Scores 7 per HAWK pair in LoS where neither sees any other HAWK',
				scoringTable: [
					{ label: 'Pair', points: 7 }
				],
				diagramType: 'hawk-E'
			},
			F: {
				animal: 'hawk',
				letter: 'F',
				set: 'landmarks',
				subtitle: 'Fox Watchers',
				useStaticImage: false,
				ruleText: 'Scores per HAWK with line of sight (non-adjacent) to at least one FOX',
				scoringTable: [
					{ label: '1', points: 2 },
					{ label: '2', points: 5 },
					{ label: '3', points: 8 },
					{ label: '4', points: 11 },
					{ label: '5', points: 14 },
					{ label: '6', points: 18 },
					{ label: '7', points: 22 },
					{ label: '8+', points: 26 }
				],
				diagramType: 'hawk-F'
			},
			G: {
				animal: 'hawk',
				letter: 'G',
				set: 'landmarks',
				subtitle: 'Diverse Corridors',
				useStaticImage: false,
				ruleText: 'Scores disjoint HAWK pairs in LoS with at least 3 unique habitats between them',
				scoringTable: [
					{ label: '1 pair', points: 5 },
					{ label: '2 pairs', points: 11 },
					{ label: '3 pairs', points: 18 },
					{ label: '4+ pairs', points: 26 }
				],
				diagramType: 'hawk-G'
			}
		},

		salmon: {
			A: {
				animal: 'salmon',
				letter: 'A',
				set: 'base',
				subtitle: 'Classic Runs',
				useStaticImage: true,
				ruleText: 'Scores for each run, per SALMON (runs may not be adjacent to each other)',
				scoringTable: [
					{ label: '1', points: 2 },
					{ label: '2', points: 4 },
					{ label: '3', points: 7 },
					{ label: '4', points: 11 },
					{ label: '5', points: 15 },
					{ label: '6', points: 20 },
					{ label: '7+', points: 26 }
				],
				diagramType: 'salmon-A'
			},
			B: {
				animal: 'salmon',
				letter: 'B',
				set: 'base',
				subtitle: 'Short Runs',
				useStaticImage: false,
				ruleText: 'Scores for each SALMON run based on size, up to a maximum size of 5',
				scoringTable: [
					{ label: '1', points: 2 },
					{ label: '2', points: 4 },
					{ label: '3', points: 9 },
					{ label: '4', points: 11 },
					{ label: '5+', points: 17 }
				],
				diagramType: 'salmon-B'
			},
			C: {
				animal: 'salmon',
				letter: 'C',
				set: 'base',
				subtitle: 'Medium Runs',
				useStaticImage: false,
				ruleText: 'Scores for each SALMON run of size 3, 4, or 5+ (runs of 1–2 score 0)',
				scoringTable: [
					{ label: '3', points: 10 },
					{ label: '4', points: 12 },
					{ label: '5+', points: 15 }
				],
				diagramType: 'salmon-C'
			},
			D: {
				animal: 'salmon',
				letter: 'D',
				set: 'base',
				subtitle: 'Adjacent Wildlife',
				useStaticImage: false,
				ruleText: 'Per SALMON run of 3+, scores 1 per SALMON plus 1 per adjacent animal token',
				scoringTable: [
					{ label: 'Salmon', points: '+1' },
					{ label: 'Adj.', points: '+1' }
				],
				diagramType: 'salmon-D'
			},
			E: {
				animal: 'salmon',
				letter: 'E',
				set: 'landmarks',
				subtitle: 'Zig-Zag Runs',
				useStaticImage: false,
				ruleText: 'Scores per valid SALMON run in exact zig-zag pattern (rotated or mirrored, max 6)',
				scoringTable: [
					{ label: '1', points: 2 },
					{ label: '2', points: 5 },
					{ label: '3', points: 9 },
					{ label: '4', points: 14 },
					{ label: '5', points: 20 },
					{ label: '6+', points: 26 }
				],
				diagramType: 'salmon-E'
			},
			F: {
				animal: 'salmon',
				letter: 'F',
				set: 'landmarks',
				subtitle: 'Straight Runs',
				useStaticImage: false,
				ruleText: 'Scores per valid straight-line SALMON run (no bends; max size 7)',
				scoringTable: [
					{ label: '1', points: 2 },
					{ label: '2', points: 5 },
					{ label: '3', points: 9 },
					{ label: '4', points: 14 },
					{ label: '5', points: 19 },
					{ label: '6', points: 25 },
					{ label: '7+', points: 32 }
				],
				diagramType: 'salmon-F'
			},
			G: {
				animal: 'salmon',
				letter: 'G',
				set: 'landmarks',
				subtitle: 'River Runners',
				useStaticImage: false,
				ruleText: 'Scores per SALMON run (max 5) plus +1 for each RIVER tile in the run',
				scoringTable: [
					{ label: '1', points: 1 },
					{ label: '2', points: 3 },
					{ label: '3', points: 6 },
					{ label: '4', points: 10 },
					{ label: '5+', points: 15 },
					{ label: 'River', points: '+1' }
				],
				diagramType: 'salmon-G'
			}
		}
	};

	function getCard(animal, letter) {
		const a = String(animal || '').toLowerCase();
		const l = String(letter || 'A').toUpperCase();
		if (!SCORING_CARDS[a] || !SCORING_CARDS[a][l]) {
			throw new Error('Unknown scoring card: ' + animal + ' ' + letter);
		}
		return SCORING_CARDS[a][l];
	}

	return {
		ANIMALS: ANIMALS,
		CARD_LETTERS: CARD_LETTERS,
		ANIMAL_META: ANIMAL_META,
		HABITAT_META: HABITAT_META,
		SCORING_CARDS: SCORING_CARDS,
		getCard: getCard
	};
}));
