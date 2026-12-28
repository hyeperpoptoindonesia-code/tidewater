import { CONTROL_MODES, normalizeControlMode, stickAxes } from '../core/ControlMode.js';
import { gamepadGlyph } from '../ui/icons.js';

// Floating PlayStation-inspired on-screen keypad + analog joystick for 'keypad' mode.
// Renders physical controller glyphs (X, O, Square, Triangle, L1, R1) and triggers the Radial Wheel.
export class VirtualKeypad {

	constructor( ui, game ) {

		this.ui = ui;
		this.game = game;
		this.mode = normalizeControlMode( ui?.controlMode );
		this._stickPid = null;
		this._lookPid = null;
		this._lookLast = null;
		this._sprintLock = false;
		this._activeButtons = new Map();
		this._hidden = false;
		this._castLabel = 'Cast';
		this._guideOpen = true;

		const el = this.el = document.createElement( 'div' );
		el.className = 'hd-keypad tw-interactive';
		el.setAttribute( 'data-testid', 'virtual-keypad' );
		el.setAttribute( 'aria-label', 'On-screen controller' );
		el.innerHTML = `
			<div class="hd-pad-left">
				<div class="hd-pad-aux">
					<button type="button" class="hd-pad-btn hd-pad-wheel" data-testid="pad-wheel" aria-label="Open quick wheel menu">
						${ gamepadGlyph( 'l1' ) }<span>Wheel</span>
					</button>
					<button type="button" class="hd-pad-btn hd-pad-sprint" data-testid="pad-sprint" aria-label="Toggle sprint" aria-pressed="false">
						${ gamepadGlyph( 'r1' ) }<span>Sprint</span>
					</button>
					<button type="button" class="hd-pad-btn hd-pad-bag" data-testid="pad-bag" aria-label="Open backpack">Bag</button>
				</div>
				<div class="hd-stick" data-testid="virtual-stick" role="application" aria-label="Movement analog joystick">
					<span class="hd-stick-cross" aria-hidden="true"></span>
					<span class="hd-stick-lbl" aria-hidden="true">L3 · Move</span>
					<span class="hd-stick-thumb" aria-hidden="true"></span>
				</div>
			</div>
			<div class="hd-pad-right">
				<div class="hd-pad-guide" data-testid="pad-guide">
					<div class="hd-pad-guide-head">
						<span class="hd-pad-guide-title">Controller</span>
						<button type="button" class="hd-pad-guide-btn" data-testid="pad-guide-toggle" aria-expanded="true" aria-label="Toggle quick controls">Hide</button>
					</div>
					<div class="hd-pad-guide-rows">
						<div class="hd-pad-guide-row">${ gamepadGlyph( 'cross', 'is-sm' ) }<span>Cast/Reel</span>${ gamepadGlyph( 'circle', 'is-sm' ) }<span>In/Back</span></div>
						<div class="hd-pad-guide-row">${ gamepadGlyph( 'square', 'is-sm' ) }<span>Interact</span>${ gamepadGlyph( 'triangle', 'is-sm' ) }<span>Rod</span></div>
						<div class="hd-pad-guide-row">${ gamepadGlyph( 'l1', 'is-sm' ) }<span>Wheel</span>${ gamepadGlyph( 'r1', 'is-sm' ) }<span>Sprint</span></div>
					</div>
				</div>
				<div class="hd-lookpad" data-testid="virtual-lookpad" role="application" aria-label="Right analog camera pad">
					<span class="hd-lookpad-cross" aria-hidden="true"></span>
					<span class="hd-lookpad-lbl">R3 · Look</span>
				</div>
				<div class="hd-pad-actions-wrap">
					<div class="hd-pad-vert">
						<button type="button" class="hd-pad-btn hd-pad-mini" data-v-action="jump" data-testid="pad-jump" aria-label="Jump or swim up">Up</button>
						<button type="button" class="hd-pad-btn hd-pad-mini" data-v-action="dive" data-testid="pad-dive" aria-label="Crouch or dive">Dive</button>
					</div>
					<div class="hd-pad-actions" role="group" aria-label="Controller face buttons">
						<button type="button" class="hd-pad-btn is-action is-tri" data-v-action="recast" data-testid="pad-rod" aria-label="Triangle: Fishing rod">
							${ gamepadGlyph( 'triangle' ) }<span class="hd-pad-sub">Rod</span>
						</button>
						<button type="button" class="hd-pad-btn is-action is-sq" data-v-action="interact" data-testid="pad-interact" aria-label="Square: Interact">
							${ gamepadGlyph( 'square' ) }<span class="hd-pad-sub">Use</span>
						</button>
						<button type="button" class="hd-pad-btn is-mouse is-cir" data-v-mouse="2" data-testid="pad-in" aria-label="Circle: Reel empty line">
							${ gamepadGlyph( 'circle' ) }<span class="hd-pad-sub">In</span>
						</button>
						<button type="button" class="hd-pad-btn is-primary is-mouse is-crs" data-v-mouse="0" data-testid="pad-cast" aria-label="Cross: Cast or reel">
							${ gamepadGlyph( 'cross' ) }<span class="hd-pad-sub" data-cast-lbl>Cast</span>
						</button>
					</div>
				</div>
			</div>`;

		this.stickEl = el.querySelector( '.hd-stick' );
		this.thumbEl = el.querySelector( '.hd-stick-thumb' );
		this.lookEl = el.querySelector( '.hd-lookpad' );
		this.wheelBtn = el.querySelector( '[data-testid="pad-wheel"]' );
		this.sprintBtn = el.querySelector( '.hd-pad-sprint' );
		this.bagBtn = el.querySelector( '.hd-pad-bag' );
		this.castBtn = el.querySelector( '[data-testid="pad-cast"]' );
		this.castLblEl = el.querySelector( '[data-cast-lbl]' );
		this.guideEl = el.querySelector( '.hd-pad-guide' );
		this.guideToggleBtn = el.querySelector( '.hd-pad-guide-btn' );

		const host = ui?.hud || ui?.root || document.body;
		host.append( el );

		this._bindEvents();
		this._syncDom();

	}

