// Inline SVG icon set — hand-drawn dark sticker style:
//   UI glyphs (`icon`): clean cream stroke, 24×24 grid, round caps/joins.
//   Item / status / badge glyphs (`itemIcon`, `stickerIcon`): flat calm fills with
//     thick cream (#f3f1ea) outer contour like hand-cut stickers.
//   `flowerDivider()`: vertical line + dots + small flower icon between panels.
//   `brandMark( cls )`: calm hand-drawn Tidewater emblem.

const CREAM = '#f3f1ea';

const wrap = ( inner, cls = '' ) =>
	`<svg class="tw-ico${ cls ? ' ' + cls : '' }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ inner }</svg>`;

// Flat calm sticker wrapper: thick #f3f1ea rounded outline, flat muted fill
const sticker = ( inner, cls = '' ) =>
	`<svg class="tw-ico hd-sticker${ cls ? ' ' + cls : '' }" viewBox="0 0 24 24" fill="none" stroke="${ CREAM }" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ inner }</svg>`;

const ICONS = {
	check: '<path d="M4.5 12.5l5 5L19.5 7"/>',
	'chevron-down': '<path d="M6 9.5l6 6 6-6"/>',
	close: '<path d="M6 6l12 12M18 6L6 18"/>',
	search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>',
	lock: '<rect x="5" y="11" width="14" height="9" rx="2" fill="rgba(243,241,234,0.12)"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.2" fill="currentColor" stroke="none"/>',
	trash: '<path d="M4 7h16M9 7V4.5h6V7M7 7l1 13h8l1-13M10 11v6M14 11v6"/>',
	help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.4a2.6 2.6 0 1 1 3.6 2.4c-.9.4-1.2.9-1.2 1.9"/><circle cx="12" cy="16.6" r="0.6" fill="currentColor" stroke="none"/>',
	mouse: '<rect x="7" y="3" width="10" height="18" rx="5"/><path d="M12 7v3.5"/>',
	gamepad: '<rect x="3" y="6.5" width="18" height="11" rx="4.5"/><path d="M8 10v4M6 12h4"/><circle cx="15.5" cy="10.8" r="0.9" fill="currentColor" stroke="none"/><circle cx="17.8" cy="12.8" r="0.9" fill="currentColor" stroke="none"/>',
	reset: '<path d="M4.5 8.5A8 8 0 1 1 4 14"/><path d="M4 4.5V9h4.5"/>',
	refresh: '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8.5"/><path d="M4 4.5V9h4.5"/><path d="M4 13a8 8 0 0 0 14.5 4.5L20 15.5"/><path d="M20 19.5V15h-4.5"/>',
	sliders: '<path d="M4 7h9M17.5 7H20M4 12h3M11.5 12H20M4 17h11M19.5 17H20"/><circle cx="15" cy="7" r="2"/><circle cx="9.5" cy="12" r="2"/><circle cx="17" cy="17" r="2"/>',
	ocean: '<path d="M2.5 9c2.2 0 2.2-2 4.4-2s2.2 2 4.4 2 2.2-2 4.4-2 2.2 2 4.4 2"/><path d="M2.5 15c2.2 0 2.2-2 4.4-2s2.2 2 4.4 2 2.2-2 4.4-2 2.2 2 4.4 2"/>',
	shore: '<path d="M2.5 14c2.2 0 2.2-2 4.4-2s2.2 2 4.4 2 2.2-2 4.4-2 2.2 2 4.4 2"/><path d="M6 20h12"/><circle cx="17.5" cy="8" r="2.5"/>',
	sky: '<circle cx="9" cy="9" r="3.5"/><path d="M9 3v1.5M3.5 9H2M5 5l1 1M13 5l-1 1"/><path d="M18.5 18a4.5 4.5 0 0 0-1-8.9 5.5 5.5 0 0 0-10.6 1.4A4 4 0 0 0 6.5 18z"/>',
	camera: '<rect x="3" y="7" width="18" height="13" rx="2"/><circle cx="12" cy="13.5" r="3.5"/><path d="M8.5 7 10 4.5h4L15.5 7"/>',
	effects: '<path d="M12 4l1.6 4.4L18 10l-4.4 1.6L12 16l-1.6-4.4L6 10l4.4-1.6z"/>',
	performance: '<path d="M4 15a8 8 0 1 1 16 0"/><path d="M12 15l4-5"/><circle cx="12" cy="15" r="1.4" fill="currentColor" stroke="none"/>',
	audio: '<path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
	keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M6 14h.01M18 14h.01M9 14h6"/>',
	monitor: '<rect x="3" y="4.5" width="18" height="12" rx="1.5"/><path d="M9 20h6M12 16.5V20"/>',
	info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5"/><circle cx="12" cy="8" r="0.6" fill="currentColor" stroke="none"/>',
	wind: '<path d="M3 8h9a2.5 2.5 0 1 0-2.4-3.2"/><path d="M3 12.5h13a2.5 2.5 0 1 1-2.4 3.2"/><path d="M3 17h6"/>',
	droplet: '<path d="M12 3.5s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11z"/>',
	foam: '<circle cx="8" cy="14" r="3"/><circle cx="15" cy="10" r="2"/><circle cx="17.5" cy="16.5" r="1.4"/>',
	wave: '<path d="M2.5 13c2.2 0 2.2-2 4.4-2s2.2 2 4.4 2 2.2-2 4.4-2 2.2 2 4.4 2"/>',
	palm: '<path d="M12 21v-8"/><path d="M12 13c-3.5-.3-5.5-2.3-6-5.5 3.5.3 5.5 2.3 6 5.5z"/><path d="M12 11.5c3.5-.3 5.5-2.3 6-5.5-3.5.3-5.5 2.3-6 5.5z"/>',
	sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>',
	clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
	cloud: '<path d="M7 18a4.5 4.5 0 0 1-.4-9A6 6 0 0 1 18.3 10 3.8 3.8 0 0 1 17.5 18z"/>',
	sparkles: '<path d="M12 4l1.6 4.4L18 10l-4.4 1.6L12 16l-1.6-4.4L6 10l4.4-1.6z"/>',
	viewfinder: '<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"/><circle cx="12" cy="12" r="3.5"/>',
	gauge: '<path d="M4 14a8 8 0 1 1 16 0"/><path d="M12 14l4.5-5.5"/>',
	layers: '<path d="M12 3.5 21 8l-9 4.5L3 8z"/><path d="M3.5 12.5 12 17l8.5-4.5"/><path d="M3.5 16.5 12 21l8.5-4.5"/>',
	boat: '<path d="M4 15h16l-2.5 4.5h-11z"/><path d="M12 15V6"/><path d="M12 6c3 1 4.5 3 4.5 5.5H12z"/>',
	dive: '<circle cx="9" cy="14" r="4"/><path d="M9 10V7M7 8.5 9 7l2 1.5"/>',
	swim: '<path d="M2.5 9c2.2 0 2.2-2 4.4-2s2.2 2 4.4 2 2.2-2 4.4-2 2.2 2 4.4 2"/><path d="M4 15.5c1.8-.8 3.4-.8 5 0s3.2.8 5 0 3.2-.8 5 0"/>',
	move: '<path d="M12 3v18M3 12h18"/>',
	walk: '<circle cx="13" cy="4.5" r="1.8"/><path d="M10 21l2-6-2.5-3.5L12 9l3 2.5 1.5 4.5-2 5"/>',
	flower: '<circle cx="12" cy="8.2" r="2.2"/><circle cx="15.6" cy="10.8" r="2.2"/><circle cx="14.2" cy="15.2" r="2.2"/><circle cx="9.8" cy="15.2" r="2.2"/><circle cx="8.4" cy="10.8" r="2.2"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
	dot: '<circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/>',
};

