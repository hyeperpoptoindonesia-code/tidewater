// The island soundtrack: REAL recorded music, not synthesized and not AI-generated —
// three Kevin MacLeod tracks (incompetech.com) under CC BY 4.0, bundled in public/audio
// (credits in public/models/props/CREDITS.md):
//
//   menu / calm → "Tiki Bar Mixer"      65 bpm steel-drum lounge — the Hawaiian cozy
//   night       → "Moonlight Beach"     relaxed steel drums after dark
//   fight       → "Island Meet and Greet" bouncy ukulele island hop
//
// Same public surface as CozyMusic (attach / ensureContext / setVolume / setMasterVolume /
// setMuted / setMood / start / stop), so SoundScape and the menu swap without call-site
// changes. If a track ever fails to decode (file missing, codec), everything falls back to
// the procedural CozyMusic so the game always has music.

import { CozyMusic, selectMusicMood } from './CozyMusic.js';

export { selectMusicMood };

const clamp = ( v, a, b ) => ( v < a ? a : v > b ? b : v );

const BASE = ( ( import.meta.env && import.meta.env.BASE_URL ) || '/' ) + 'audio/';

const TRACKS = {
	menu: 'tiki-bar-mixer.mp3',
	calm: 'tiki-bar-mixer.mp3',
	night: 'moonlight-beach.mp3',
	fight: 'island-meet-and-greet.mp3',
};

// decoded AudioBuffers are context-agnostic: decode once, share between the menu's own
// context and SoundScape's
const _buffers = new Map(); // url -> Promise<AudioBuffer|null>

function loadBuffer( url ) {

	if ( ! _buffers.has( url ) ) _buffers.set( url, ( async () => {

		const res = await fetch( url );
		if ( ! res.ok ) throw new Error( 'music ' + url + ' ' + res.status );
		const raw = await res.arrayBuffer();
		// decode needs a context; any running one will do (the result is reusable)
		let ctx = globalThis.__musicDecodeCtx;
		if ( ! ctx ) {

			const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
			if ( typeof AC !== 'function' ) return null;
			ctx = globalThis.__musicDecodeCtx = new AC();

		}

		return await ctx.decodeAudioData( raw );

	} )().catch( ( e ) => {

		console.warn( '[IslandMusic] track unavailable, falling back to the procedural score', e );
		return null;

	} ) );
	return _buffers.get( url );

}

export class IslandMusic {

	constructor( { ctx = null, dest = null, volume = 0.55 } = {} ) {

		this.ctx = ctx;
		this.dest = dest;
		this._ownCtx = false;
		this._volume = clamp( Number.isFinite( volume ) ? volume : 0.55, 0, 1 );
		this._masterVol = 0.8;
		this._muted = false;
		this._playing = false;
		this._mood = 'calm';
		this._trackUrl = null;   // url of the source that is actually sounding
		this._src = null;
		this._fade = null;       // active crossfade handle
		this._out = null;
		this._alt = null;        // procedural fallback (CozyMusic), only after a load failure
		if ( this.ctx ) this._buildGraph();

	}

	_attachAlt() {

		if ( ! this._alt ) this._alt = new CozyMusic( { ctx: this.ctx, dest: this.dest, volume: this._volume } );
		return this._alt;

	}

	_buildGraph() {

		if ( ! this.ctx || this._out ) return;
		this._out = this.ctx.createGain();
		this._out.gain.value = 0;
		this._out.connect( this.dest || this.ctx.destination );

	}

	attach( ctx, dest ) {

		if ( this.ctx === ctx && this._out ) return;
		this.stop();
		this.ctx = ctx;
		this.dest = dest || ctx?.destination || null;
		this._ownCtx = false;
		this._out = null;
		this._buildGraph();
		if ( this._alt ) this._alt.attach( ctx, dest );

	}

	async ensureContext() {

		if ( this.ctx ) {

			if ( ! this._out ) this._buildGraph();
			if ( this.ctx.state === 'suspended' ) {

				try { await this.ctx.resume(); } catch { /* autoplay gate */ }

			}

			return this.ctx.state === 'running';

		}

		const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
		if ( typeof AC !== 'function' ) return false;
		try {

			this.ctx = new AC( { latencyHint: 'playback' } );
			this.dest = this.ctx.destination;
			this._ownCtx = true;
			this._out = null;
			this._buildGraph();
			if ( this.ctx.state === 'suspended' ) {

				await Promise.race( [ this.ctx.resume(), new Promise( ( r ) => setTimeout( r, 800 ) ) ] );

			}

			return this.ctx.state === 'running';

		} catch {

			return false;

		}

	}

	// mirror CozyMusic's taper so the music slider feels identical (recorded tracks are
	// mastered hot, so the constant sits a little higher than the synth's 0.24)
	_applyGain( fade = 0.18 ) {

		if ( ! this._out || ! this.ctx ) return;
		const active = this._playing && ! this._muted ? 1 : 0;
		const mv = this._ownCtx ? ( this._masterVol * this._masterVol ) : 1;
		const target = active * this._volume * this._volume * 0.5 * mv;
		this._out.gain.setTargetAtTime( target, this.ctx.currentTime, fade );

	}

	setVolume( v ) {

		this._volume = clamp( Number( v ) || 0, 0, 1 );
		if ( this._alt ) this._alt.setVolume( v );
		this._applyGain();

	}

