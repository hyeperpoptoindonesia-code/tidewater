// 100% original procedural copyright-free "sea ambient + soft piano" soundtrack (Web Audio API).
// A synthesized ocean bed (looped brown noise shaped by slow swell filters) under sparse,
// gentle felt-piano notes floating over a tidal chord progression — zero external or
// copyrighted audio samples. Public API is unchanged from the previous arpeggio version:
// same class methods, same mood names (menu / calm / night / fight).

const clamp = ( v, a, b ) => ( v < a ? a : v > b ? b : v );

export function midiToHz( midi ) {

	return 440 * Math.pow( 2, ( midi - 69 ) / 12 );

}

export function selectMusicMood( { screen = 'game', hour = 12, fight = false, underwater = false } = {} ) {

	if ( screen === 'menu' ) return 'menu';
	if ( fight ) return 'fight';
	if ( underwater ) return 'night';
	const h = ( ( Number( hour ) || 12 ) % 24 + 24 ) % 24;
	if ( h >= 19.2 || h < 5.2 ) return 'night';
	return 'calm';

}

// Original 8-bar tidal progression: Cmaj9 -> Am7 -> Fmaj9 -> G6, each heard twice
// (second time with a lifted melody pool), closing back on Cmaj9.
// `mel` is a per-chord diatonic pool the sparse piano melody picks from.
export const COZY_CHORDS = Object.freeze( [
	{ root: 36, bass: 48, pad: [ 52, 55, 59, 64 ], mel: [ 64, 67, 69, 72, 74, 76 ] }, // Cmaj9
	{ root: 36, bass: 48, pad: [ 52, 55, 59, 64 ], mel: [ 67, 72, 74, 76, 79 ] },     // Cmaj9 var
	{ root: 45, bass: 57, pad: [ 57, 60, 64, 67 ], mel: [ 64, 67, 69, 72, 76 ] },     // Am7
	{ root: 45, bass: 57, pad: [ 57, 60, 64, 67 ], mel: [ 67, 72, 76, 79 ] },         // Am7 var
	{ root: 41, bass: 53, pad: [ 53, 57, 60, 64 ], mel: [ 65, 69, 72, 77 ] },         // Fmaj9
	{ root: 41, bass: 53, pad: [ 53, 57, 60, 64 ], mel: [ 69, 72, 76, 77, 81 ] },     // Fmaj9 var
	{ root: 43, bass: 55, pad: [ 55, 59, 62, 64 ], mel: [ 67, 69, 71, 74, 76 ] },     // G6
	{ root: 36, bass: 48, pad: [ 52, 55, 59, 64 ], mel: [ 64, 67, 72, 76 ] },         // Cmaj9 resolve
] );

// Per-mood mix: echo-free ocean bed level, warmth (lowpass), and step length
const MOOD_OCEAN = { menu: 0.90, calm: 1.0, night: 1.12, fight: 1.06 };
const MOOD_LP = { menu: 2400, calm: 2900, night: 1300, fight: 3400 };

// Deterministic 0..1 hash — the melody pattern repeats identically each loop,
// which keeps the ambient bed predictable instead of chaotically random.
function roll( a, b ) {

	const h = Math.sin( a * 127.1 + b * 311.7 ) * 43758.5453;
	return h - Math.floor( h );

}

export class CozyMusic {

	constructor( { ctx = null, dest = null, volume = 0.55 } = {} ) {

		this.ctx = ctx;
		this.dest = dest;
		this._ownCtx = false;
		this._volume = clamp( Number.isFinite( volume ) ? volume : 0.55, 0, 1 );
		this._masterVol = 0.8;
		this._muted = false;
		this._playing = false;
		this._mood = 'menu';
		this._timer = null;
		this._step = 0;
		this._nextNoteAt = 0;
		this._out = null;
		this._bus = null;
		this._ocean = null;
		this._delay = null;
		this._lfos = [];

	}

