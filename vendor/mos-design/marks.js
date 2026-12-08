// Mo’s Zeichen – Quelle für alle Apps (Kopie mit Prüfsumme, siehe mos-design.lock).
// Jede Form ist EIN weicher geschlossener Pfad (M + 4 C + Z) im Raster 24 × 24, damit sich alle Formen
// ineinander verwandeln lassen (Lader L3). Ringe = verkleinerte Kopien der Form zum Ankerpunkt.
// Herkunft: Cookbook-Auster (moscookbook/src/lib/oysterMark.ts) – die Auster bleibt unverändert (PLAN §5).

/** @typedef {{ name: string, d: string, anchor: [number, number], rings?: 'cookbook' | 'calm' }} Mark */

/** @type {Record<'homebase' | 'cookbook' | 'plantcare' | 'finances', Mark>} */
export const MARKS = {
	// Grundzeichen „Bogen“ (Moritz, Loop 2)
	homebase: {
		name: 'Mo’s',
		d: 'M4 20.4 C3.8 13 4.6 3.6 12 3.6 C19.4 3.6 20.2 13 20 20.4 C16 20.6 14 20.6 12 20.6 C10 20.6 8 20.6 4 20.4 Z',
		anchor: [12, 19.6]
	},
	cookbook: {
		name: 'Mo’s Cookbook',
		d: 'M2.4 14.6 C1.9 10.4 6.8 6.3 12.6 6.2 C18.1 6.1 21.6 8.9 21.5 12.2 C21.4 15.7 17.0 18.1 11.6 17.9 C6.2 17.7 2.8 17.2 2.4 14.6 Z',
		anchor: [18.6, 8.6],
		rings: 'cookbook'
	},
	plantcare: {
		name: 'Mo’s Plant Care',
		d: 'M4 20.4 C3.2 13 8.2 4.8 20.6 3.4 C21 10.6 16.8 18.6 9.6 19.9 C7.6 20.3 5.6 20.6 4.6 20.3 C4.4 20.4 4.2 20.4 4 20.4 Z',
		anchor: [5.4, 19]
	},
	// Schild (Loop 2; die Münze war nicht erkennbar)
	finances: {
		name: 'Mo’s Finances',
		d: 'M12 3.4 C15 4.8 18 5.2 20.2 5 C20.6 12.6 17.6 18 12 20.8 C6.4 18 3.4 12.6 3.8 5 C6 5.2 9 4.8 12 3.4 Z',
		anchor: [12, 17.2]
	}
};

export const TILT = -14;

/**
 * Ringe je Größe. Die Auster behält die Cookbook-Tabelle (5/3/2/1), alle anderen die ruhige Fassung (Loop 2).
 * @param {number} size Pixelgröße
 * @param {Mark['rings']} [style]
 * @returns {{ rings: number[], sw: number }}
 */
export function detail(size, style = 'calm') {
	if (style === 'cookbook') {
		if (size >= 64) return { rings: [0.84, 0.68, 0.52, 0.36, 0.21], sw: 0.75 };
		if (size >= 32) return { rings: [0.8, 0.6, 0.38], sw: 1 };
		if (size >= 22) return { rings: [0.74, 0.45], sw: 1.2 };
		return { rings: [0.5], sw: 1.4 };
	}
	if (size >= 32) return { rings: [0.68, 0.36], sw: 1.3 };
	return { rings: [0.5], sw: 1.6 };
}

/**
 * SVG-Transform: Form um den Ankerpunkt skalieren.
 * @param {[number, number]} anchor
 * @param {number} f
 */
export const ring = ([x, y], f) => `translate(${x} ${y}) scale(${f}) translate(${-x} ${-y})`;