	_input() {

		return this.game?.app?.input || null;

	}

	_bindEvents() {

		const blockCanvas = ( e ) => {

			e.stopPropagation();

		};
		this.el.addEventListener( 'pointerdown', blockCanvas );
		this.el.addEventListener( 'mousedown', blockCanvas );
		this.el.addEventListener( 'touchstart', blockCanvas, { passive: true } );
		this.el.addEventListener( 'contextmenu', ( e ) => e.preventDefault() );

		// Left Analog Joystick
		const updateStick = ( clientX, clientY ) => {

			const r = this.stickEl.getBoundingClientRect();
			const cx = r.left + r.width * 0.5;
			const cy = r.top + r.height * 0.5;
			const maxR = Math.max( 20, r.width * 0.34 );
			const { x, y, clampedX, clampedY } = stickAxes( clientX - cx, clientY - cy, maxR );
			this.thumbEl.style.transform = `translate3d(${ clampedX.toFixed( 1 ) }px, ${ clampedY.toFixed( 1 ) }px, 0)`;
			if ( this.game?.hud?.wheel?.isOpen ) this.game.hud.wheel.aim( x, y );
			this._input()?.setVirtualStick?.( x, y );

		};

		const releaseStick = ( pid ) => {

			if ( pid !== undefined && this._stickPid !== pid ) return;
			this._stickPid = null;
			this.stickEl.classList.remove( 'is-active' );
			this.thumbEl.style.transform = 'translate3d(0px, 0px, 0)';
			this._input()?.setVirtualStick?.( 0, 0 );

		};

		this.stickEl.addEventListener( 'pointerdown', ( e ) => {

			e.preventDefault();
			e.stopPropagation();
			this._stickPid = e.pointerId;
			this.stickEl.setPointerCapture?.( e.pointerId );
			this.stickEl.classList.add( 'is-active' );
			updateStick( e.clientX, e.clientY );

		} );
		this.stickEl.addEventListener( 'pointermove', ( e ) => {

			if ( e.pointerId !== this._stickPid ) return;
			e.preventDefault();
			updateStick( e.clientX, e.clientY );

		} );
		this.stickEl.addEventListener( 'pointerup', ( e ) => releaseStick( e.pointerId ) );
		this.stickEl.addEventListener( 'pointercancel', ( e ) => releaseStick( e.pointerId ) );
		this.stickEl.addEventListener( 'lostpointercapture', () => releaseStick() );

		// Right Camera Look Pad
		const releaseLook = ( pid ) => {

			if ( pid !== undefined && this._lookPid !== pid ) return;
			this._lookPid = null;
			this._lookLast = null;
			this.lookEl.classList.remove( 'is-active' );

		};
		this.lookEl.addEventListener( 'pointerdown', ( e ) => {

			e.preventDefault();
			e.stopPropagation();
			this._lookPid = e.pointerId;
			this._lookLast = { x: e.clientX, y: e.clientY };
			this.lookEl.setPointerCapture?.( e.pointerId );
			this.lookEl.classList.add( 'is-active' );

		} );
		this.lookEl.addEventListener( 'pointermove', ( e ) => {

			if ( e.pointerId !== this._lookPid || ! this._lookLast ) return;
			e.preventDefault();
			const dx = e.clientX - this._lookLast.x;
			const dy = e.clientY - this._lookLast.y;
			this._lookLast.x = e.clientX;
			this._lookLast.y = e.clientY;
			this._input()?.addVirtualLook?.( dx * 1.45, dy * 1.45 );

		} );
		this.lookEl.addEventListener( 'pointerup', ( e ) => releaseLook( e.pointerId ) );
		this.lookEl.addEventListener( 'pointercancel', ( e ) => releaseLook( e.pointerId ) );
		this.lookEl.addEventListener( 'lostpointercapture', () => releaseLook() );

		// L1 Radial Wheel, R1 Sprint toggle, Backpack trigger
		this.wheelBtn.addEventListener( 'click', ( e ) => {

			e.stopPropagation();
			this.game?.hud?.toggleWheel?.();

		} );
		this.sprintBtn.addEventListener( 'click', ( e ) => {

			e.stopPropagation();
			this._sprintLock = ! this._sprintLock;
			this.sprintBtn.setAttribute( 'aria-pressed', String( this._sprintLock ) );
			this.sprintBtn.classList.toggle( 'is-on', this._sprintLock );
			this._input()?.setVirtualAction?.( 'sprint', this._sprintLock );

		} );
		this.bagBtn.addEventListener( 'click', ( e ) => {

			e.stopPropagation();
			this.game?.hud?.toggleInventory?.();

		} );
		this.guideToggleBtn.addEventListener( 'click', ( e ) => {

			e.stopPropagation();
			this._guideOpen = ! this._guideOpen;
			this.guideEl.classList.toggle( 'is-collapsed', ! this._guideOpen );
			this.guideToggleBtn.setAttribute( 'aria-expanded', String( this._guideOpen ) );
			this.guideToggleBtn.textContent = this._guideOpen ? 'Hide' : 'Controls ?';

		} );

		// Holdable action + mouse buttons
		const pressBtn = ( btn, down, pid ) => {

			const act = btn.dataset.vAction;
			const mse = btn.dataset.vMouse;
			if ( act ) {

				this._input()?.setVirtualAction?.( act, down );

			} else if ( mse !== undefined ) {

				this._input()?.setVirtualMouse?.( Number( mse ), down );

			}
			btn.classList.toggle( 'is-down', down );
			if ( down && pid !== undefined ) this._activeButtons.set( btn, pid );
			else this._activeButtons.delete( btn );

		};

		for ( const btn of this.el.querySelectorAll( '[data-v-action], [data-v-mouse]' ) ) {

			btn.addEventListener( 'pointerdown', ( e ) => {

				e.preventDefault();
				e.stopPropagation();
				btn.setPointerCapture?.( e.pointerId );
				pressBtn( btn, true, e.pointerId );

			} );
			const up = ( e ) => {

				if ( this._activeButtons.get( btn ) !== e.pointerId ) return;
				pressBtn( btn, false );

			};
			btn.addEventListener( 'pointerup', up );
			btn.addEventListener( 'pointercancel', up );
			btn.addEventListener( 'lostpointercapture', () => {

				if ( this._activeButtons.has( btn ) ) pressBtn( btn, false );

			} );

		}

	}

