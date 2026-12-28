// Avatar outfit preview: decodes each downloaded Rocketbox *_body_color.tga (uncompressed
// 24-bit, bottom-left origin) and writes a labelled-by-order montage PNG so outfits can be
// judged before committing to a conversion.
//   node test/avatar-preview.mjs [out.png] [avatarsRoot]
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { writePNG } from './headless.mjs';

const OUT = process.argv[ 2 ] || 'C:/tmp/claude-avatars.png';
const ROOT = process.argv[ 3 ] || 'C:/Users/asusb/AppData/Local/Temp/opencode/rocketbox/Assets/Avatars';

function decodeTGA( b ) {

	const type = b[ 2 ];
	if ( type !== 2 && type !== 10 ) throw new Error( 'unsupported TGA type ' + type );
	const w = b.readUInt16LE( 12 ), h = b.readUInt16LE( 14 ), bpp = b[ 16 ], desc = b[ 17 ];
	const ch = bpp >> 3;
	let off = 18 + b[ 0 ];
	const px = Buffer.alloc( w * h * ch );
	if ( type === 2 ) {

		b.copy( px, 0, off, off + px.length );

	} else {

		let i = 0;
		while ( i < px.length ) {

			const packet = b[ off ++ ], count = ( packet & 0x7f ) + 1;
			if ( packet & 0x80 ) {

				const c = b.subarray( off, off + ch ); off += ch;
				for ( let k = 0; k < count; k ++ ) { c.copy( px, i ); i += ch; }

			} else for ( let k = 0; k < count; k ++ ) {

				b.copy( px, i, off, off + ch ); off += ch; i += ch;

			}

		}

	}

	// BGRA(A) -> RGBA, flip to top-row-first unless the descriptor says top-left
	const rgba = Buffer.alloc( w * h * 4 );
	const topDown = ( desc & 0x20 ) !== 0;
	for ( let y = 0; y < h; y ++ ) {

		const sy = topDown ? y : h - 1 - y;
		for ( let x = 0; x < w; x ++ ) {

			const s = ( sy * w + x ) * ch, d = ( y * w + x ) * 4;
			rgba[ d ] = px[ s + 2 ]; rgba[ d + 1 ] = px[ s + 1 ]; rgba[ d + 2 ] = px[ s ]; rgba[ d + 3 ] = ch === 4 ? px[ s + 3 ] : 255;

		}

	}

	return { data: rgba, width: w, height: h };

}

// find every *_body_color.tga
const found = [];
const walk = ( d ) => {

	for ( const e of readdirSync( d ) ) {

		const p = join( d, e );
		if ( statSync( p ).isDirectory() ) walk( p );
		else if ( /_body_color\.tga$/i.test( e ) ) found.push( p );

	}

};

walk( ROOT );
found.sort();

const TILE = 480, COLS = 4;
const rows = Math.ceil( found.length / COLS );
const out = Buffer.alloc( COLS * TILE * rows * TILE * 4 );
for ( let i = 0; i < COLS * TILE * rows * TILE; i ++ ) out.writeUInt32LE( 0xff202020, i * 4 );

found.forEach( ( p, i ) => {

	const img = decodeTGA( readFileSync( p ) );
	const f = Math.max( 1, Math.round( img.width / TILE ) );
	const tw = Math.floor( img.width / f ), th = Math.floor( img.height / f );
	const cx = ( i % COLS ) * TILE, cy = Math.floor( i / COLS ) * TILE;
	for ( let y = 0; y < Math.min( th, TILE ); y ++ ) for ( let x = 0; x < Math.min( tw, TILE ); x ++ ) {

		// box average over the f×f block
		let r = 0, g = 0, b = 0;
		for ( let dy = 0; dy < f; dy ++ ) for ( let dx = 0; dx < f; dx ++ ) {

			const s = ( ( y * f + dy ) * img.width + x * f + dx ) * 4;
			r += img.data[ s ]; g += img.data[ s + 1 ]; b += img.data[ s + 2 ];

		}

		const n = f * f, d = ( ( cy + y ) * COLS * TILE + cx + x ) * 4;
		out[ d ] = r / n; out[ d + 1 ] = g / n; out[ d + 2 ] = b / n; out[ d + 3 ] = 255;

	}

	const rel = p.slice( ROOT.length + 1 ).replace( /\\/g, '/' );
	console.log( i, rel );

} );

writePNG( OUT, COLS * TILE, rows * TILE, new Uint8Array( out.buffer, out.byteOffset, out.byteLength ) );
console.log( 'wrote', OUT, found.length, 'tiles' );
