// Dev helper: inspect the packed bed GLB (structure, material wiring, orientation).
import fs from 'node:fs';

const b = fs.readFileSync( 'public/models/props/vintage_day_bed.glb' );
const dv = new DataView( b.buffer, b.byteOffset, b.byteLength );
console.log( 'magic:', dv.getUint32( 0, true ).toString( 16 ), 'version:', dv.getUint32( 4, true ), 'total:', dv.getUint32( 8, true ), 'file:', b.length );
const len0 = dv.getUint32( 12, true ), type0 = dv.getUint32( 16, true ).toString( 16 );
console.log( 'chunk0: len', len0, 'type', type0 );
const j = JSON.parse( new TextDecoder().decode( new Uint8Array( b.buffer, b.byteOffset + 20, len0 ) ) );
console.log( 'json keys:', Object.keys( j ).join( ', ' ) );
console.log( 'meshes:', j.meshes ? j.meshes.length : 'MISSING', 'materials:', j.materials ? j.materials.length : 'MISSING', 'images:', j.images ? j.images.length : 'MISSING' );
if ( j.materials ) console.log( 'material0:', JSON.stringify( j.materials[ 0 ] ).slice( 0, 700 ) );
if ( j.images ) j.images.forEach( ( im, i ) => console.log( `image${ i }:`, JSON.stringify( im ) ) );
const mesh = j.meshes && j.meshes[ 0 ];
const prim = mesh && mesh.primitives && mesh.primitives[ 0 ];
if ( prim ) {

	console.log( 'attrs:', Object.keys( prim.attributes ).join( ', ' ), 'material:', prim.material, 'indices:', prim.indices );
	const acc = j.accessors[ prim.attributes.POSITION ];
	console.log( 'POS count:', acc.count, 'min:', acc.min, 'max:', acc.max );
	// find the BIN chunk
	let p = 12 + 8 + len0;
	const len1 = dv.getUint32( p, true ), type1 = dv.getUint32( p + 4, true ).toString( 16 );
	console.log( 'chunk1: len', len1, 'type', type1 );
	const binOff = p + 8;
	const view = j.bufferViews[ acc.bufferView ];
	console.log( 'pos bufferView:', JSON.stringify( view ) );
	const arr = new Float32Array( b.buffer, b.byteOffset + binOff + view.byteOffset, acc.count * 3 );
	// orientation: where are the tall vertices (headboard / backrest)?
	const hiX = {}, hiZ = {};
	let maxY = - Infinity;
	for ( let i = 0; i < acc.count; i ++ ) {

		const x = arr[ i * 3 ], y = arr[ i * 3 + 1 ], z = arr[ i * 3 + 2 ];
		if ( y > maxY ) maxY = y;
		if ( y > 0.85 ) {

			const xb = Math.round( x * 2 ) / 2, zb = Math.round( z * 2 ) / 2;
			hiX[ xb ] = ( hiX[ xb ] || 0 ) + 1;
			hiZ[ zb ] = ( hiZ[ zb ] || 0 ) + 1;

		}

	}
	console.log( 'maxY:', maxY.toFixed( 2 ) );
	console.log( 'tall(>0.85) by X bucket:', JSON.stringify( hiX ) );
	console.log( 'tall(>0.85) by Z bucket:', JSON.stringify( hiZ ) );

}