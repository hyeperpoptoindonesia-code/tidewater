// Pure control-mode state & analog stick math (zero DOM / GPU dependencies).

export const CONTROL_MODE_KEY = 'tidewater.control-mode.v1';

export const CONTROL_MODES = Object.freeze( {
	MOUSE: 'mouse',
	KEYPAD: 'keypad',
} );

export function normalizeControlMode( value ) {

	return value === CONTROL_MODES.KEYPAD ? CONTROL_MODES.KEYPAD : CONTROL_MODES.MOUSE;

}

export function loadControlMode( storage = typeof localStorage !== 'undefined' ? localStorage : null ) {

	if ( ! storage ) return CONTROL_MODES.MOUSE;
	try {

		return normalizeControlMode( storage.getItem( CONTROL_MODE_KEY ) );

	} catch {

		return CONTROL_MODES.MOUSE;

	}

}

export function saveControlMode( mode, storage = typeof localStorage !== 'undefined' ? localStorage : null ) {

	const next = normalizeControlMode( mode );
	if ( ! storage ) return next;
	try {

		storage.setItem( CONTROL_MODE_KEY, next );

	} catch { /* storage blocked */ }
	return next;

}

// Converts pointer offset (dx right, dy down) into normalized analog stick axes [-1..1].
// Returns { x, y, mag, clampedX, clampedY } where y is positive downward (screen space)
// matching canvas/touch deltas, and clampedX/clampedY are pixel offsets inside maxRadius.
export function stickAxes( dx, dy, maxRadius, deadzone = 0.14 ) {

	const r = Math.max( 1, Number( maxRadius ) || 1 );
	const dist = Math.hypot( dx, dy );
	if ( ! Number.isFinite( dist ) || dist === 0 ) {

		return { x: 0, y: 0, mag: 0, clampedX: 0, clampedY: 0 };

	}

	const clampedDist = Math.min( dist, r );
	const ux = dx / dist;
	const uy = dy / dist;
	const rawMag = clampedDist / r;
	if ( rawMag <= deadzone ) {

		return {
			x: 0,
			y: 0,
			mag: 0,
			clampedX: ux * clampedDist,
			clampedY: uy * clampedDist,
		};

	}

	const scaled = Math.min( 1, ( rawMag - deadzone ) / Math.max( 1e-6, 1 - deadzone ) );
	return {
		x: ux * scaled,
		y: uy * scaled,
		mag: scaled,
		clampedX: ux * clampedDist,
		clampedY: uy * clampedDist,
	};

}

// Maps analog stick axes (x: +right, y: +down/-up) into directional & sprint booleans.
export function axesToMoveState( ax, ay, walkThreshold = 0.24, sprintThreshold = 0.86 ) {

	const mag = Math.hypot( ax, ay );
	return {
		forward: ay < - walkThreshold,
		back: ay > walkThreshold,
		left: ax < - walkThreshold,
		right: ax > walkThreshold,
		sprint: ay < - sprintThreshold && mag >= sprintThreshold,
	};

}

// Converts analog/pointer vector (dx right, dy down) into radial wheel sector index [0..count-1].
// Sector 0 points North (up, -dy) and advances clockwise. Returns index = -1 inside deadzone.
export function wheelSector( dx, dy, count = 8, deadzone = 0.22 ) {

	const mag = Math.hypot( dx, dy );
	if ( ! Number.isFinite( mag ) || mag < deadzone ) return { index: - 1, angle: 0, mag: 0 };
	const n = Math.max( 1, count | 0 );
	const step = ( Math.PI * 2 ) / n;
	// 0 rad = North (0, -1), +PI/2 = East (+1, 0)
	let angle = Math.atan2( dx, - dy );
	if ( angle < 0 ) angle += Math.PI * 2;
	const index = Math.floor( ( ( angle + step * 0.5 ) % ( Math.PI * 2 ) ) / step );
	return { index, angle, mag };

}

// Determines when console/controller dynamic HUD elements (needs, minimap, purse) stay visible
// vs smoothly auto-hiding during calm exploration.
export function shouldShowDynamicHud( {
	fight = false,
	bite = false,
	casting = false,
	sprint = false,
	swimming = false,
	diving = false,
	boat = false,
	lowNeeds = false,
	wheelOpen = false,
	invOpen = false,
	standOpen = false,
	recentlyActive = false,
} = {} ) {

	return !! (
		fight
		|| bite
		|| casting
		|| sprint
		|| swimming
		|| diving
		|| boat
		|| lowNeeds
		|| wheelOpen
		|| invOpen
		|| standOpen
		|| recentlyActive
	);

}

const GLYPH_MAP = Object.freeze( {
	cast: 'cross',
	lmb: 'cross',
	confirm: 'cross',
	in: 'circle',
	rmb: 'circle',
	cancel: 'circle',
	back: 'circle',
	interact: 'square',
	use: 'square',
	e: 'square',
	recast: 'triangle',
	rod: 'triangle',
	r: 'triangle',
	wheel: 'l1',
	l1: 'l1',
	tabPrev: 'l1',
	sprint: 'r1',
	r1: 'r1',
	tabNext: 'r1',
} );

// Resolves physical controller glyph token ('cross' | 'circle' | 'square' | 'triangle' | 'l1' | 'r1')
// for keypad/controller mode, or null in mouse mode.
export function controllerGlyphFor( action, mode = CONTROL_MODES.KEYPAD ) {

	if ( normalizeControlMode( mode ) !== CONTROL_MODES.KEYPAD ) return null;
	const key = String( action || '' ).trim().toLowerCase();
	if ( key === 'tabprev' ) return 'l1';
	if ( key === 'tabnext' ) return 'r1';
	return GLYPH_MAP[ key ] || null;

}