// Calm, flat hand-cut sticker icons with thick #f3f1ea outer lines
const ITEM_ICONS = {
	// Requested night-forest hand-drawn sticker set
	feather: '<path fill="#9fb6c2" d="M19.5 4.5c-5 0-11 4.5-12.5 11.5l1.5 1.5C15.5 16 19.5 9.5 19.5 4.5z"/><path d="M19 5 5 19M11 10l3 1M8.5 13l3 1"/>',
	fish: '<path fill="#5b7fc7" d="M4 12c2.8-4.2 7.5-6 11.8-5 2.4.5 3.8 2 4.7 5-1 3-2.3 4.5-4.7 5-4.3 1-9-.8-11.8-5z"/><path fill="#7fae5a" d="M3.5 12 7.5 8.5v7z"/><circle cx="16.8" cy="10.8" r="1" fill="#f3f1ea" stroke="none"/>',
	flower: '<circle cx="12" cy="7.8" r="2.6" fill="#a77bd1"/><circle cx="16" cy="10.8" r="2.6" fill="#a77bd1"/><circle cx="14.5" cy="15.4" r="2.6" fill="#a77bd1"/><circle cx="9.5" cy="15.4" r="2.6" fill="#a77bd1"/><circle cx="8" cy="10.8" r="2.6" fill="#a77bd1"/><circle cx="12" cy="11.8" r="2.2" fill="#d8b84a"/>',
	heart: '<path fill="#c2414f" d="M12 19.5S4.5 14.6 4.5 9.2A4.2 4.2 0 0 1 12 6.6a4.2 4.2 0 0 1 7.5 2.6c0 5.4-7.5 10.3-7.5 10.3z"/>',
	mushroom: '<path fill="#d8c8a8" d="M9.5 13h5v6.5a1.5 1.5 0 0 1-1.5 1.5h-2a1.5 1.5 0 0 1-1.5-1.5z"/><path fill="#c2414f" d="M4 13a8 7.5 0 0 1 16 0z"/><circle cx="9" cy="10" r="1.2" fill="#f3f1ea" stroke="none"/><circle cx="14.5" cy="9.2" r="1" fill="#f3f1ea" stroke="none"/>',
	berry: '<path stroke="#7fae5a" d="M12 8c0-3 2.5-4.5 5-4.5-1 3-2.5 4.5-5 4.5zM12 8c0-2.5-2-4-4.5-4 1 2.5 2 4 4.5 4z"/><circle cx="9" cy="14" r="4" fill="#c2414f"/><circle cx="15" cy="14.5" r="3.8" fill="#a77bd1"/>',
	axe: '<path d="M5.5 20 15.5 10"/><path fill="#8c9ba1" d="M15.5 10c1.8-1.8 4.4-2.5 6-.8-1 2.5-3.4 3.6-6 .8zM12 6.5l3.5 3.5-2.5 2.5-3.5-3.5z"/>',
	sword: '<path fill="#9fb0b6" d="M19.5 4.5l-9.5 9.5-2-2 9.5-9.5z"/><path stroke="#d8b84a" d="M6.5 12.5l5 5"/><path d="M8.5 15.5L5 19"/>',
	potion: '<path d="M10 3.5h4v3.5l4.2 7a4.8 4.8 0 0 1-4.1 7.2H9.9a4.8 4.8 0 0 1-4.1-7.2L10 7z" fill="#5b7fc7"/><path d="M9 3.5h6"/><circle cx="10.5" cy="15.5" r="1" fill="#f3f1ea" stroke="none"/><circle cx="13.8" cy="13.5" r="0.8" fill="#f3f1ea" stroke="none"/>',
	nest: '<path fill="#a3825c" d="M3.5 13c0 4 3.8 7 8.5 7s8.5-3 8.5-7H3.5z"/><ellipse cx="9.5" cy="12" rx="2.4" ry="3" fill="#e6e0d2"/><ellipse cx="14.5" cy="12" rx="2.4" ry="3" fill="#e6e0d2"/>',
	bug: '<ellipse cx="12" cy="13.5" rx="4.5" ry="5.5" fill="#7fae5a"/><circle cx="12" cy="7.5" r="2.2" fill="#4f6d3a"/><path d="M10 5.5 8 3.5M14 5.5 16 3.5M7.5 11.5H4.5M7 14.5H4.5M16.5 11.5h3M17 14.5h2.5"/>',
	seed: '<path fill="#d8b84a" d="M12 4.5c4.5 3.5 6 7.5 6 10.5a6 6 0 0 1-12 0c0-3 1.5-7 6-10.5z"/><path d="M12 10v7"/>',
	dice: '<rect x="4.5" y="4.5" width="15" height="15" rx="2.5" fill="#3a4a42"/><circle cx="8.5" cy="8.5" r="1.2" fill="#f3f1ea" stroke="none"/><circle cx="15.5" cy="8.5" r="1.2" fill="#f3f1ea" stroke="none"/><circle cx="12" cy="12" r="1.2" fill="#f3f1ea" stroke="none"/><circle cx="8.5" cy="15.5" r="1.2" fill="#f3f1ea" stroke="none"/><circle cx="15.5" cy="15.5" r="1.2" fill="#f3f1ea" stroke="none"/>',
	shield: '<path fill="#5b7fc7" d="M12 3.5 19.5 6v6c0 4.5-3.2 7.5-7.5 8.8-4.3-1.3-7.5-4.3-7.5-8.8V6z"/><path d="M12 7v9.5"/>',
	amulet: '<path d="M6.5 4c0 4.2 2.4 6.5 5.5 6.5S17.5 8.2 17.5 4"/><polygon fill="#a77bd1" points="12,10.5 17,15.5 12,20.5 7,15.5"/>',
	coin: '<circle cx="12" cy="12" r="7.5" fill="#d8b84a"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="#141a17" stroke-width="1.3"/>',
	bolt: '<polygon fill="#d8b84a" points="13,2.5 5.5,13 11.5,13 10.5,21.5 18.5,10.5 12.5,10.5"/>',
	drop: '<path fill="#5b7fc7" d="M12 3.5s6.2 6.6 6.2 11a6.2 6.2 0 0 1-12.4 0c0-4.4 6.2-11 6.2-11z"/>',
	star: '<path fill="#7fae5a" d="M12 3.5 14.5 9l6 .5-4.5 4 1.4 6-5.4-3.1-5.4 3.1 1.4-6-4.5-4 6-.5z"/>',

	// Existing Tidewater backpack / recipe items (stickerized)
	wood: '<rect x="3" y="9" width="15" height="7" rx="3.5" fill="#8d6e4e"/><ellipse cx="18" cy="12.5" rx="2.6" ry="3.5" fill="#b89772"/><path d="M6 12.5h8"/>',
	stone: '<path fill="#7e888a" d="M4 15.5 6.5 9l4-2.5L16 8l4 4-1.5 5.5-6 2-6.5-1.5z"/><path d="M8 10.5l3 4"/>',
	fiber: '<path d="M12 21V9"/><path fill="#7fae5a" d="M12 12c-3.5-.5-5.5-2.5-6-6 3.5.5 5.5 2.5 6 6z"/><path fill="#7fae5a" d="M12 10c3.5-.5 5.5-2.5 6-6-3.5.5-5.5 2.5-6 6z"/>',
	bottle: '<path fill="#5b7fc7" d="M10 3h4v4l2.5 3.5V20a1.5 1.5 0 0 1-1.5 1.5H9A1.5 1.5 0 0 1 7.5 20v-9.5L10 7z"/><path d="M7.8 14.5h8.4"/>',
	brackish: '<path fill="#6d8ea0" d="M12 3.5s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11z"/>',
	water: '<path fill="#5b7fc7" d="M12 3.5s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11z"/>',
	bread: '<path fill="#c9a165" d="M4.5 10.5c0-3.6 3.4-6 7.5-6s7.5 2.4 7.5 6v7.5a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 4.5 18z"/><path d="M9 10l1.5 1.5M13.5 10l1.5 1.5"/>',
	canned: '<rect x="6" y="4.5" width="12" height="15" rx="1.5" fill="#7c8f88"/><ellipse cx="12" cy="4.5" rx="6" ry="1.6" fill="#a2b2ac"/><path d="M9.5 11.5h5M9.5 15h3.5"/>',
	lighter: '<rect x="8" y="9.5" width="8" height="11.5" rx="1.5" fill="#c2414f"/><path fill="#d8b84a" d="M12 3.5c1.8 1.4 2.6 2.6 2.6 3.8a2.6 2.6 0 0 1-5.2 0c0-1.2.8-2.4 2.6-3.8z"/>',
	coral: '<path fill="#c2414f" d="M12 20V8M12 14c-3 0-4.5-2-4.5-5 3 0 4.5 2 4.5 5zM12 11c3 0 4.5-2 4.5-5-3 0-4.5 2-4.5 5z"/>',
	shell: '<path fill="#d9c6b0" d="M4 15a8 8 0 0 1 16 0z"/><path d="M12 15V8M8.5 15 10 8.5M15.5 15 14 8.5"/>',
	seaglass: '<path fill="#7fae5a" d="M7 4h10l-1.5 16h-7z"/><path d="M10 4l-1 16"/>',
	starfish: '<path fill="#c2414f" d="M12 3.5 14.2 9l5.8.4-4.4 3.8 1.4 5.7L12 15.9 6.9 18.9l1.4-5.7L4 9.4l5.8-.4z"/>',
	pearl: '<circle cx="12" cy="12" r="7" fill="#e8e4da"/><path d="M9.5 9.5a3.4 3.4 0 0 1 2.8-1.5"/>',
	pickaxe: '<path d="M5 21 14.5 11.5"/><path fill="#8c9ba1" d="M14.5 11.5C13 7.5 10.5 5 6.5 3.8c.8 4.5 3.3 7 8 7.5zM14.5 11.5c3.5-1.5 6-4 7-8-4 .8-6.5 3.3-7 8z"/>',
	skewer: '<path d="M4 20 19 5"/><circle cx="14" cy="10" r="2.6" fill="#c2414f"/><circle cx="9" cy="15" r="2.6" fill="#d8b84a"/>',
	fishcake: '<rect x="4" y="9" width="16" height="9" rx="4.5" fill="#d8b84a"/><path d="M8 13.5h8"/>',
	necklace: '<path d="M5 4c0 6 3.2 9.5 7 9.5S19 10 19 4"/><circle cx="12" cy="16.5" r="3.4" fill="#a77bd1"/>',
	keychain: '<circle cx="12" cy="6.5" r="2.5"/><path d="M12 9v6"/><path fill="#d8b84a" d="M9.5 15.5 12 21l2.5-5.5-2.5-2z"/>',
	mosaic: '<rect x="4" y="4" width="16" height="16" rx="2" fill="#5b7fc7"/><path d="M12 4v16M4 12h16"/>',
	box: '<path fill="#8d6e4e" d="M4 8.5 12 4l8 4.5v7L12 20l-8-4.5z"/><path d="M4 8.5 12 13l8-4.5M12 13v7"/>',
	jerky: '<path fill="#9d584e" d="M3.5 9.5c4-2.2 10-2.2 14 0l3.5-1.8v10.6l-3.5-1.8c-4 2.2-10 2.2-14 0z"/>',
	coffee: '<path fill="#7a5b44" d="M5 9.5h10.5V15a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z"/><path d="M15.5 10.5h1.8a2.4 2.4 0 0 1 0 4.8h-1.8M8.5 6v-2M12 6v-2"/>',
	diesel: '<path fill="#c2414f" d="M6 21V5a1.5 1.5 0 0 1 1.5-1.5h6A1.5 1.5 0 0 1 15 5v16z"/><path d="M15 9h2.5a1.5 1.5 0 0 1 1.5 1.5V17"/>',
	cake: '<path fill="#d8b84a" d="M4.5 20.5h15v-5l-7.5-4.5-7.5 4.5z"/><circle cx="12" cy="7.5" r="2" fill="#c2414f"/>',
};

