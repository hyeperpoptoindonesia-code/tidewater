// Generates public/models/whale/humpback_height.png (the relief map the whale manifest
// references but this build ships without). Derives it from the baked albedo's luminance.
//
// Run: node whaleheight.mjs
//
// The PNG decoder below is copied from src/world/marine/WhaleTextures.js (decodePNG) so the
// output is guaranteed to satisfy the game's strict "8-bit RGBA, non-interlaced" decoder.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SRC = 'public/models/whale/humpback_albedo.png';
const OUT = 'public/models/whale/humpback_height.png';

// ── minimal PNG decode (8-bit RGBA, non-interlaced, all five filters) ─────────
async function decodePNG( buffer ) {

	const u8 = new Uint8Array( buffer );
	const dv = new DataView( buffer );
	let p = 8;
	let width = 0, height = 0;
	const idat = [];
	while ( p < u8.length ) {

		const len = dv.getUint32( p );
		const type = String.fromCharCode( u8[ p + 4 ], u8[ p + 5 ], u8[ p + 6 ], u8[ p + 7 ] );
		if ( type === 'IHDR' ) {

			width = dv.getUint32( p + 8 );
			height = dv.getUint32( p + 12 );
			if ( u8[ p + 16 ] !== 8 || u8[ p + 17 ] !== 6 || u8[ p + 20 ] !== 0 ) throw new Error( 'decodePNG: expects 8-bit RGBA, non-interlaced' );

		} else if ( type === 'IDAT' ) idat.push( u8.subarray( p + 8, p + 8 + len ) );
		else if ( type === 'IEND' ) break;
		p += 12 + len;

	}

	const stream = new Blob( idat ).stream().pipeThrough( new DecompressionStream( 'deflate' ) );
	const raw = new Uint8Array( await new Response( stream ).arrayBuffer() );
	const stride = width * 4;
	const out = new Uint8Array( stride * height );
	for ( let y = 0; y < height; y ++ ) {

		const f = raw[ y * ( stride + 1 ) ];
		const src = y * ( stride + 1 ) + 1, dst = y * stride, prev = dst - stride;
		if ( f === 0 ) out.set( raw.subarray( src, src + stride ), dst );
		else if ( f === 2 ) {

			if ( y === 0 ) out.set( raw.subarray( src, src + stride ), dst );
			else for ( let x = 0; x < stride; x ++ ) out[ dst + x ] = ( raw[ src + x ] + out[ prev + x ] ) & 255;

		} else {

			for ( let x = 0; x < stride; x ++ ) {

				const a = x >= 4 ? out[ dst + x - 4 ] : 0, b = y > 0 ? out[ prev + x ] : 0, c = x >= 4 && y > 0 ? out[ prev + x - 4 ] : 0;
				let v = raw[ src + x ];
				if ( f === 1 ) v += a;
				else if ( f === 3 ) v += ( a + b ) >> 1;
				else if ( f === 4 ) {

					const pp = a + b - c, pa = Math.abs( pp - a ), pb = Math.abs( pp - b ), pc = Math.abs( pp - c );
					v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;

				}

				out[ dst + x ] = v & 255;

			}

		}

	}

	return { width, height, data: out };

}

// ── minimal PNG encode (8-bit RGBA, filter 0) ────────────────────────────────
const CRC_TABLE = (() => {

	const t = new Uint32Array( 256 );
	for ( let n = 0; n < 256; n ++ ) {

		let c = n;
		for ( let k = 0; k < 8; k ++ ) c = c & 1 ? 0xEDB88320 ^ ( c >>> 1 ) : c >>> 1;
		t[ n ] = c >>> 0;

	}
	return t;

} )();

function crc32( buf ) {

	let c = 0xFFFFFFFF;
	for ( let i = 0; i < buf.length; i ++ ) c = CRC_TABLE[ ( c ^ buf[ i ] ) & 255 ] ^ ( c >>> 8 );
	return ( c ^ 0xFFFFFFFF ) >>> 0;

}

function chunk( type, data ) {

	const out = Buffer.alloc( 12 + data.length );
	out.writeUInt32BE( data.length, 0 );
	out.write( type, 4, 'ascii' );
	data.copy( out, 8 );
	out.writeUInt32BE( crc32( out.subarray( 4, 8 + data.length ) ), 8 + data.length );
	return out;

}

function encodePNG( width, height, rgba ) {

	const ihdr = Buffer.alloc( 13 );
	ihdr.writeUInt32BE( width, 0 );
	ihdr.writeUInt32BE( height, 4 );
	ihdr[ 8 ] = 8;  // bit depth
	ihdr[ 9 ] = 6;  // color type RGBA
	// compression/filter/interlace = 0
	const stride = width * 4;
	const raw = Buffer.alloc( ( stride + 1 ) * height );
	for ( let y = 0; y < height; y ++ ) {

		raw[ y * ( stride + 1 ) ] = 0; // filter: None
		Buffer.from( rgba.buffer, rgba.byteOffset + y * stride, stride ).copy( raw, y * ( stride + 1 ) + 1 );

	}
	return Buffer.concat( [
		Buffer.from( [ 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A ] ),
		chunk( 'IHDR', ihdr ),
		chunk( 'IDAT', zlib.deflateSync( raw, { level: 9 } ) ),
		chunk( 'IEND', Buffer.alloc( 0 ) ),
	] );

}

// ── derive the height map ────────────────────────────────────────────────────
const srcBuf = fs.readFileSync( SRC );
const img = await decodePNG( srcBuf.buffer.slice( srcBuf.byteOffset, srcBuf.byteOffset + srcBuf.byteLength ) );
console.log( `albedo: ${ img.width }x${ img.height }` );

const out = new Uint8Array( img.width * img.height * 4 );
for ( let i = 0, p = 0; i < img.width * img.height; i ++, p += 4 ) {

	const lum = 0.2126 * img.data[ p ] + 0.7152 * img.data[ p + 1 ] + 0.0722 * img.data[ p + 2 ];
	const h = Math.max( 0, Math.min( 255, Math.round( lum ) ) );
	out[ p ] = h;
	out[ p + 1 ] = h;
	out[ p + 2 ] = h;
	out[ p + 3 ] = 255;

}

const file = path.resolve( OUT );
fs.writeFileSync( file, encodePNG( img.width, img.height, out ) );
console.log( `wrote ${ file } (${ ( fs.statSync( file ).size / 1024 ).toFixed( 0) } kB)` );