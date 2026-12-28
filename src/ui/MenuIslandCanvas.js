// Main-menu backdrop: the game's real island heightmap in WebGL, rendered at half resolution.
import { N, SPAN, H, R } from './menuIslandData.js';

const bytes = ( s ) => Uint8Array.from( atob( s ), ( c ) => c.charCodeAt( 0 ) );
const VS = `attribute vec3 p,c;uniform float a,s;varying vec3 v;void main(){
float x=p.x*cos(a)-p.z*sin(a),z=p.x*sin(a)+p.z*cos(a),y=p.y*.87-z*.5,d=z*.87+p.y*.5;
float w=3.2-d*.5;gl_Position=vec4(x*2.7*min(1.,s),(y-.04)*2.7*min(s,1.)/s*max(1.,s),-d*.3*w,w);v=c;}`;
const FS = `precision mediump float;varying vec3 v;void main(){gl_FragColor=vec4(v,1.);}`;

function buildMesh() {

	const h = new Int16Array( bytes( H ).buffer ), rock = bytes( R ), out = [];
	const at = ( i, j ) => h[ j * N + i ] / 10;
	const pos = ( i, j ) => [ i / ( N - 1 ) - 0.5, Math.max( at( i, j ), - 8 ) / SPAN * 1.5, j / ( N - 1 ) - 0.5 ];
	const tri = ( a, b, c, col ) => out.push( ...a, ...col, ...b, ...col, ...c, ...col );
	const inside = ( i, j ) => Math.hypot( i / ( N - 1 ) - 0.5, j / ( N - 1 ) - 0.5 ) < 0.49;
	for ( let j = 0; j < N - 1; j ++ ) for ( let i = 0; i < N - 1; i ++ ) {

		if ( ! inside( i, j ) ) continue;
		const y = ( at( i, j ) + at( i + 1, j + 1 ) ) / 2;
		const dx = ( at( i + 1, j ) - at( i, j ) ) / ( SPAN / N ), dz = ( at( i, j + 1 ) - at( i, j ) ) / ( SPAN / N );
		const light = 0.62 + 0.5 * Math.max( 0, ( dx * 0.5 + 0.75 - dz * 0.3 ) / Math.hypot( dx, 1, dz ) );
		const base = y < - 4 ? [ 0.10, 0.36, 0.45 ] : y < 0.3 ? [ 0.22, 0.62, 0.62 ] : y < 4 ? [ 0.88, 0.77, 0.55 ]
			: rock[ j * N + i ] > 120 ? [ 0.52, 0.49, 0.45 ] : y > 120 ? [ 0.24, 0.42, 0.27 ] : [ 0.38, 0.58, 0.31 ];
		const col = y < 0.3 ? base : base.map( ( v ) => v * light );
		const a = pos( i, j ), b = pos( i + 1, j ), c = pos( i + 1, j + 1 ), d = pos( i, j + 1 );
		if ( y < 0.3 ) for ( const q of [ a, b, c, d ] ) q[ 1 ] = Math.min( q[ 1 ], 0 );
		tri( a, c, b, col ); tri( a, d, c, col );
		// scattered trees on the vegetated slopes
		if ( y > 6 && y < 170 && rock[ j * N + i ] < 90 && ( i * 7 + j * 13 ) % 5 === 0 ) {

			const r = 0.0045, top = [ a[ 0 ], a[ 1 ] + 0.016, a[ 2 ] ];
			tri( [ a[ 0 ] - r, a[ 1 ], a[ 2 ] ], [ a[ 0 ], a[ 1 ], a[ 2 ] + r ], top, [ 0.17, 0.36, 0.22 ] );
			tri( [ a[ 0 ], a[ 1 ], a[ 2 ] + r ], [ a[ 0 ] + r, a[ 1 ], a[ 2 ] ], top, [ 0.26, 0.48, 0.27 ] );

		}

	}
	return new Float32Array( out );

}

export class MenuIslandCanvas {

	constructor( canvas ) {

		this.canvas = canvas;
		const gl = this.gl = canvas?.getContext?.( 'webgl', { alpha: true, antialias: true } );
		this._raf = 0;
		if ( ! gl ) return;
		const prog = gl.createProgram();
		for ( const [ type, src ] of [ [ gl.VERTEX_SHADER, VS ], [ gl.FRAGMENT_SHADER, FS ] ] ) {

			const s = gl.createShader( type );
			gl.shaderSource( s, src ); gl.compileShader( s ); gl.attachShader( prog, s );

		}
		gl.linkProgram( prog ); gl.useProgram( prog );
		const data = buildMesh();
		this.count = data.length / 6;
		gl.bindBuffer( gl.ARRAY_BUFFER, gl.createBuffer() );
		gl.bufferData( gl.ARRAY_BUFFER, data, gl.STATIC_DRAW );
		[ 'p', 'c' ].forEach( ( n, k ) => {

			const l = gl.getAttribLocation( prog, n );
			gl.enableVertexAttribArray( l );
			gl.vertexAttribPointer( l, 3, gl.FLOAT, false, 24, k * 12 );

		} );
		this.uA = gl.getUniformLocation( prog, 'a' );
		this.uS = gl.getUniformLocation( prog, 's' );
		gl.enable( gl.DEPTH_TEST );

	}

	start() {

		if ( this._raf || ! this.gl ) return;
		const still = window.matchMedia?.( '(prefers-reduced-motion: reduce)' ).matches;
		const tick = ( t ) => {

			this._raf = requestAnimationFrame( tick );
			this.renderFrame( still ? 0 : t * 0.001 );

		};
		this._raf = requestAnimationFrame( tick );

	}

	stop() {

		cancelAnimationFrame( this._raf );
		this._raf = 0;

	}

	renderFrame( t = 0 ) {

		const { gl, canvas } = this;
		if ( ! gl ) return;
		// half-resolution render: CSS upscales it
		const w = Math.max( 2, canvas.clientWidth >> 1 ), h = Math.max( 2, canvas.clientHeight >> 1 );
		if ( canvas.width !== w || canvas.height !== h ) { canvas.width = w; canvas.height = h; gl.viewport( 0, 0, w, h ); }
		gl.uniform1f( this.uA, Math.sin( t * 0.12 ) * 0.55 );
		gl.uniform1f( this.uS, h / w );
		gl.drawArrays( gl.TRIANGLES, 0, this.count );

	}

	dispose() { this.stop(); }

}
