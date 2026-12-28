import { FISH, ITEMS } from './FishTable.js';
import { CONTROL_MODES, normalizeControlMode, wheelSector } from '../core/ControlMode.js';
import { itemIcon, gamepadGlyph } from '../ui/icons.js';

const TAU = Math.PI * 2;
const CX = 160;
const CY = 160;
const R_OUT = 148;
const R_IN = 60;
const R_ICON = 104;

function wedgePath( index, count ) {

	const step = TAU / count;
	// Sector 0 centered at North (-PI / 2)
	const a0 = - Math.PI * 0.5 + ( index - 0.5 ) * step + 0.022;
	const a1 = - Math.PI * 0.5 + ( index + 0.5 ) * step - 0.022;
	const x0o = CX + Math.cos( a0 ) * R_OUT, y0o = CY + Math.sin( a0 ) * R_OUT;
	const x1o = CX + Math.cos( a1 ) * R_OUT, y1o = CY + Math.sin( a1 ) * R_OUT;
	const x1i = CX + Math.cos( a1 ) * R_IN, y1i = CY + Math.sin( a1 ) * R_IN;
	const x0i = CX + Math.cos( a0 ) * R_IN, y0i = CY + Math.sin( a0 ) * R_IN;
	return `M ${ x0o.toFixed( 2 ) } ${ y0o.toFixed( 2 ) } A ${ R_OUT } ${ R_OUT } 0 0 1 ${ x1o.toFixed( 2 ) } ${ y1o.toFixed( 2 ) } L ${ x1i.toFixed( 2 ) } ${ y1i.toFixed( 2 ) } A ${ R_IN } ${ R_IN } 0 0 0 ${ x0i.toFixed( 2 ) } ${ y0i.toFixed( 2 ) } Z`;

}

function sectorPos( index, count, r = R_ICON ) {

	const step = TAU / count;
	const a = - Math.PI * 0.5 + index * step;
	return {
		x: CX + Math.cos( a ) * r,
		y: CY + Math.sin( a ) * r,
	};

}

// 8-sector hand-drawn coastal radial quick-wheel for keypad / controller play.
export class RadialWheel {

	constructor( ui, game ) {

		this.ui = ui;
		this.game = game;
		this.isOpen = false;
		this.slots = [];
		this.selected = 0;

		const el = this.el = document.createElement( 'div' );
		el.className = 'hd-wheel tw-interactive';
		el.setAttribute( 'data-testid', 'radial-wheel' );
		el.setAttribute( 'role', 'dialog' );
		el.setAttribute( 'aria-modal', 'true' );
		el.setAttribute( 'aria-label', 'Quick wheel menu' );
		el.hidden = true;
		el.setAttribute( 'aria-hidden', 'true' );

		const host = ui?.hud || ui?.root || document.body;
		host.append( el );
		this._bindEvents();

	}

	_buildSlots() {

		const s = this.game?.state;
		const rod = this.game?.rod;
		const slots = [
			{
				kind: 'rod',
				label: rod?.equipped ? 'Stow Rod' : 'Equip Rod',
				sub: rod?.equipped ? 'Put rod away' : 'Take out fishing rod',
				icon: 'feather',
				glyph: 'triangle',
			},
			{
				kind: 'survey',
				label: 'Survey',
				sub: 'Check logged species nearby',
				icon: 'shell',
				glyph: null,
			},
			{
				kind: 'bag',
				label: 'Backpack',
				sub: `${ s?.inventory?.length || 0 } stacks · ${ ( s?.holdKg || 0 ).toFixed( 1 ) } kg`,
				icon: 'box',
				glyph: null,
			},
		];

		// Prioritize consumables (food/drink) first, then supplies & catches
		const inv = [ ...( s?.inventory || [] ) ].sort( ( a, b ) => {

			const ia = ITEMS[ a.species ], ib = ITEMS[ b.species ];
			const scoreA = ia && ( ia.drink || ia.food ) ? 0 : ia ? 1 : 2;
			const scoreB = ib && ( ib.drink || ib.food ) ? 0 : ib ? 1 : 2;
			return scoreA - scoreB;

		} );

		for ( const f of inv ) {

			if ( slots.length >= 8 ) break;
			const it = ITEMS[ f.species ];
			const fish = FISH[ f.species ];
			const name = ( fish || it )?.name || f.species;
			const isDrink = !! ( it && it.drink );
			const isFood = !! ( ( it && it.food ) || fish );
			slots.push( {
				kind: isDrink || isFood ? 'consume' : 'select',
				itemId: f.id,
				count: f.count || 1,
				label: name,
				sub: isDrink ? 'Drink to hydrate' : isFood ? 'Eat to nourish' : `${ f.kg.toFixed( 1 ) } kg catch`,
				icon: fish ? 'fish' : f.species,
				glyph: null,
			} );

		}

		while ( slots.length < 8 ) {

			slots.push( {
				kind: 'empty',
				label: 'Empty Slot',
				sub: 'Collect items or catch fish',
				icon: null,
				glyph: null,
			} );

		}
		return slots;

	}

