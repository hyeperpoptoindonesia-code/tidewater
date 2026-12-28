// Keyboard / mouse / virtual keypad input with pointer lock support.
import { binds, loadBinds } from './Keybinds.js';
import { CONTROL_MODES, axesToMoveState, loadControlMode, normalizeControlMode, saveControlMode } from './ControlMode.js';

export class Input {

	constructor( dom = null ) {

		loadBinds(); // hydrate the live table once; Settings edits mutate it in place

		this.dom = dom;
		this.keys = new Set();
		this.pressed = new Set();
		this.virtualDown = new Set();
		this.virtualPressed = new Set();
		this.virtualAxes = { moveX: 0, moveY: 0 };
		this.virtualLook = { x: 0, y: 0 };
		this.look = { x: 0, y: 0 };
		this.wheel = 0;
		this.mouseDown = false;
		this.rightDown = false;
		this.virtualLmb = false;
		this.virtualRmb = false;
		this.locked = false;
		this.enabled = true;
		this.controlMode = loadControlMode();
		this._touchLook = null;
		this._stickMove = { forward: false, back: false, left: false, right: false, sprint: false };

		if ( typeof window !== 'undefined' ) {

			window.addEventListener( 'keydown', ( e ) => {

				if ( e.target && ( e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA' ) ) return;
				if ( ! this.keys.has( e.code ) ) this.pressed.add( e.code );
				this.keys.add( e.code );
				if ( [ 'Space', 'ArrowUp', 'ArrowDown', 'Tab' ].includes( e.code ) ) e.preventDefault();

			} );
			window.addEventListener( 'keyup', ( e ) => this.keys.delete( e.code ) );
			window.addEventListener( 'blur', () => {

				this.keys.clear();
				this.clearVirtual();

			} );
			window.addEventListener( 'mouseup', ( e ) => {

				if ( e.button === 0 ) this.mouseDown = false;
				if ( e.button === 2 ) this.rightDown = false;

			} );
			window.addEventListener( 'mousemove', ( e ) => {

				if ( this.locked || this.mouseDown || this.rightDown ) {

					this.look.x += e.movementX;
					this.look.y += e.movementY;

				}

			} );

		}

		if ( dom ) {

			dom.addEventListener( 'mousedown', ( e ) => {

				if ( e.button === 0 ) this.mouseDown = true;
				if ( e.button === 2 ) this.rightDown = true;

			} );
			dom.addEventListener( 'contextmenu', ( e ) => e.preventDefault() );
			dom.addEventListener( 'wheel', ( e ) => {

				this.wheel += Math.sign( e.deltaY );
				e.preventDefault();

			}, { passive: false } );
			dom.addEventListener( 'touchstart', ( e ) => {

				if ( this.controlMode !== CONTROL_MODES.KEYPAD || this._touchLook !== null ) return;
				const t = e.changedTouches[ 0 ];
				if ( t ) this._touchLook = { id: t.identifier, x: t.clientX, y: t.clientY };

			}, { passive: true } );
			dom.addEventListener( 'touchmove', ( e ) => {

				if ( ! this._touchLook ) return;
				for ( const t of e.changedTouches ) {

					if ( t.identifier !== this._touchLook.id ) continue;
					this.addVirtualLook( ( t.clientX - this._touchLook.x ) * 1.4, ( t.clientY - this._touchLook.y ) * 1.4 );
					this._touchLook.x = t.clientX;
					this._touchLook.y = t.clientY;

				}

			}, { passive: true } );
			const endTouch = ( e ) => {

				if ( ! this._touchLook ) return;
				for ( const t of e.changedTouches ) {

					if ( t.identifier === this._touchLook.id ) this._touchLook = null;

				}

			};
			dom.addEventListener( 'touchend', endTouch, { passive: true } );
			dom.addEventListener( 'touchcancel', endTouch, { passive: true } );

		}

		if ( typeof document !== 'undefined' ) {

			document.addEventListener( 'pointerlockchange', () => {

				this.locked = !! this.dom && document.pointerLockElement === this.dom;

			} );

		}

	}

	setControlMode( mode, persist = true ) {

		const next = persist ? saveControlMode( mode ) : normalizeControlMode( mode );
		this.controlMode = next;
		if ( next === CONTROL_MODES.KEYPAD && typeof document !== 'undefined' && document.pointerLockElement ) {

			document.exitPointerLock?.();

		}
		if ( next !== CONTROL_MODES.KEYPAD ) this.clearVirtual();
		return next;

	}

	requestLock() {

		if ( this.controlMode === CONTROL_MODES.KEYPAD || ! this.dom ) return;
		if ( ! this.locked ) this.dom.requestPointerLock?.()?.catch?.( () => {} );

	}

	setVirtualStick( x, y ) {

		this.virtualAxes.moveX = x;
		this.virtualAxes.moveY = y;
		this._stickMove = axesToMoveState( x, y );

	}

	setVirtualAction( action, isDown ) {

		if ( isDown ) {

			if ( ! this.virtualDown.has( action ) ) this.virtualPressed.add( action );
			this.virtualDown.add( action );

		} else {

			this.virtualDown.delete( action );

		}

	}

	setVirtualMouse( button, isDown ) {

		if ( button === 0 ) this.virtualLmb = !! isDown;
		if ( button === 2 ) this.virtualRmb = !! isDown;

	}

	addVirtualLook( dx, dy ) {

		this.virtualLook.x += dx;
		this.virtualLook.y += dy;

	}

	clearVirtual() {

		this.virtualDown.clear();
		this.virtualPressed.clear();
		this.virtualAxes.moveX = 0;
		this.virtualAxes.moveY = 0;
		this._stickMove = { forward: false, back: false, left: false, right: false, sprint: false };
		this.virtualLmb = false;
		this.virtualRmb = false;
		this.virtualLook.x = 0;
		this.virtualLook.y = 0;
		this._touchLook = null;

	}

	// Returns combined normalized movement vector { x: right(+), y: forward(+) }.
	moveAxes() {

		if ( ! this.enabled ) return { x: 0, y: 0 };
		let x = this.virtualAxes.moveX;
		let y = - this.virtualAxes.moveY;
		if ( this.keys.has( this._code( 'right' ) ) || this.virtualDown.has( 'right' ) ) x += 1;
		if ( this.keys.has( this._code( 'left' ) ) || this.virtualDown.has( 'left' ) ) x -= 1;
		if ( this.keys.has( this._code( 'forward' ) ) || this.virtualDown.has( 'forward' ) ) y += 1;
		if ( this.keys.has( this._code( 'back' ) ) || this.virtualDown.has( 'back' ) ) y -= 1;
		const len = Math.hypot( x, y );
		if ( len > 1 ) { x /= len; y /= len; }
		return { x, y };

	}

	// name may be a bind action ('forward', 'interact', …) or a raw KeyboardEvent.code
	// ('Escape', 'Tab', 'ArrowUp' — UI/system keys stay hardcoded)
	_code( name ) {

		return binds[ name ] || name;

	}

	down( name ) {

		if ( ! this.enabled ) return false;
		if ( this.keys.has( this._code( name ) ) || this.virtualDown.has( name ) ) return true;
		return !! this._stickMove[ name ];

	}

	// true once per physical or virtual press
	hit( name ) {

		if ( ! this.enabled ) return false;
		return this.pressed.has( this._code( name ) ) || this.virtualPressed.has( name );

	}

	consumeLook() {

		const l = {
			x: this.look.x + this.virtualLook.x,
			y: this.look.y + this.virtualLook.y,
		};
		this.look.x = 0;
		this.look.y = 0;
		this.virtualLook.x = 0;
		this.virtualLook.y = 0;
		return l;

	}

	consumeWheel() {

		const w = this.wheel;
		this.wheel = 0;
		return w;

	}

	pollGamepads( dt = 1 / 60 ) {

		if ( typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function' ) return null;
		let pads;
		try { pads = navigator.getGamepads(); } catch { return null; }
		if ( ! pads ) return null;

		let gp = null;
		for ( const p of pads ) {

			if ( p && p.connected ) { gp = p; break; }

		}
		if ( ! gp ) {

			if ( this._gpActive ) {

				this._gpActive = false;
				this.clearVirtual();

			}
			return null;

		}

		const ax0 = gp.axes?.[ 0 ] || 0;
		const ax1 = gp.axes?.[ 1 ] || 0;
		const rx0 = gp.axes?.[ 2 ] || 0;
		const rx1 = gp.axes?.[ 3 ] || 0;
		const btns = gp.buttons || [];
		const down = ( i ) => !! ( btns[ i ] && ( btns[ i ].pressed || btns[ i ].value > 0.5 ) );
		const anyBtn = btns.some( ( b ) => b && ( b.pressed || b.value > 0.5 ) );
		const stickMag = Math.hypot( ax0, ax1 );
		const lookMag = Math.hypot( rx0, rx1 );

		if ( stickMag < 0.14 && lookMag < 0.16 && ! anyBtn ) {

			if ( this._gpActive ) {

				this._gpActive = false;
				this.clearVirtual();

			}
			return gp;

		}

		this._gpActive = true;
		if ( stickMag >= 0.14 ) this.setVirtualStick( Math.max( - 1, Math.min( 1, ax0 ) ), Math.max( - 1, Math.min( 1, ax1 ) ) );
		else this.setVirtualStick( 0, 0 );

		if ( lookMag >= 0.16 ) this.addVirtualLook( rx0 * dt * 260, rx1 * dt * 190 );

		this.setVirtualMouse( 0, down( 0 ) ); // Cross / A
		this.setVirtualMouse( 2, down( 1 ) ); // Circle / B
		this.setVirtualAction( 'cancel', down( 1 ) );
		this.setVirtualAction( 'interact', down( 2 ) ); // Square / X
		this.setVirtualAction( 'recast', down( 3 ) ); // Triangle / Y
		this.setVirtualAction( 'wheel', down( 4 ) ); // L1 / LB
		this.setVirtualAction( 'tabPrev', down( 4 ) );
		this.setVirtualAction( 'sprint', down( 5 ) || down( 10 ) ); // R1 / L3
		this.setVirtualAction( 'tabNext', down( 5 ) );
		this.setVirtualAction( 'jump', down( 12 ) );
		this.setVirtualAction( 'dive', down( 13 ) );
		return gp;

	}

	endFrame() {

		this.pressed.clear();
		this.virtualPressed.clear();

	}

}

