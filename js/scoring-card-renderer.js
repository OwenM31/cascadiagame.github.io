(function (root, factory) {
	if (typeof module === 'object' && module.exports) {
		module.exports = factory(require('./scoring-cards.js'));
	} else {
		root.CascadiaCardRenderer = factory(root.CascadiaScoringCards);
	}
}(typeof self !== 'undefined' ? self : this, function (Cards) {
	'use strict';

	const SQRT3 = Math.sqrt(3);

	function escapeXml(str) {
		return String(str)
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;')
			.replace(/"/g, '&quot;');
	}

	// Pointy-top hex vertices centered at (cx, cy) with outer radius r
	function hexPoints(cx, cy, r) {
		const pts = [];
		for (let i = 0; i < 6; i++) {
			const angle = (Math.PI / 180) * (60 * i - 30);
			pts.push((cx + r * Math.cos(angle)).toFixed(1) + ',' + (cy + r * Math.sin(angle)).toFixed(1));
		}
		return pts.join(' ');
	}

	// Convert axial (q, r) to pixel center (pointy-top)
	function axialToPixel(q, r, size, ox, oy) {
		return {
			x: ox + size * SQRT3 * (q + r / 2),
			y: oy + size * 1.5 * r
		};
	}

	// Clean minimalist white wildlife silhouettes centered at (0,0) in ~24x24 box
	function animalGlyphSVG(animal, cx, cy, scale, color) {
		const fill = color || '#ffffff';
		let path = '';
		if (animal === 'bear') {
			path = '<path d="M-9,4 C-10,1 -9,-4 -5,-6 C-4,-8 -2,-8 -1,-6 C1,-7 5,-7 7,-4 C9,-2 10,0 10,3 L8,7 L5,7 L5,4 L2,4 L2,7 L-1,7 L-1,4 L-4,4 L-4,7 L-7,7 Z" fill="' + fill + '"/>';
		} else if (animal === 'elk') {
			path = '<path d="M-8,7 L-6,1 L-8,-2 L-6,-3 L-2,-2 L2,-5 L3,-8 L1,-10 L3,-10 L4,-8 L6,-10 L7,-9 L5,-6 L7,-5 L5,-3 L4,0 L6,7 L4,7 L3,2 L-1,2 L-2,7 L-4,7 L-4,2 L-6,7 Z" fill="' + fill + '"/>';
		} else if (animal === 'fox') {
			path = '<path d="M-10,4 C-9,0 -6,-2 -3,-1 L1,-3 L3,-7 L5,-4 L8,-6 L7,-2 L9,0 L6,2 L5,6 L3,6 L3,2 L-2,2 L-3,6 L-5,6 L-5,3 C-7,5 -9,5 -10,4 Z" fill="' + fill + '"/>';
		} else if (animal === 'hawk') {
			path = '<path d="M-10,2 C-6,-1 -3,-3 0,-2 C2,-5 5,-8 9,-9 C8,-4 6,-1 3,1 C5,3 6,5 5,6 C2,5 0,3 -2,3 C-5,4 -8,4 -10,2 Z" fill="' + fill + '"/>';
		} else if (animal === 'salmon') {
			path = '<path d="M-10,0 L-6,-3 L-6,-1 C-3,-4 4,-4 9,-1 C10,0 10,1 9,2 C4,4 -3,4 -6,1 L-6,3 Z" fill="' + fill + '"/>';
		}
		return '<g transform="translate(' + cx.toFixed(1) + ',' + cy.toFixed(1) + ') scale(' + scale.toFixed(2) + ')">' + path + '</g>';
	}

	function drawHex(cx, cy, r, opts) {
		const o = opts || {};
		const fill = o.fill || '#d8ccb8';
		const stroke = o.stroke || '#f4ede0';
		const strokeWidth = o.strokeWidth || 2;
		const opacity = o.opacity !== undefined ? o.opacity : 1;
		const dash = o.dashed ? ' stroke-dasharray="4,3"' : '';
		let svg = '<polygon points="' + hexPoints(cx, cy, r) + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + strokeWidth + '" opacity="' + opacity + '"' + dash + '/>';

		if (o.animal) {
			const glyphScale = (r / 22) * (o.glyphScale || 0.9);
			svg += animalGlyphSVG(o.animal, cx, cy, glyphScale, o.glyphColor || '#ffffff');
		}
		if (o.label) {
			svg += '<text x="' + cx.toFixed(1) + '" y="' + (cy + r * 0.25).toFixed(1) + '" text-anchor="middle" font-family="Georgia,serif" font-weight="bold" font-size="' + (r * 0.65).toFixed(1) + '" fill="' + (o.labelColor || '#ffffff') + '">' + escapeXml(o.label) + '</text>';
		}
		if (o.cross) {
			const d = r * 0.56;
			svg += '<line x1="' + (cx - d).toFixed(1) + '" y1="' + (cy - d * 0.8).toFixed(1) + '" x2="' + (cx + d).toFixed(1) + '" y2="' + (cy + d * 0.8).toFixed(1) + '" stroke="#e05a6d" stroke-width="' + (r * 0.12).toFixed(1) + '" stroke-linecap="round"/>';
			svg += '<line x1="' + (cx + d).toFixed(1) + '" y1="' + (cy - d * 0.8).toFixed(1) + '" x2="' + (cx - d).toFixed(1) + '" y2="' + (cy + d * 0.8).toFixed(1) + '" stroke="#e05a6d" stroke-width="' + (r * 0.12).toFixed(1) + '" stroke-linecap="round"/>';
		}
		return svg;
	}

	function drawPointBadge(cx, cy, r, text) {
		const isSmallText = String(text).length >= 3;
		const fontSize = isSmallText ? r * 0.82 : r * 1.05;
		let svg = '';
		svg += '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + r.toFixed(1) + '" fill="#1d785a"/>';
		svg += '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + (r - 2.3).toFixed(1) + '" fill="none" stroke="#e9f5ef" stroke-width="1.4" stroke-dasharray="2.5,2"/>';
		svg += '<text x="' + cx.toFixed(1) + '" y="' + (cy + fontSize * 0.35).toFixed(1) + '" text-anchor="middle" font-family="Trebuchet MS,Arial,sans-serif" font-weight="bold" font-size="' + fontSize.toFixed(1) + '" fill="#ffffff">' + escapeXml(text) + '</text>';
		return svg;
	}

	// Render the hex diagram for a specific card into a target bounding box (ox, oy, scale)
	function renderDiagramSVG(diagramType, ox, oy, r) {
		const M = Cards.ANIMAL_META;
		const H = Cards.HABITAT_META;
		let s = '';

		function hexAt(q, row, opts) {
			const p = axialToPixel(q, row, r, ox, oy);
			s += drawHex(p.x, p.y, r * 0.96, opts);
			return p;
		}

		if (diagramType === 'bear-B') {
			const bearCoords = [[0, 0], [1, -1], [1, 0]];
			const forbidden = [[-1, 0], [-1, 1], [0, 1], [1, 1], [2, 0], [2, -1], [2, -2], [1, -2], [0, -1]];
			forbidden.forEach(function (c) { hexAt(c[0], c[1], { fill: M.bear.lightColor, animal: 'bear', glyphColor: '#f7efe6', cross: true }); });
			bearCoords.forEach(function (c) { hexAt(c[0], c[1], { fill: M.bear.color, animal: 'bear' }); });
		} else if (diagramType === 'bear-C') {
			// Size 1, size 2, size 3 separated
			hexAt(-2, 0, { fill: M.bear.color, animal: 'bear' });
			hexAt(0, -1, { fill: M.bear.color, animal: 'bear' });
			hexAt(1, -1, { fill: M.bear.color, animal: 'bear' });
			hexAt(-1, 1, { fill: M.bear.color, animal: 'bear' });
			hexAt(0, 1, { fill: M.bear.color, animal: 'bear' });
			hexAt(1, 1, { fill: M.bear.color, animal: 'bear' });
		} else if (diagramType === 'bear-D') {
			// 4-bear isolated community
			const bears = [[-1, 0], [0, 0], [1, 0], [0, 1]];
			const bad = [[-2, 0], [-1, -1], [0, -1], [1, -1], [2, -1], [2, 0], [1, 1], [-1, 1], [-1, 2], [0, 2]];
			bad.forEach(function (c) { hexAt(c[0], c[1], { fill: M.bear.lightColor, cross: true }); });
			bears.forEach(function (c) { hexAt(c[0], c[1], { fill: M.bear.color, animal: 'bear' }); });
		} else if (diagramType === 'bear-E') {
			// Solitary bear with unoccupied dashed space next to it
			hexAt(0, 0, { fill: M.bear.color, animal: 'bear' });
			hexAt(-1, 0, { fill: M.bear.lightColor, animal: 'bear', cross: true });
			hexAt(0, -1, { fill: M.bear.lightColor, animal: 'bear', cross: true });
			hexAt(1, -1, { fill: M.bear.lightColor, animal: 'bear', cross: true });
			hexAt(-1, 1, { fill: M.bear.lightColor, animal: 'bear', cross: true });
			hexAt(0, 1, { fill: M.bear.lightColor, animal: 'bear', cross: true });
			hexAt(1, 0, { fill: 'none', stroke: '#8c6d46', strokeWidth: 2, dashed: true, label: '?', labelColor: '#8c6d46' });
		} else if (diagramType === 'bear-F') {
			// 3 bears touching elk, fox, hawk, salmon
			hexAt(-1, 0, { fill: M.bear.color, animal: 'bear' });
			hexAt(0, 0, { fill: M.bear.color, animal: 'bear' });
			hexAt(1, 0, { fill: M.bear.color, animal: 'bear' });
			hexAt(0, -1, { fill: M.elk.color, animal: 'elk' });
			hexAt(1, -1, { fill: M.fox.color, animal: 'fox' });
			hexAt(-1, 1, { fill: M.hawk.color, animal: 'hawk' });
			hexAt(0, 1, { fill: M.salmon.color, animal: 'salmon' });
		} else if (diagramType === 'bear-G') {
			// Bear pair with forest tile highlighted
			const bad = [[-1, 0], [0, -1], [1, -1], [2, -1], [2, 0], [1, 1], [0, 1], [-1, 1]];
			bad.forEach(function (c) { hexAt(c[0], c[1], { fill: M.bear.lightColor, cross: true }); });
			hexAt(0, 0, { fill: H.forest.color, animal: 'bear' });
			hexAt(1, 0, { fill: M.bear.color, animal: 'bear' });
		} else if (diagramType === 'elk-B') {
			// Centered 4-elk diamond showcase
			hexAt(-1, 0.5, { fill: M.elk.color, animal: 'elk' });
			hexAt(0, -0.5, { fill: M.elk.color, animal: 'elk' });
			hexAt(0, 0.5, { fill: M.elk.color, animal: 'elk' });
			hexAt(1, -0.5, { fill: M.elk.color, animal: 'elk' });
		} else if (diagramType === 'elk-C') {
			// Irregular contiguous herd of 5
			[[-1, 0], [0, 0], [1, -1], [1, 0], [0, 1]].forEach(function (c) {
				hexAt(c[0], c[1], { fill: M.elk.color, animal: 'elk' });
			});
		} else if (diagramType === 'elk-D') {
			// Full ring of 6 around empty center
			hexAt(0, 0, { fill: '#e6dcc9', stroke: '#c7b89c', dashed: true });
			[[1, -1], [1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1]].forEach(function (c) {
				hexAt(c[0], c[1], { fill: M.elk.color, animal: 'elk' });
			});
		} else if (diagramType === 'elk-E') {
			// Exact 3-elk semicircle around center
			hexAt(0, 0, { fill: '#e6dcc9', stroke: '#c7b89c', dashed: true });
			[[1, -1], [1, 0], [0, 1]].forEach(function (c) {
				hexAt(c[0], c[1], { fill: M.elk.color, animal: 'elk' });
			});
			[[-1, 1], [0, -1]].forEach(function (c) {
				hexAt(c[0], c[1], { fill: M.elk.lightColor, cross: true });
			});
		} else if (diagramType === 'elk-F') {
			// Secluded triad with -1 badges around
			[[0, 0], [1, -1], [1, 0]].forEach(function (c) {
				hexAt(c[0], c[1], { fill: M.elk.color, animal: 'elk' });
			});
			[[-1, 0], [0, 1], [2, -1]].forEach(function (c) {
				hexAt(c[0], c[1], { fill: '#d67c7c', label: '-1' });
			});
		} else if (diagramType === 'elk-G') {
			// Prairie triad/diamond with golden prairie hex
			hexAt(-1, 0, { fill: H.desert.color, animal: 'elk' });
			hexAt(0, -1, { fill: M.elk.color, animal: 'elk' });
			hexAt(0, 0, { fill: M.elk.color, animal: 'elk' });
			hexAt(1, -1, { fill: M.elk.color, animal: 'elk' });
		} else if (diagramType === 'fox-B') {
			// Fox surrounded by pairs of bear, elk, salmon
			hexAt(0, 0, { fill: M.fox.color, animal: 'fox' });
			hexAt(1, -1, { fill: M.bear.color, animal: 'bear' });
			hexAt(1, 0, { fill: M.bear.color, animal: 'bear' });
			hexAt(0, 1, { fill: M.elk.color, animal: 'elk' });
			hexAt(-1, 1, { fill: M.elk.color, animal: 'elk' });
			hexAt(-1, 0, { fill: M.salmon.color, animal: 'salmon' });
			hexAt(0, -1, { fill: M.salmon.color, animal: 'salmon' });
		} else if (diagramType === 'fox-C') {
			// Fox surrounded by 4 of same animal (salmon)
			hexAt(0, 0, { fill: M.fox.color, animal: 'fox' });
			[[1, -1], [1, 0], [0, 1], [-1, 1]].forEach(function (c) {
				hexAt(c[0], c[1], { fill: M.salmon.color, animal: 'salmon' });
			});
			hexAt(-1, 0, { fill: M.bear.color, animal: 'bear', opacity: 0.45 });
		} else if (diagramType === 'fox-D') {
			// Centered fox pair surrounded by animal pairs
			hexAt(-0.5, 0, { fill: M.fox.color, animal: 'fox' });
			hexAt(0.5, 0, { fill: M.fox.color, animal: 'fox' });
			hexAt(-0.5, -1, { fill: M.bear.color, animal: 'bear' });
			hexAt(0.5, -1, { fill: M.bear.color, animal: 'bear' });
			hexAt(-0.5, 1, { fill: M.elk.color, animal: 'elk' });
			hexAt(-1.5, 1, { fill: M.elk.color, animal: 'elk' });
			hexAt(1.5, 0, { fill: M.hawk.color, animal: 'hawk' });
			hexAt(1.5, -1, { fill: M.hawk.color, animal: 'hawk' });
		} else if (diagramType === 'fox-E') {
			// Fox crowded by 6 animals
			hexAt(0, 0, { fill: M.fox.color, animal: 'fox' });
			const ring = [
				[1, -1, 'bear'], [1, 0, 'elk'], [0, 1, 'hawk'],
				[-1, 1, 'salmon'], [-1, 0, 'fox'], [0, -1, 'bear']
			];
			ring.forEach(function (c) {
				hexAt(c[0], c[1], { fill: M[c[2]].color, animal: c[2] });
			});
		} else if (diagramType === 'fox-F') {
			// Fox touching exact 2 species (bears + elk)
			hexAt(0, 0, { fill: M.fox.color, animal: 'fox' });
			hexAt(1, -1, { fill: M.bear.color, animal: 'bear' });
			hexAt(1, 0, { fill: M.bear.color, animal: 'bear' });
			hexAt(-1, 0, { fill: M.elk.color, animal: 'elk' });
			hexAt(0, 1, { fill: '#e6dcc9', stroke: '#c7b89c', dashed: true });
		} else if (diagramType === 'fox-G') {
			// Fox surrounded by 5 distinct habitat colors
			hexAt(0, 0, { fill: M.fox.color, animal: 'fox' });
			hexAt(1, -1, { fill: H.forest.color });
			hexAt(1, 0, { fill: H.lake.color });
			hexAt(0, 1, { fill: H.desert.color });
			hexAt(-1, 1, { fill: H.swamp.color });
			hexAt(-1, 0, { fill: H.mountain.color });
		} else if (diagramType === 'hawk-B' || diagramType === 'hawk-C' || diagramType === 'hawk-E') {
			const p1 = hexAt(-1.5, 0, { fill: M.hawk.color, animal: 'hawk' });
			hexAt(-0.5, 0, { fill: '#e6dcc9', stroke: '#c7b89c', dashed: true });
			hexAt(0.5, 0, { fill: '#e6dcc9', stroke: '#c7b89c', dashed: true });
			const p2 = hexAt(1.5, 0, { fill: M.hawk.color, animal: 'hawk' });
			s += '<line x1="' + (p1.x + r * 0.85).toFixed(1) + '" y1="' + p1.y.toFixed(1) + '" x2="' + (p2.x - r * 0.85).toFixed(1) + '" y2="' + p2.y.toFixed(1) + '" stroke="#1d785a" stroke-width="3" stroke-dasharray="5,4"/>';
			if (diagramType === 'hawk-B') {
				hexAt(-1.5, -1, { fill: M.hawk.lightColor, cross: true });
				hexAt(1.5, 1, { fill: M.hawk.lightColor, cross: true });
			}
			if (diagramType === 'hawk-C') {
				const p3 = hexAt(0, -1.5, { fill: M.hawk.color, animal: 'hawk' });
				s += '<line x1="' + (p1.x + r * 0.5).toFixed(1) + '" y1="' + (p1.y - r * 0.6).toFixed(1) + '" x2="' + (p3.x - r * 0.5).toFixed(1) + '" y2="' + (p3.y + r * 0.6).toFixed(1) + '" stroke="#1d785a" stroke-width="2.5" stroke-dasharray="4,3"/>';
			}
		} else if (diagramType === 'hawk-D') {
			const p1 = hexAt(-1.5, 0, { fill: M.hawk.color, animal: 'hawk' });
			hexAt(-0.5, 0, { fill: M.bear.color, animal: 'bear' });
			hexAt(0.5, 0, { fill: M.fox.color, animal: 'fox' });
			const p2 = hexAt(1.5, 0, { fill: M.hawk.color, animal: 'hawk' });
			s += '<line x1="' + (p1.x + r * 0.8).toFixed(1) + '" y1="' + (p1.y - r * 1.1).toFixed(1) + '" x2="' + (p2.x - r * 0.8).toFixed(1) + '" y2="' + (p2.y - r * 1.1).toFixed(1) + '" stroke="#1d785a" stroke-width="2.5" stroke-dasharray="4,3"/>';
		} else if (diagramType === 'hawk-F') {
			const p1 = hexAt(-1, 0, { fill: M.hawk.color, animal: 'hawk' });
			hexAt(0, 0, { fill: '#e6dcc9', stroke: '#c7b89c', dashed: true });
			const p2 = hexAt(1, 0, { fill: M.fox.color, animal: 'fox' });
			s += '<line x1="' + (p1.x + r * 0.85).toFixed(1) + '" y1="' + p1.y.toFixed(1) + '" x2="' + (p2.x - r * 0.85).toFixed(1) + '" y2="' + p2.y.toFixed(1) + '" stroke="#1d785a" stroke-width="3" stroke-dasharray="5,4"/>';
		} else if (diagramType === 'hawk-G') {
			const p1 = hexAt(-2, 0, { fill: M.hawk.color, animal: 'hawk' });
			hexAt(-1, 0, { fill: H.forest.color });
			hexAt(0, 0, { fill: H.desert.color });
			hexAt(1, 0, { fill: H.lake.color });
			const p2 = hexAt(2, 0, { fill: M.hawk.color, animal: 'hawk' });
			s += '<line x1="' + (p1.x + r * 0.8).toFixed(1) + '" y1="' + (p1.y - r * 1.1).toFixed(1) + '" x2="' + (p2.x - r * 0.8).toFixed(1) + '" y2="' + (p2.y - r * 1.1).toFixed(1) + '" stroke="#1d785a" stroke-width="2.5" stroke-dasharray="4,3"/>';
		} else if (diagramType === 'salmon-B' || diagramType === 'salmon-C') {
			const run = [[-2, 0], [-1, 0], [0, 0], [1, -1], [2, -1]];
			const bad = [[-1, -1], [0, -1], [-1, 1], [0, 1], [1, 0]];
			bad.forEach(function (c) { hexAt(c[0], c[1], { fill: M.salmon.lightColor, cross: true }); });
			run.forEach(function (c) { hexAt(c[0], c[1], { fill: M.salmon.color, animal: 'salmon' }); });
		} else if (diagramType === 'salmon-D') {
			const run = [[-1, 0], [0, 0], [1, 0]];
			run.forEach(function (c) { hexAt(c[0], c[1], { fill: M.salmon.color, animal: 'salmon' }); });
			hexAt(0, -1, { fill: M.bear.color, animal: 'bear' });
			hexAt(1, -1, { fill: M.elk.color, animal: 'elk' });
			hexAt(-1, 1, { fill: M.fox.color, animal: 'fox' });
		} else if (diagramType === 'salmon-E') {
			// True 5-hex zig-zag: alternating E (+1,0) and NE (+1,-1)
			const zz = [[-2, 1], [-1, 1], [0, 0], [1, 0], [2, -1]];
			zz.forEach(function (c) { hexAt(c[0], c[1], { fill: M.salmon.color, animal: 'salmon' }); });
		} else if (diagramType === 'salmon-F') {
			// Straight 5-hex salmon run
			const straight = [[-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0]];
			[[-1, -1], [0, -1], [1, -1], [-1, 1], [0, 1]].forEach(function (c) {
				hexAt(c[0], c[1], { fill: M.salmon.lightColor, cross: true });
			});
			straight.forEach(function (c) { hexAt(c[0], c[1], { fill: M.salmon.color, animal: 'salmon' }); });
		} else if (diagramType === 'salmon-G') {
			// Salmon run on river tiles
			hexAt(-2, 0, { fill: H.lake.color, animal: 'salmon' });
			hexAt(-1, 0, { fill: M.salmon.color, animal: 'salmon' });
			hexAt(0, 0, { fill: H.lake.color, animal: 'salmon' });
			hexAt(1, -1, { fill: M.salmon.color, animal: 'salmon' });
			hexAt(2, -1, { fill: H.lake.color, animal: 'salmon' });
		}

		return s;
	}

	function renderScoringTableSVG(card) {
		const rows = card.scoringTable;
		const n = rows.length;
		let s = '';

		// Compact horizontal strip across lower body (y = 250..326)
		const left = 24;
		const width = 352;
		const colW = width / n;
		const labelY = 266;
		const lineY = 278;
		const badgeY = 304;
		const badgeR = n >= 7 ? 17 : n >= 5 ? 19 : 21;

		// Horizontal divider
		s += '<line x1="' + left + '" y1="' + lineY + '" x2="' + (left + width) + '" y2="' + lineY + '" stroke="#c7b293" stroke-width="2"/>';

		for (let i = 0; i < n; i++) {
			const cx = left + colW * (i + 0.5);
			if (i > 0) {
				const vx = left + colW * i;
				s += '<line x1="' + vx.toFixed(1) + '" y1="244" x2="' + vx.toFixed(1) + '" y2="326" stroke="#c7b293" stroke-width="1.6"/>';
			}
			const lblSize = String(rows[i].label).length > 5 ? 13 : n >= 7 ? 17 : 19;
			s += '<text x="' + cx.toFixed(1) + '" y="' + labelY + '" text-anchor="middle" font-family="Trebuchet MS,Arial,sans-serif" font-weight="bold" font-size="' + lblSize + '" fill="#5a4938">' + escapeXml(rows[i].label) + '</text>';
			s += drawPointBadge(cx, badgeY, badgeR, rows[i].points);
		}
		return s;
	}

	function wrapText(text, maxChars) {
		const words = text.split(' ');
		const lines = [];
		let curr = '';
		for (let i = 0; i < words.length; i++) {
			const test = curr ? curr + ' ' + words[i] : words[i];
			if (test.length > maxChars && curr) {
				lines.push(curr);
				curr = words[i];
			} else {
				curr = test;
			}
		}
		if (curr) lines.push(curr);
		return lines.slice(0, 2);
	}

	// Render a full scoring card (1:1 aspect ratio).
	// Uses existing static .jpg for Card A; renders crisp HTML+SVG for Cards B–G.
	function renderFullCardHTML(animal, letter, options) {
		const opts = options || {};
		const card = Cards.getCard(animal, letter);
		const meta = Cards.ANIMAL_META[card.animal];

		if (card.useStaticImage) {
			const imgVariant = opts.imageVariant || 'large'; // 'small' or 'large'
			const idAttr = opts.id ? ' id="' + escapeXml(opts.id) + '"' : '';
			const classAttr = opts.className ? ' class="' + escapeXml(opts.className) + '"' : '';
			return '<img' + idAttr + classAttr + ' src="img/scoring-goals/' + card.animal + '-' + imgVariant + '.jpg" alt="' + escapeXml(meta.name + ' Scoring Card ' + card.letter) + '" />';
		}

		const idAttr = opts.id ? ' id="' + escapeXml(opts.id) + '"' : '';
		const extraClass = opts.className ? ' ' + escapeXml(opts.className) : '';
		const ruleLines = wrapText(card.ruleText, 44);
		const diagRadius = (card.diagramType === 'hawk-G' || card.diagramType === 'salmon-B' || card.diagramType === 'salmon-C' || card.diagramType === 'salmon-E' || card.diagramType === 'salmon-F' || card.diagramType === 'salmon-G') ? 21 : 22;
		const diagY = 172;

		let svg = '<svg class="svgScoringCardGraphic" viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + escapeXml(meta.name + ' Scoring Card ' + card.letter + ': ' + card.ruleText) + '">';
		svg += '<defs>';
		svg += '<linearGradient id="wood-' + card.animal + '-' + card.letter + '" x1="0" y1="0" x2="0" y2="1">';
		svg += '<stop offset="0%" stop-color="#653816"/><stop offset="50%" stop-color="#4e290e"/><stop offset="100%" stop-color="#3c1e09"/>';
		svg += '</linearGradient>';
		svg += '</defs>';

		// White top breathing room (matches Card A .jpg framing where token peeks above header)
		svg += '<rect x="0" y="0" width="400" height="400" fill="#ffffff"/>';

		// Cream topographic parchment body
		svg += '<rect x="0" y="42" width="400" height="358" fill="#f4ede0"/>';
		svg += '<g fill="none" stroke="#e5dac6" stroke-width="1.4" opacity="0.85">';
		svg += '<path d="M-10,110 Q70,80 140,120 T310,105 T420,130"/>';
		svg += '<path d="M-10,175 Q90,145 190,185 T360,165 T420,190"/>';
		svg += '<path d="M-10,240 Q100,215 210,250 T420,235"/>';
		svg += '<path d="M-10,305 Q120,285 240,315 T420,295"/>';
		svg += '<ellipse cx="65" cy="145" rx="46" ry="26"/>';
		svg += '<ellipse cx="335" cy="205" rx="52" ry="30"/>';
		svg += '</g>';

		// Top dark wood header bar
		svg += '<rect x="0" y="42" width="400" height="42" fill="url(#wood-' + card.animal + '-' + card.letter + ')"/>';
		svg += '<line x1="0" y1="84" x2="400" y2="84" stroke="#2c1505" stroke-width="2"/>';
		svg += '<text x="170" y="71" text-anchor="middle" font-family="Georgia,Times New Roman,serif" font-size="22" letter-spacing="1">';
		svg += '<tspan fill="#dfc296">' + escapeXml(meta.fullNamePrefix) + ' </tspan>';
		svg += '<tspan fill="#ffffff" font-weight="bold">' + escapeXml(meta.fullNameMain) + '</tspan>';
		svg += '</text>';

		// Subtitle + expansion pill
		svg += '<text x="18" y="103" font-family="Trebuchet MS,Arial,sans-serif" font-size="12" font-weight="bold" fill="#7c6348" letter-spacing="0.5">' + escapeXml(card.subtitle.toUpperCase()) + '</text>';
		if (card.set === 'landmarks') {
			svg += '<rect x="296" y="90" width="90" height="17" rx="8" fill="#5e462d" opacity="0.88"/>';
			svg += '<text x="341" y="102" text-anchor="middle" font-family="Trebuchet MS,Arial,sans-serif" font-size="9.5" font-weight="bold" fill="#f5e6cc" letter-spacing="0.8">LANDMARKS</text>';
		}

		// Center hex diagram
		svg += renderDiagramSVG(card.diagramType, 200, diagY, diagRadius);

		// Scoring table
		svg += renderScoringTableSVG(card);

		// Bottom dark wood footer bar
		svg += '<rect x="0" y="340" width="400" height="60" fill="url(#wood-' + card.animal + '-' + card.letter + ')"/>';
		svg += '<line x1="0" y1="340" x2="400" y2="340" stroke="#2c1505" stroke-width="2"/>';

		// Footer rule text
		if (ruleLines.length === 1) {
			svg += '<text x="182" y="375" text-anchor="middle" font-family="Georgia,Times New Roman,serif" font-size="14.5" fill="#f0d8b2">' + escapeXml(ruleLines[0]) + '</text>';
		} else {
			svg += '<text x="182" y="365" text-anchor="middle" font-family="Georgia,Times New Roman,serif" font-size="13.5" fill="#f0d8b2">' + escapeXml(ruleLines[0]) + '</text>';
			svg += '<text x="182" y="384" text-anchor="middle" font-family="Georgia,Times New Roman,serif" font-size="13.5" fill="#f0d8b2">' + escapeXml(ruleLines[1]) + '</text>';
		}

		// Card letter in bottom right
		svg += '<text x="374" y="381" text-anchor="middle" font-family="Trebuchet MS,Arial,sans-serif" font-weight="bold" font-size="28" fill="#ffffff">' + escapeXml(card.letter) + '</text>';
		svg += '</svg>';

		return '<div' + idAttr + ' class="svgScoringCard' + extraClass + '" data-animal="' + card.animal + '" data-card="' + card.letter + '">' +
			svg +
			'<img class="svgCardTokenBadge" src="img/tokens/' + card.animal + '.png" alt="' + escapeXml(meta.name) + ' Token" />' +
			'</div>';
	}

	// Render desktop sidebar / end-game bar thumbnail.
	// Uses existing static .jpg for Card A; renders wood-framed SVG thumbnail for Cards B–G.
	function renderDesktopThumbnailHTML(animal, letter) {
		const card = Cards.getCard(animal, letter);
		const meta = Cards.ANIMAL_META[card.animal];

		if (card.useStaticImage) {
			return '<img class="goalScoringThumbnail" src="img/scoring-goals/' + card.animal + '-thumbnail-desktop.jpg" alt="' + escapeXml(meta.name) + ' Thumbnail" />';
		}

		const diagRadius = (card.diagramType === 'hawk-G' || card.diagramType === 'salmon-B' || card.diagramType === 'salmon-C' || card.diagramType === 'salmon-E' || card.diagramType === 'salmon-F' || card.diagramType === 'salmon-G') ? 13 : 15;
		let svg = '<svg class="svgScoringThumbnailGraphic" viewBox="0 0 160 116" xmlns="http://www.w3.org/2000/svg" aria-label="' + escapeXml(meta.name + ' Card ' + card.letter) + '">';
		// Dark wood frame matching Card A desktop thumbnails
		svg += '<rect x="0" y="0" width="160" height="116" fill="#4b270d"/>';
		svg += '<rect x="8" y="8" width="144" height="100" fill="#f4ede0"/>';
		svg += '<g fill="none" stroke="#e4d8c3" stroke-width="1.2">';
		svg += '<path d="M8,35 Q50,20 95,40 T152,32"/>';
		svg += '<path d="M8,82 Q60,65 110,88 T152,78"/>';
		svg += '</g>';
		svg += renderDiagramSVG(card.diagramType, 80, 58, diagRadius);
		// Clear letter badge in bottom-right corner
		svg += '<rect x="128" y="84" width="24" height="24" rx="4" fill="#3c1e09"/>';
		svg += '<text x="140" y="102" text-anchor="middle" font-family="Trebuchet MS,Arial,sans-serif" font-weight="bold" font-size="16" fill="#ffffff">' + escapeXml(card.letter) + '</text>';
		svg += '</svg>';

		return '<div class="goalScoringThumbnail svgScoringThumbnail" data-animal="' + card.animal + '" data-card="' + card.letter + '">' + svg + '</div>';
	}

	return {
		renderFullCardHTML: renderFullCardHTML,
		renderDesktopThumbnailHTML: renderDesktopThumbnailHTML
	};
}));