	_render() {

		const count = 8;
		const wedges = [];
		const nodes = [];
		for ( let i = 0; i < count; i ++ ) {

			const slot = this.slots[ i ];
			const isSel = i === this.selected;
			const isEmpty = slot.kind === 'empty';
			wedges.push( `<path class="hd-wheel-wedge${ isSel ? ' is-sel' : '' }${ isEmpty ? ' is-empty' : '' }" data-sector="${ i }" d="${ wedgePath( i, count ) }"/>` );
			const p = sectorPos( i, count );
			const left = `${ ( p.x / 320 * 100 ).toFixed( 2 ) }%`;
			const top = `${ ( p.y / 320 * 100 ).toFixed( 2 ) }%`;
			const badge = slot.count > 1 ? `<span class="hd-wheel-cnt">${ slot.count }</span>` : '';
			const ico = slot.icon ? itemIcon( slot.icon ) : '<span class="hd-wheel-dot"></span>';
			nodes.push( `<button type="button" class="hd-wheel-node${ isSel ? ' is-sel' : '' }${ isEmpty ? ' is-empty' : '' }" data-sector="${ i }" style="left:${ left };top:${ top }" aria-label="${ slot.label }">${ ico }${ badge }</button>` );

		}

		const cur = this.slots[ this.selected ] || this.slots[ 0 ];
		// controller glyphs only in keypad mode: mouse play uses Click / Esc instead
		const keypad = normalizeControlMode( this.ui?.controlMode ) === CONTROL_MODES.KEYPAD;
		const hint = keypad
			? `${ gamepadGlyph( 'cross' ) }<span>Use</span>${ gamepadGlyph( 'circle' ) }<span>Close</span>`
			: '<kbd>Click</kbd><span>Use</span><kbd>Esc</kbd><span>Close</span>';
		this.el.innerHTML = `
			<div class="hd-wheel-ring">
				<svg class="hd-wheel-svg" viewBox="0 0 320 320" aria-hidden="true">
					<circle cx="160" cy="160" r="151" class="hd-wheel-outer"/>
					${ wedges.join( '' ) }
					<circle cx="160" cy="160" r="56" class="hd-wheel-inner"/>
				</svg>
				<div class="hd-wheel-nodes">${ nodes.join( '' ) }</div>
				<div class="hd-wheel-hub">
					<div class="hd-wheel-hub-ico">${ cur?.icon ? itemIcon( cur.icon ) : '' }</div>
					<div class="hd-wheel-hub-name">${ cur?.label || '' }</div>
					<div class="hd-wheel-hub-sub">${ cur?.sub || '' }</div>
					<div class="hd-wheel-hub-hint">${ hint }</div>
				</div>
			</div>`;

		this._syncHighlight();

	}