	setMasterVolume( v ) {

		this._masterVol = clamp( Number( v ) || 0, 0, 1 );
		if ( this._alt ) this._alt.setMasterVolume( v );
		this._applyGain();

	}

	setMuted( m ) {

		this._muted = !! m;
		if ( this._alt ) this._alt.setMuted( m );
		this._applyGain();

	}

	setMood( mood ) {

		const next = [ 'menu', 'calm', 'night', 'fight' ].includes( mood ) ? mood : 'calm';
		if ( next === this._mood ) return;
		this._mood = next;
		// a mood with a different track swaps the music live (menu ↔ calm share one track
		// and stay seamless); while a fallback is active the procedural score handles moods
		if ( this._alt ) {

			this._alt.setMood( next );
			return;

		}

		const url = BASE + ( TRACKS[ next ] || TRACKS.calm );
		if ( this._playing && url !== this._trackUrl ) void this._swap( url );

	}

	async _swap( url ) {

		const buf = await loadBuffer( url );
		if ( ! this._playing || this._alt ) return;
		if ( buf === null ) {

			this._toAlt();
			return;

		}

		// the mood may have moved on while the file decoded
		const want = BASE + ( TRACKS[ this._mood ] || TRACKS.calm );
		if ( want !== url ) return;
		this._startBuffer( buf, url, true );

	}

	_toAlt() {

		// route everything through the procedural score from here on
		const wasPlaying = this._playing;
		this._stopSource( 0.4 );
		this._playing = false;
		const alt = this._attachAlt();
		alt.setMood( this._mood );
		alt.setVolume( this._volume );
		alt.setMuted( this._muted );
		if ( wasPlaying ) void alt.start();

	}

	_startBuffer( buf, url, crossfade = false ) {

		const c = this.ctx;
		const prev = this._src;
		const prevUrl = this._trackUrl;
		const src = c.createBufferSource();
		src.buffer = buf;
		src.loop = true;
		src.connect( this._out );
		const now = c.currentTime;
		src.start( now );
		this._src = src;
		this._trackUrl = url;
		this._playing = true;
		if ( crossfade && prev ) {

			// gentle0.9 s swap so a mood change never clicks
			try {

				this._out.gain.cancelScheduledValues( now );
				this._out.gain.setValueAtTime( this._out.gain.value, now );
				this._out.gain.linearRampToValueAtTime( 0.0001, now + 0.45 );
				this._out.gain.linearRampToValueAtTime( this._targetGain(), now + 1.0 );

			} catch { /* param racing: keep the level we have */ }

			prev.stop( now + 0.5 );
			this._fade = { prev };

		} else {

			try {

				this._out.gain.cancelScheduledValues( now );
				this._out.gain.setValueAtTime( 0.0001, now );
				this._out.gain.linearRampToValueAtTime( this._targetGain(), now + 1.4 );

			} catch { this._applyGain( 1.2 ); }

		}

		if ( prevUrl ) { /* previous buffer stays cached */ }

	}

	_targetGain() {

		const mv = this._ownCtx ? ( this._masterVol * this._masterVol ) : 1;
		return ( this._playing && ! this._muted ? 1 : 0 ) * this._volume * this._volume * 0.5 * mv;

	}

	_stopSource( fade = 0.4 ) {

		const src = this._src;
		this._src = null;
		this._trackUrl = null;
		if ( ! src || ! this.ctx ) return;
		const now = this.ctx.currentTime;
		try {

			this._out.gain.cancelScheduledValues( now );
			this._out.gain.setValueAtTime( this._out.gain.value, now );
			this._out.gain.linearRampToValueAtTime( 0.0001, now + fade );
			src.stop( now + fade + 0.02 );

		} catch {

			try { src.stop(); } catch { /* already stopped */ }

		}

	}

	async start( mood ) {

		if ( mood ) this.setMood( mood );
		if ( this._alt ) return this._alt.start( this._mood );
		const ok = await this.ensureContext();
		if ( ! ok ) return false;
		const url = BASE + ( TRACKS[ this._mood ] || TRACKS.calm );
		if ( this._playing ) {

			this._applyGain();
			if ( url !== this._trackUrl ) void this._swap( url );
			return true;

		}

		const buf = await loadBuffer( url );
		if ( ! this._alt && buf === null ) {

			this._toAlt();
			return this._alt.start( this._mood );

		}

		if ( this._alt || ! this.ctx ) return false;
		if ( ! this._playing ) this._startBuffer( buf, url );
		return true;

	}

	stop( closeCtx = false ) {

		if ( this._alt ) {

			this._alt.stop( closeCtx );
			return;

		}

		this._playing = false;
		this._stopSource( 0.45 );
		if ( closeCtx && this._ownCtx && this.ctx ) {

			try { void this.ctx.close(); } catch { /* already closed */ }
			this.ctx = null;
			this._out = null;
			this._ownCtx = false;

		}

	}

}

let _menuMusic = null;

// the menu's own instance (own AudioContext, unlocked by the first gesture — PadNav
// retries start() until the browser allows it)
export function getMenuMusic() {

	if ( ! _menuMusic ) _menuMusic = new IslandMusic( { volume: 0.55 } );
	return _menuMusic;

}
