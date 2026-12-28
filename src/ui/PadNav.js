// Controller layer: brand-matched button icons, menu navigation, calm HUD, music unlock.
import { gamepadGlyph } from './icons.js';
import { getMenuMusic } from '../audio/IslandMusic.js';

const shown = ( el ) => el.getClientRects().length > 0 && getComputedStyle( el ).visibility !== 'hidden';

function scope() {

	const dialogs = [ ...document.querySelectorAll( '[role="dialog"]:not(.hd-wheel)' ) ].filter( shown );
	if ( dialogs.length ) return dialogs.at( - 1 );
	const menu = document.getElementById( 'main-menu' );
	if ( menu && ! menu.hidden ) return menu;
	const close = [ ...document.querySelectorAll( '[data-close]' ) ].find( shown );
	return close ? close.closest( '.tw-interactive' ) || close.parentElement.parentElement : null;

}

function move( items, dx, dy ) {

	const cur = document.activeElement;
	if ( ! items.includes( cur ) ) return items[ 0 ]?.focus();
	const mid = ( e ) => { const r = e.getBoundingClientRect(); return [ r.x + r.width / 2, r.y + r.height / 2 ]; };
	const [ x, y ] = mid( cur );
	let best, score = Infinity;
	for ( const el of items ) {

		const [ ex, ey ] = mid( el );
		const along = ( ex - x ) * dx + ( ey - y ) * dy, side = Math.abs( ( ex - x ) * dy ) + Math.abs( ( ey - y ) * dx );
		if ( along > 4 && along + side * 2 < score ) { best = el; score = along + side * 2; }

	}
	best?.focus();
	best?.scrollIntoView( { block: 'nearest' } );

}

export function startPadNav( ui ) {

	let prev = [], brand = '', nextRepeat = 0, peek = 0;
	const wake = () => { peek = performance.now() + 6000; };
	const unlock = () => {

		const menu = document.getElementById( 'main-menu' );
		if ( menu && ! menu.hidden ) void getMenuMusic().start( 'menu' );

	};
	// browsers block audio until the first gesture, so retry the menu music then
	for ( const type of [ 'pointerdown', 'keydown' ] ) window.addEventListener( type, () => { unlock(); wake(); }, true );
	const key = ( code, k = code ) => window.dispatchEvent( new KeyboardEvent( 'keydown', { code, key: k, bubbles: true } ) );

	const tick = ( now ) => {

		requestAnimationFrame( tick );
		document.body.classList.toggle( 'tw-calm', now > peek );
		const pad = [ ...( navigator.getGamepads?.() || [] ) ].find( ( p ) => p?.connected );
		if ( ! pad ) return;
		const down = pad.buttons.map( ( b ) => b.pressed );
		const hit = ( i ) => down[ i ] && ! prev[ i ];
		const [ ax = 0, ay = 0 ] = pad.axes;
		if ( down.some( Boolean ) || Math.hypot( ax, ay ) > 0.3 ) {

			ui._activity?.();
			const next = /xbox|xinput|045e/i.test( pad.id ) ? 'xbox' : 'ps';
			if ( next !== brand ) {

				document.documentElement.dataset.pad = brand = next;
				ui.setControlMode( 'keypad', false );
				for ( const el of document.querySelectorAll( '.hd-pad-glyph' ) ) {

					const kind = el.className.match( /is-(cross|circle|square|triangle|l1|r1)/ )?.[ 1 ];
					if ( kind ) el.outerHTML = gamepadGlyph( kind, el.classList.contains( 'is-sm' ) ? 'is-sm' : '' );

				}

			}

		}
		if ( down.some( Boolean ) ) wake();
		if ( hit( 0 ) ) unlock();
		if ( hit( 9 ) ) key( 'Escape', 'Escape' );
		const root = scope();
		if ( root ) {

			const items = [ ...root.querySelectorAll( 'button,input,select,a[href],[tabindex]:not([tabindex="-1"])' ) ].filter( ( e ) => ! e.disabled && shown( e ) );
			const dx = down[ 15 ] || ax > 0.6 ? 1 : down[ 14 ] || ax < - 0.6 ? - 1 : 0;
			const dy = dx ? 0 : down[ 13 ] || ay > 0.6 ? 1 : down[ 12 ] || ay < - 0.6 ? - 1 : 0;
			const el = document.activeElement;
			if ( ( dx || dy ) && now > nextRepeat ) {

				nextRepeat = now + 200;
				if ( dx && items.includes( el ) && ( el.type === 'range' || el.tagName === 'SELECT' ) ) {

					if ( el.type === 'range' ) dx > 0 ? el.stepUp( 5 ) : el.stepDown( 5 );
					else el.selectedIndex = Math.max( 0, Math.min( el.length - 1, el.selectedIndex + dx ) );
					for ( const t of [ 'input', 'change' ] ) el.dispatchEvent( new Event( t, { bubbles: true } ) );

				} else move( items, dx, dy );

			} else if ( ! dx && ! dy ) nextRepeat = 0;
			if ( hit( 0 ) ) items.includes( el ) ? el.click() : items[ 0 ]?.focus();
			if ( hit( 1 ) ) items.find( ( e ) => e.matches( '[data-close],[data-foot="back"],[data-menu-action="back"],[data-menu-action="mp-back"]' ) )?.click();
			if ( ( hit( 4 ) || hit( 5 ) ) && ( ui._panelOpen || ui._settingsPage ) ) ui.stepTab( hit( 5 ) ? 1 : - 1 );

		}
		prev = down;

	};
	requestAnimationFrame( tick );

}
