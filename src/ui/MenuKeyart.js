// Main-menu backdrop: the game's keyart as a full-bleed layer with a subtle
// parallax drift (slow idle breathing + gentle pointer follow). Respects
// prefers-reduced-motion: the art still shows, it just never moves.
const KEYART = 'ui/keyart-720.jpg'; // relative, same as the loader art

const MAX_SHIFT_X = 13; // px at full pointer deflection
const MAX_SHIFT_Y = 9;

export class MenuKeyart {

	constructor( el ) {

		this.el = el;
		this._raf = 0;
		this._tx = 0; // pointer target, -1..1
		this._ty = 0;
		this._cx = 0; // eased current offset
		this._cy = 0;
		this._still = !! window.matchMedia?.( '(prefers-reduced-motion: reduce)' )?.matches;

		const img = new Image();
		img.decoding = 'async';
		img.onload = () => {

			el.style.backgroundImage = `url("${ KEYART }")`;
			el.classList.add( 'is-in' );

		};
		img.src = KEYART;

		this._onMove = ( e ) => {

			const w = window.innerWidth || 1, h = window.innerHeight || 1;
			this._tx = ( e.clientX / w - 0.5 ) * 2;
			this._ty = ( e.clientY / h - 0.5 ) * 2;

		};
		window.addEventListener( 'pointermove', this._onMove, { passive: true } );

	}

	start() {

		if ( this._raf || this._still ) return;
		const tick = () => {

			this._raf = requestAnimationFrame( tick );
			const t = performance.now() * 0.001;
			// idle drift (very slow sine) + pointer parallax, lightly damped
			const tx = ( Math.sin( t * 0.05 ) * 0.4 + this._tx * 0.85 ) * MAX_SHIFT_X;
			const ty = ( Math.cos( t * 0.037 ) * 0.3 + this._ty * 0.85 ) * MAX_SHIFT_Y;
			this._cx += ( tx - this._cx ) * 0.045;
			this._cy += ( ty - this._cy ) * 0.045;
			this.el.style.transform = `translate3d(${ this._cx.toFixed( 2 ) }px, ${ this._cy.toFixed( 2 ) }px, 0) scale(1.05)`;

		};
		this._raf = requestAnimationFrame( tick );

	}

	stop() {

		cancelAnimationFrame( this._raf );
		this._raf = 0;

	}

	dispose() {

		this.stop();
		window.removeEventListener( 'pointermove', this._onMove );

	}

}