	attach( ctx, dest ) {

		if ( this.ctx === ctx && this._out ) return;
		this.stop();
		this.ctx = ctx;
		this.dest = dest || ctx?.destination || null;
		this._ownCtx = false;
		this._buildGraph();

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
			this._buildGraph();
			if ( this.ctx.state === 'suspended' ) {

				await Promise.race( [ this.ctx.resume(), new Promise( ( r ) => setTimeout( r, 800 ) ) ] );

			}
			return this.ctx.state === 'running';

		} catch {

			return false;

		}

	}

	// 4-second brown-noise buffer, mirror-folded so the loop seam is sample-exact
	// (d[L-1] === d[0]) — no click, ever, under any mood.
	_noiseBuffer() {

		const c = this.ctx;
		const half = Math.floor( c.sampleRate * 2 );
		const buf = c.createBuffer( 2, half * 2, c.sampleRate );
		for ( let ch = 0; ch < 2; ch ++ ) {

			const d = buf.getChannelData( ch );
			let last = 0, peak = 0;
			for ( let i = 0; i < half; i ++ ) {

				const white = Math.random() * 2 - 1;
				last = ( last + 0.02 * white ) / 1.02;
				d[ i ] = last;
				const a = Math.abs( last );
				if ( a > peak ) peak = a;

			}
			const k = peak > 0 ? 0.42 / peak : 1;
			for ( let i = 0; i < half; i ++ ) {

				d[ half + i ] = d[ half - 1 - i ] * k; // mirror fold: perfect loop seam
				d[ i ] *= k;

			}

		}
		return buf;

	}

	_lfo( rate, depth, param ) {

		const c = this.ctx;
		const o = c.createOscillator();
		o.type = 'sine';
		o.frequency.value = rate;
		const g = c.createGain();
		g.gain.value = depth;
		o.connect( g );
		g.connect( param );
		try { o.start(); } catch { /* already started */ }
		this._lfos.push( o );

	}

	_buildGraph() {

		const c = this.ctx;
		if ( ! c || ! this.dest ) return;

		this._out = c.createGain();
		this._out.gain.value = 0;
		this._out.connect( this.dest );

		this._lp = c.createBiquadFilter();
		this._lp.type = 'lowpass';
		this._lp.frequency.value = MOOD_LP[ this._mood ] ?? 2900;
		this._lp.Q.value = 0.5;
		this._lp.connect( this._out );

		// Melodic bus (piano / pads / bass)
		this._bus = c.createGain();
		this._bus.gain.value = 0.9;
		this._bus.connect( this._lp );

		// Wide sea-hall echo, subtler than the old tape delay
		this._delay = c.createDelay( 1.0 );
		this._delay.delayTime.value = 0.52;
		const fb = c.createGain();
		fb.gain.value = 0.22;
		const dlp = c.createBiquadFilter();
		dlp.type = 'lowpass';
		dlp.frequency.value = 700;
		const dwet = c.createGain();
		dwet.gain.value = 0.20;
		this._bus.connect( this._delay );
		this._delay.connect( dlp );
		dlp.connect( fb );
		fb.connect( this._delay );
		dlp.connect( dwet );
		dwet.connect( this._out );

		// ── Ocean bed ────────────────────────────────────────────────────────
		this._ocean = c.createGain();
		this._ocean.gain.value = MOOD_OCEAN[ this._mood ] ?? 1;
		this._ocean.connect( this._lp );

		const noise = this._noiseBuffer();

		// Layer 1 · deep swell: dark lowpassed rumble with two slow breathing LFOs
		const s1 = c.createBufferSource();
		s1.buffer = noise;
		s1.loop = true;
		const f1 = c.createBiquadFilter();
		f1.type = 'lowpass';
		f1.frequency.value = 380;
		f1.Q.value = 0.6;
		const g1 = c.createGain();
		g1.gain.value = 0.5;
		s1.connect( f1 );
		f1.connect( g1 );
		g1.connect( this._ocean );
		this._lfo( 0.045, 160, f1.frequency ); // filter breathes open/closed
		this._lfo( 0.08, 0.26, g1.gain );      // main swell
		this._lfo( 0.021, 0.13, g1.gain );     // very slow second swell

		// Layer 2 · foam hiss: airy bandpassed wash, out of phase with the swell
		const s2 = c.createBufferSource();
		s2.buffer = noise;
		s2.loop = true;
		const f2 = c.createBiquadFilter();
		f2.type = 'bandpass';
		f2.frequency.value = 1500;
		f2.Q.value = 0.5;
		const g2 = c.createGain();
		g2.gain.value = 0.085;
		s2.connect( f2 );
		f2.connect( g2 );
		g2.connect( this._ocean );
		this._lfo( 0.13, 0.055, g2.gain );
		this._lfo( 0.033, 0.03, g2.gain );

		try { s1.start(); s2.start( c.currentTime + 0.7 ); } catch { /* ignore */ }

		this._applyGain();

	}

	_applyGain() {

		if ( ! this._out || ! this.ctx ) return;
		const active = this._playing && ! this._muted ? 1 : 0;
		const mv = this._ownCtx ? ( this._masterVol * this._masterVol ) : 1;
		const target = active * this._volume * this._volume * 0.24 * mv;
		this._out.gain.setTargetAtTime( target, this.ctx.currentTime, 0.18 );

	}

	setVolume( v ) {

		this._volume = clamp( Number( v ) || 0, 0, 1 );
		this._applyGain();

	}

	setMasterVolume( v ) {

		this._masterVol = clamp( Number( v ) || 0, 0, 1 );
		this._applyGain();

	}

	setMuted( m ) {

		this._muted = !! m;
		this._applyGain();

	}

	setMood( mood ) {

		const next = [ 'menu', 'calm', 'night', 'fight' ].includes( mood ) ? mood : 'calm';
		if ( next === this._mood ) return;
		this._mood = next;
		if ( this._lp && this.ctx ) {

			this._lp.frequency.setTargetAtTime( MOOD_LP[ next ] ?? 2900, this.ctx.currentTime, 0.8 );

		}
		if ( this._ocean && this.ctx ) {

			this._ocean.gain.setTargetAtTime( MOOD_OCEAN[ next ] ?? 1, this.ctx.currentTime, 0.8 );

		}

	}

	async start( mood ) {

		if ( mood ) this.setMood( mood );
		const ok = await this.ensureContext();
		if ( ! ok ) return false;
		if ( this._playing ) {

			this._applyGain();
			return true;

		}
		this._playing = true;
		this._nextNoteAt = this.ctx.currentTime + 0.08;
		this._applyGain();
		this._scheduleLoop();
		return true;

	}

	stop( closeCtx = false ) {

		this._playing = false;
		if ( this._timer ) {

			clearInterval( this._timer );
			this._timer = null;

		}
		this._applyGain();
		if ( closeCtx && this._ownCtx && this.ctx ) {

			const ctx = this.ctx;
			this.ctx = null;
			this._out = null;
			this._bus = null;
			this._ocean = null;
			this._lfos.length = 0;
			try { void ctx.close(); } catch { /* ignore */ }

		}

	}

	_stepDuration() {

		// Eighth-note duration per mood — slow and spacious
		if ( this._mood === 'night' ) return 0.78;
		if ( this._mood === 'fight' ) return 0.44;
		if ( this._mood === 'menu' ) return 0.62;
		return 0.55;

	}

	_scheduleLoop() {

		if ( this._timer ) clearInterval( this._timer );
		const pump = () => {

			if ( ! this._playing || ! this.ctx || this.ctx.state !== 'running' ) return;
			// after a suspended/resumed context the clock jumps: resync instead of dumping a burst
			if ( this._nextNoteAt < this.ctx.currentTime - 0.5 ) this._nextNoteAt = this.ctx.currentTime + 0.05;
			const ahead = this.ctx.currentTime + 0.6;
			while ( this._nextNoteAt < ahead ) {

				this._triggerStep( this._step, this._nextNoteAt );
				this._nextNoteAt += this._stepDuration();
				this._step ++;

			}

		};
		pump();
		this._timer = setInterval( pump, 140 );

	}

	_triggerStep( step, when ) {

		if ( this._muted || this._volume <= 0.001 ) return;
		const bar = Math.floor( step / 8 ) % COZY_CHORDS.length;
		const beat = step % 8;
		const chord = COZY_CHORDS[ bar ];
		const mood = this._mood;
		const sd = this._stepDuration();

		// Breathing pad + deep root at the start of every bar
		if ( beat === 0 ) {

			const dur = sd * 7.7;
			const padGain = mood === 'fight' ? 0.045 : 0.055;
			for ( const note of chord.pad ) {

				this._padVoice( midiToHz( note ), when, dur, padGain );

			}
			this._bassNote( midiToHz( chord.root ), when, dur * 0.92, 0.13 );

		}

		// Fight mood: soft heartbeat pulse — tense, never harsh
		if ( mood === 'fight' && ( beat === 2 || beat === 6 ) ) this._pulse( when );

		// Sparse piano melody: a main note on the downbeat, echoes scattered by a
		// deterministic roll so every loop feels the same (ambient, not chaotic)
		const density = mood === 'night' ? 0.30 : mood === 'fight' ? 0.62 : 0.46;
		const r = roll( bar, beat );
		const isMain = beat === 0;
		const isEcho = beat === 3 || beat === 5 || beat === 6;
		if ( isMain || ( isEcho && r < density ) ) {

			const pool = chord.mel;
			const midi = pool[ ( bar * 3 + beat * 5 + Math.floor( r * 7 ) ) % pool.length ];
			const amp = ( isMain ? 0.115 : 0.082 ) * ( mood === 'night' ? 0.85 : 1 );
			const pan = Math.sin( step * 1.7 ) * 0.4;
			this._pianoNote( midiToHz( midi ), when, mood === 'night' ? 4.2 : 3.4, amp, pan );

		}

		// Distant high sparkle every other bar — wind-chime octave harmonic
		if ( beat === 6 && bar % 2 === 1 && mood !== 'fight' ) {

			const hi = chord.mel[ ( bar + 3 ) % chord.mel.length ] + 12;
			this._pianoNote( midiToHz( hi ), when, 4.5, 0.036, Math.sin( bar ) * 0.5 );

		}

	}

	// Soft felt piano: additive sine partials with a quick attack and long warm decay
	_pianoNote( freq, when, dur, gainVal, panVal = 0 ) {

		const c = this.ctx;
		if ( ! c || ! this._bus ) return;
		const env = c.createGain();
		env.gain.setValueAtTime( 0.0001, when );
		env.gain.linearRampToValueAtTime( gainVal, when + 0.014 );
		env.gain.exponentialRampToValueAtTime( gainVal * 0.42, when + 0.38 );
		env.gain.exponentialRampToValueAtTime( 0.0001, when + dur );

		let dest = this._bus;
		if ( c.createStereoPanner && Math.abs( panVal ) > 0.02 ) {

			const p = c.createStereoPanner();
			p.pan.setValueAtTime( clamp( panVal, - 1, 1 ), when );
			p.connect( this._bus );
			dest = p;

		}

		for ( const [ mult, amp ] of [ [ 1, 1 ], [ 2, 0.32 ], [ 3, 0.11 ], [ 4.02, 0.05 ] ] ) {

			const o = c.createOscillator();
			o.type = 'sine';
			o.frequency.setValueAtTime( freq * mult, when );
			o.detune.setValueAtTime( ( Math.random() - 0.5 ) * 4, when );
			const g = c.createGain();
			g.gain.value = amp;
			o.connect( g );
			g.connect( env );
			o.start( when );
			o.stop( when + dur + 0.1 );

		}

		env.connect( dest );

	}

	_bassNote( freq, when, dur, gainVal ) {

		const c = this.ctx;
		if ( ! c || ! this._bus ) return;
		const o = c.createOscillator();
		o.type = 'sine';
		o.frequency.setValueAtTime( freq, when );
		const o2 = c.createOscillator();
		o2.type = 'sine';
		o2.frequency.setValueAtTime( freq * 2, when );
		const g2 = c.createGain();
		g2.gain.value = 0.18;
		const env = c.createGain();
		env.gain.setValueAtTime( 0.0001, when );
		env.gain.linearRampToValueAtTime( gainVal, when + 0.09 );
		env.gain.exponentialRampToValueAtTime( 0.0001, when + dur );
		o.connect( env );
		o2.connect( g2 );
		g2.connect( env );
		env.connect( this._bus );
		o.start( when );
		o2.start( when );
		o.stop( when + dur + 0.05 );
		o2.stop( when + dur + 0.05 );

	}

	_padVoice( freq, when, dur, gainVal ) {

		const c = this.ctx;
		if ( ! c || ! this._bus ) return;
		const osc = c.createOscillator();
		osc.type = 'sine';
		osc.frequency.setValueAtTime( freq, when );
		osc.detune.setValueAtTime( ( Math.random() - 0.5 ) * 6, when );
		const env = c.createGain();
		env.gain.setValueAtTime( 0.0001, when );
		env.gain.linearRampToValueAtTime( gainVal, when + dur * 0.45 );
		env.gain.exponentialRampToValueAtTime( 0.0001, when + dur );
		osc.connect( env );
		env.connect( this._bus );
		osc.start( when );
		osc.stop( when + dur + 0.08 );

	}

	// Soft low pulse for fight mood (90→45 Hz drop, quiet)
	_pulse( when ) {

		const c = this.ctx;
		if ( ! c || ! this._bus ) return;
		const o = c.createOscillator();
		o.type = 'sine';
		o.frequency.setValueAtTime( 90, when );
		o.frequency.exponentialRampToValueAtTime( 45, when + 0.16 );
		const env = c.createGain();
		env.gain.setValueAtTime( 0.0001, when );
		env.gain.linearRampToValueAtTime( 0.10, when + 0.02 );
		env.gain.exponentialRampToValueAtTime( 0.0001, when + 0.5 );
		o.connect( env );
		env.connect( this._bus );
		o.start( when );
		o.stop( when + 0.55 );

	}

}

let _menuMusic = null;

export function getMenuMusic() {

	if ( ! _menuMusic ) _menuMusic = new CozyMusic( { volume: 0.55 } );
	return _menuMusic;

}