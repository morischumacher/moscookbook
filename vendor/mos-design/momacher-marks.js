// momacher – Zeichen (Loop 4, PLAN §9 E19). Reine Daten, keine Logik; Regeln: design/marke/README.md.
// Raster 24 × 24, ein Strich (STROKE) mit eckigen Enden, oranges Quadrat oben rechts (DOT).
// Kachel weiß = nicht sensibel, schwarz = sensible Daten (heute nur Finances).
// Jedes Zeichen wird vor Änderungen bei 192, 32 und 16 px gerendert und angesehen.

/** @typedef {{ name: string, d: string, sensitive: boolean }} Mark */

export const STROKE = 1.75;
export const TILE_RX = 5.4;
/** Oranges Quadrat: x, y, Kante */
export const DOT = [17.5, 3.5, 3];

/** @type {Record<'momacher' | 'cookbook' | 'plantcare' | 'finances' | 'coach', Mark>} */
export const MARKS = {
	momacher: {
		name: 'momacher',
		d: 'M5.8 18V10M5.8 12.5C5.8 10.5 7.1 9.5 8.6 9.5S11.4 10.5 11.4 12.5V18M11.4 12.5C11.4 10.5 12.7 9.5 14.2 9.5S17 10.5 17 12.5V18',
		sensitive: false
	},
	// Auster mit Dampf
	cookbook: {
		name: 'Cookbook',
		d: 'M4.5 11.5H19.5C19.5 15.9 16.1 19 12 19S4.5 15.9 4.5 11.5ZM8 11.5C8 14 9.8 15.8 12 15.8S16 14 16 11.5M10.5 11.5C10.5 12.5 11.2 13.1 12 13.1S13.5 12.5 13.5 11.5M9.5 5V8M13 5V8',
		sensitive: false
	},
	plantcare: {
		name: 'Plant Care',
		d: 'M5 19C5 12 9 8 15.5 8C15.5 14.5 11.5 19 5 19ZM7.5 16.5L11.5 12.5',
		sensitive: false
	},
	// Kurve nach oben
	finances: {
		name: 'Finances',
		d: 'M4 18L8.5 13.5L11.5 16L15.8 11.7M14 10.5H17V13.5',
		sensitive: true
	},
	// Blitz – vorläufig (im Blick: Läufer, Hantel und Strecke, Puls in Hantel)
	coach: {
		name: 'Coach',
		d: 'M13 5L7.5 13.5H11.5L10.5 19.5L16.5 10.5H12.5Z',
		sensitive: false
	}
};

/** Farben der Kachel – Werte wie --m-surface / --m-tile-border / --m-ink / --m-orange in momacher.css. */
export const TILE = {
	light: { bg: '#ffffff', border: '#cfcfc9', line: '#141414' },
	sensitive: { bg: '#141414', border: '#141414', line: '#ffffff' },
	/** Dunkelmodus: sensible Kachel mit sichtbarem Rand (--m-sensitive-edge) */
	sensitiveDark: { bg: '#000000', border: '#6a6a66', line: '#ffffff' },
	dot: '#ff4a0e'
};