export function icon( name, cls = '' ) {

	return wrap( ICONS[ name ] || ICONS.dot, cls );

}

export function itemIcon( name, cls = '' ) {

	return sticker( ITEM_ICONS[ name ] || ITEM_ICONS.box, cls );

}

export function flowerDivider() {

	return `<div class="hd-divider" aria-hidden="true">
		<span class="hd-divider-line"></span>
		<span class="hd-divider-dot"></span>
		${ icon( 'flower', 'hd-divider-flower' ) }
		<span class="hd-divider-dot"></span>
		<span class="hd-divider-line"></span>
	</div>`;

}

export function brandMark( cls = '' ) {

	return `<svg class="${ cls }" viewBox="0 0 32 32" fill="none" stroke="${ CREAM }" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
		<circle cx="16" cy="16" r="13.5"/>
		<circle cx="16" cy="12.5" r="3.6" fill="#d8b84a"/>
		<path d="M6 19c2 0 3-2.2 5-2.2s3 2.2 5 2.2 3-2.2 5-2.2 3 2.2 5 2.2"/>
		<path d="M9 23c1.6 0 2.2-1.5 3.6-1.5s2 1.5 3.4 1.5 2-1.5 3.4-1.5 2 1.5 3.6 1.5"/>
	</svg>`;

}

