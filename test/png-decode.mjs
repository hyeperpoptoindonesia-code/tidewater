// Minimal PNG decoder for the headless tests (Node has no image decoding): 8-bit,
// non-interlaced grayscale / RGB / palette / gray+alpha / RGBA straight from zlib.
//   decodePNG( bytes ) -> { data: Uint8Array RGBA8 top-row-first, width, height }
import { inflateSync } from 'node:zlib';

export function decodePNG( bytes ) {

	const b = Buffer.isBuffer( bytes ) ? bytes : Buffer.from( bytes );
	if ( b.readUInt32BE( 0 ) !== 0x89504e47 ) throw new Error( 'not a PNG' );
	let off = 8, w = 0, h = 0, bitDepth = 0, colorType = 0, interlace = 0;
	const idat = [];
	let palette = null, trns = null;
	while ( off < b.length ) {

		const len = b.readUInt32BE( off );
		const type = b.toString( 'ascii', off + 4, off + 8 );
		const data = b.subarray( off + 8, off + 8 + len );
		if ( type === 'IHDR' ) {

			w = data.readUInt32BE( 0 ); h = data.readUInt32BE( 4 );
			bitDepth = data[ 8 ]; colorType = data[ 9 ]; interlace = data[ 12 ];

		} else if ( type === 'IDAT' ) idat.push( data );
		else if ( type === 'PLTE' ) palette = data;
		else if ( type === 'tRNS' ) trns = data;
		else if ( type === 'IEND' ) break;
		off += 12 + len;

	}

	if ( bitDepth !== 8 ) throw new Error( 'unsupported PNG bit depth ' + bitDepth );
	if ( interlace !== 0 ) throw new Error( 'interlaced PNG unsupported' );
	const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ colorType ];
	if ( ! ch ) throw new Error( 'unsupported PNG color type ' + colorType );
	const stride = w * ch;
	const raw = inflateSync( Buffer.concat( idat ) );
	const out = Buffer.alloc( h * stride );
	let prev = Buffer.alloc( stride );
	for ( let y = 0; y < h; y ++ ) {

		const f = raw[ y * ( stride + 1 ) ];
		const line = raw.subarray( y * ( stride + 1 ) + 1, ( y + 1 ) * ( stride + 1 ) );
		const cur = Buffer.alloc( stride );
		for ( let x = 0; x < stride; x ++ ) {

			const a = x >= ch ? cur[ x - ch ] : 0, bb = prev[ x ], c = x >= ch ? prev[ x - ch ] : 0;
			let v = line[ x ];
			if ( f === 1 ) v = ( v + a ) & 255;
			else if ( f === 2 ) v = ( v + bb ) & 255;
			else if ( f === 3 ) v = ( v + ( ( a + bb ) >> 1 ) ) & 255;
			else if ( f === 4 ) {

				const p = a + bb - c, pa = Math.abs( p - a ), pb = Math.abs( p - bb ), pc = Math.abs( p - c );
				v = ( v + ( pa <= pb && pa <= pc ? a : pb <= pc ? bb : c ) ) & 255;

			}

			cur[ x ] = v;

		}

		out.set( cur, y * stride );
		prev = cur;

	}

	const rgba = Buffer.alloc( w * h * 4 );
	for ( let i = 0, p = 0; i < w * h; i ++ ) {

		const s = i * ch, d = i * 4;
		if ( colorType === 6 ) {

			rgba[ d ] = out[ s ]; rgba[ d + 1 ] = out[ s + 1 ]; rgba[ d + 2 ] = out[ s + 2 ]; rgba[ d + 3 ] = out[ s + 3 ];

		} else if ( colorType === 2 ) {

			rgba[ d ] = out[ s ]; rgba[ d + 1 ] = out[ s + 1 ]; rgba[ d + 2 ] = out[ s + 2 ]; rgba[ d + 3 ] = 255;

		} else if ( colorType === 4 ) {

			rgba[ d ] = rgba[ d + 1 ] = rgba[ d + 2 ] = out[ s ]; rgba[ d + 3 ] = out[ s + 1 ];

		} else if ( colorType === 0 ) {

			rgba[ d ] = rgba[ d + 1 ] = rgba[ d + 2 ] = out[ s ]; rgba[ d + 3 ] = 255;

		} else if ( colorType === 3 ) {

			const k = out[ s ] * 3;
			rgba[ d ] = palette[ k ]; rgba[ d + 1 ] = palette[ k + 1 ]; rgba[ d + 2 ] = palette[ k + 2 ];
			rgba[ d + 3 ] = trns && out[ s ] < trns.length ? trns[ out[ s ] ] : 255;

		}

	}

	return { data: new Uint8Array( rgba.buffer, rgba.byteOffset, rgba.byteLength ), width: w, height: h };

}