	_syncHighlight() {

		if ( ! this.isOpen ) return;
		const cur = this.slots[ this.selected ] || this.slots[ 0 ];
		for ( const el of this.el.querySelectorAll( '[data-sector]' ) ) {

			el.classList.toggle( 'is-sel', Number( el.dataset.sector ) === this.selected );

		}
		const icoEl = this.el.querySelector( '.hd-wheel-hub-ico' );
		const nameEl = this.el.querySelector( '.hd-wheel-hub-name' );
		const subEl = this.el.querySelector( '.hd-wheel-hub-sub' );
		if ( icoEl ) icoEl.innerHTML = cur?.icon ? itemIcon( cur.icon ) : '';
		if ( nameEl ) nameEl.textContent = cur?.label || '';
		if ( subEl ) subEl.textContent = cur?.sub || '';

	}

	_bindEvents() {

		const stop = ( e ) => e.stopPropagation();
		this.el.addEventListener( 'pointerdown', ( e ) => {

			e.stopPropagation();
			if ( e.target === this.el ) {

				this.close( false );
				return;

			}
			const sectorEl = e.target.closest?.( '[data-sector]' );
			if ( sectorEl ) {

				e.preventDefault();
				const idx = Number( sectorEl.dataset.sector );
				this.selected = idx;
				this.close( true );

			}

		} );
		this.el.addEventListener( 'pointermove', ( e ) => {

			if ( ! this.isOpen ) return;
			const ring = this.el.querySelector( '.hd-wheel-ring' );
			if ( ! ring ) return;
			const r = ring.getBoundingClientRect();
			const cx = r.left + r.width * 0.5;
			const cy = r.top + r.height * 0.5;
			const { index } = wheelSector( e.clientX - cx, e.clientY - cy, 8, r.width * 0.14 );
			if ( index >= 0 && index !== this.selected ) {

				this.selected = index;
				this._syncHighlight();

			}

		} );
		this.el.addEventListener( 'mousedown', stop );
		this.el.addEventListener( 'contextmenu', ( e ) => {

			e.preventDefault();
			e.stopPropagation();
			this.close( false );

		} );

	}

	aim( dx, dy ) {

		if ( ! this.isOpen ) return;
		const { index } = wheelSector( dx, dy, 8, 0.28 );
		if ( index >= 0 && index !== this.selected ) {

			this.selected = index;
			this._syncHighlight();

		}

	}

	open() {

		if ( this.isOpen ) return;
		this.slots = this._buildSlots();
		if ( this.selected < 0 || this.selected >= this.slots.length ) this.selected = 0;
		this.isOpen = true;
		this.el.hidden = false;
		this.el.setAttribute( 'aria-hidden', 'false' );
		this.el.classList.add( 'is-open' );
		this._render();
		this.game?.hud?._syncKeypad?.();

	}

	close( commit = false ) {

		if ( ! this.isOpen ) return;
		const chosenIdx = this.selected;
		this.isOpen = false;
		this.el.classList.remove( 'is-open' );
		this.el.hidden = true;
		this.el.setAttribute( 'aria-hidden', 'true' );
		this.game?.hud?._syncKeypad?.();
		if ( commit ) this.activate( chosenIdx );

	}

	toggle() {

		if ( this.isOpen ) this.close( false );
		else this.open();

	}

	activate( index ) {

		const slot = this.slots[ index ];
		if ( ! slot || slot.kind === 'empty' ) return;
		const game = this.game;
		if ( slot.kind === 'rod' ) {

			if ( game?.canFish && ! game?.fight ) {

				game.rod.equip( ! game.rod.equipped );
				if ( ! game.rod.equipped ) game.cancelLine();
				game.toast( game.rod.equipped ? 'Rod out' : 'Rod stowed', 1400 );

			} else {

				game?.toast?.( 'Move onto shore, pier, or boat deck to fish', 1800 );

			}

		} else if ( slot.kind === 'survey' ) {

			game?.hud?._triggerSkill?.();

		} else if ( slot.kind === 'bag' ) {

			game?.hud?.toggleInventory?.( true );

		} else if ( slot.kind === 'consume' ) {

			game?.useItem?.( slot.itemId );

		} else if ( slot.kind === 'select' ) {

			if ( game?.hud ) {

				game.hud._sel = slot.itemId;
				game.toast( `${ slot.label } selected`, 1400 );

			}

		}

	}

	dispose() {

		this.el.remove();

	}

}