const PAD_GLYPHS = {
	cross: '<circle cx="12" cy="12" r="9.5" fill="rgba(20,26,23,0.92)" stroke="#f3f1ea" stroke-width="1.6"/><path d="M8.5 8.5l7 7M15.5 8.5l-7 7" stroke="#7aa7e6" stroke-width="2.4" stroke-linecap="round"/>',
	circle: '<circle cx="12" cy="12" r="9.5" fill="rgba(20,26,23,0.92)" stroke="#f3f1ea" stroke-width="1.6"/><circle cx="12" cy="12" r="4.6" fill="none" stroke="#e07668" stroke-width="2.3"/>',
	square: '<circle cx="12" cy="12" r="9.5" fill="rgba(20,26,23,0.92)" stroke="#f3f1ea" stroke-width="1.6"/><rect x="7.8" y="7.8" width="8.4" height="8.4" rx="1.1" fill="none" stroke="#d88fb8" stroke-width="2.2"/>',
	triangle: '<circle cx="12" cy="12" r="9.5" fill="rgba(20,26,23,0.92)" stroke="#f3f1ea" stroke-width="1.6"/><polygon points="12,7.2 16.6,15.6 7.4,15.6" fill="none" stroke="#7fae5a" stroke-width="2.1" stroke-linejoin="round"/>',
	l1: '<rect x="1.5" y="4.5" width="21" height="15" rx="4.5" fill="rgba(20,26,23,0.92)" stroke="#f3f1ea" stroke-width="1.6"/><text x="12" y="15.2" text-anchor="middle" fill="#f3f1ea" stroke="none" font-size="9.5" font-weight="700" font-family="ui-monospace, monospace">L1</text>',
	r1: '<rect x="1.5" y="4.5" width="21" height="15" rx="4.5" fill="rgba(20,26,23,0.92)" stroke="#f3f1ea" stroke-width="1.6"/><text x="12" y="15.2" text-anchor="middle" fill="#f3f1ea" stroke="none" font-size="9.5" font-weight="700" font-family="ui-monospace, monospace">R1</text>',
};

export function gamepadGlyph( kind, cls = '' ) {

	let svg = PAD_GLYPHS[ kind ];
	const xbox = globalThis.document?.documentElement?.dataset.pad === 'xbox';
	const label = xbox && { cross: [ 'A', '#7bd66f' ], circle: [ 'B', '#ff7a6b' ], square: [ 'X', '#6fb7ff' ], triangle: [ 'Y', '#ffd45e' ], l1: [ 'LB', '#f3f1ea' ], r1: [ 'RB', '#f3f1ea' ] }[ kind ];
	if ( label ) svg = `<rect x="2" y="2" width="20" height="20" rx="${ label[ 0 ].length > 1 ? 5 : 10 }" fill="#141a17" stroke="#f3f1ea" stroke-width="1.6"/><text x="12" y="16" text-anchor="middle" font-size="${ label[ 0 ].length > 1 ? 9 : 12 }" font-weight="700" fill="${ label[ 1 ] }">${ label[ 0 ] }</text>`;
	if ( ! svg ) return '';
	return `<span class="hd-pad-glyph is-${ kind }${ cls ? ' ' + cls : '' }" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none">${ svg }</svg></span>`;

}