	setMode( mode ) {

		const next = normalizeControlMode( mode );
		if ( this.mode === next ) return;
		this.mode = next;
		if ( next !== CONTROL_MODES.KEYPAD ) this.reset();
		this._syncDom();

	}

	update( { hidden = false, casting = false, bite = false, fight = false } = {} ) {

		if ( hidden !== this._hidden ) {

			this._hidden = hidden;
			if ( hidden ) this.reset();
			this._syncDom();

		}

		if ( this.mode !== CONTROL_MODES.KEYPAD || this._hidden ) return;

		const label = bite ? 'Strike!' : fight ? 'Reel' : casting ? 'Hold' : 'Cast';
		if ( label !== this._castLabel ) {

			this._castLabel = label;
			if ( this.castLblEl ) this.castLblEl.textContent = label;
			else this.castBtn.textContent = label;
			this.castBtn.classList.toggle( 'is-urgent', !! bite );

		}

	}

	reset() {

		this._stickPid = null;
		this._lookPid = null;
		this._lookLast = null;
		this.stickEl.classList.remove( 'is-active' );
		this.thumbEl.style.transform = 'translate3d(0px, 0px, 0)';
		this.lookEl.classList.remove( 'is-active' );
		for ( const btn of [ ...this._activeButtons.keys() ] ) btn.classList.remove( 'is-down' );
		this._activeButtons.clear();
		if ( this._sprintLock ) {

			this._sprintLock = false;
			this.sprintBtn.setAttribute( 'aria-pressed', 'false' );
			this.sprintBtn.classList.remove( 'is-on' );

		}
		this._input()?.clearVirtual?.();

	}

	_syncDom() {

		const show = this.mode === CONTROL_MODES.KEYPAD && ! this._hidden;
		this.el.hidden = ! show;
		this.el.classList.toggle( 'is-on', show );

	}

	dispose() {

		this.reset();
		this.el.remove();

	}

}
