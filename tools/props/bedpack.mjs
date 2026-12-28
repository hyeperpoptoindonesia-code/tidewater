// Packs a Poly Haven glTF model into a single self-contained GLB (embedded buffers +
// textures) for runtime loading in the game — no Blender, no AI generation.
//
// Run: node tools/props/bedpack.mjs [polyHavenId]
// Default id: vintage_day_bed (CC0 1.0, https://polyhaven.com/a/vintage_day_bed)
//
// Output: public/models/props/<id>.glb
import fs from 'node:fs';
import path from 'node:path';

const ID = process.argv[ 2 ] || 'vintage_day_bed';
const OUT = path.resolve( 'public/models/props', ID + '.glb' );
const RAW = path.resolve( 'tools/props/.raw', ID );
const UA = { 'User-Agent': 'tidewater-asset-fetch/1.0' };

async function getJSON( url ) {

	const r = await fetch( url, { headers: UA } );
	if ( ! r.ok ) throw new Error( url + ' -> ' + r.status );
	return r.json();

}

async function getFile( url, dest ) {

	if ( fs.existsSync( dest ) ) return dest;
	fs.mkdirSync( path.dirname( dest ), { recursive: true } );
	const r = await fetch( url, { headers: UA } );
	if ( ! r.ok ) throw new Error( url + ' -> ' + r.status );
	fs.writeFileSync( dest, Buffer.from( await r.arrayBuffer() ) );
	return dest;

}

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ktx2': 'image/ktx2' };
const pad4 = ( n ) => ( 4 - ( n % 4 ) ) % 4;

// ── 1 · fetch the glTF package ───────────────────────────────────────────────
const files = await getJSON( 'https://api.polyhaven.com/files/' + ID );
const g = files.gltf && files.gltf[ '1k' ] && files.gltf[ '1k' ].gltf;
if ( ! g ) throw new Error( 'no 1k gltf for ' + ID );
console.log( 'gltf package:', g.url );

const gltfPath = await getFile( g.url, path.join( RAW, ID + '.gltf' ) );
// every referenced file (binary buffer, textures) keeps its relative path under RAW
for ( const [ k, v ] of Object.entries( g.include || {} ) ) {

	await getFile( v.url, path.join( RAW, k ) );

}
const gltf = JSON.parse( fs.readFileSync( gltfPath, 'utf8' ) );
if ( gltf.extensionsRequired && gltf.extensionsRequired.length ) {

	console.log( 'extensionsRequired:', gltf.extensionsRequired.join( ', ' ) );

}

const dir = path.dirname( gltfPath );
const resolve = ( uri ) => path.join( dir, decodeURIComponent( uri ) );

// ── 2 · lay out the BIN chunk: [buffer0..n][images...] ───────────────────────
const binParts = [];
let binLen = 0;
const addBin = ( buf ) => {

	const p = pad4( binLen );
	if ( p ) { binParts.push( Buffer.alloc( p ) ); binLen += p; }
	binParts.push( buf );
	const off = binLen;
	binLen += buf.length;
	return off;

};

// buffers (geometry etc.)
const bufferViews = gltf.bufferViews || [];
for ( let i = 0; i < ( gltf.buffers || [] ).length; i ++ ) {

	const b = gltf.buffers[ i ];
	if ( ! b.uri ) throw new Error( 'buffer ' + i + ' has no uri' );
	const data = fs.readFileSync( resolve( b.uri ) );
	const off = addBin( data );
	b.byteOffset = undefined;
	delete b.uri;
	b.byteLength = data.length;
	// remember where this buffer's views started so we can rebase them
	for ( const v of bufferViews ) if ( v.buffer === i ) v._base = off;

}
// rebase view offsets to the packed buffer layout
for ( const v of bufferViews ) {

	if ( v._base === undefined ) throw new Error( 'bufferView ' + bufferViews.indexOf( v ) + ' references a missing buffer' );
	v.byteOffset = ( v.byteOffset || 0 ) + v._base;
	delete v._base;

}

// images: embed each as its own bufferView inside the same buffer
const images = gltf.images || [];
for ( let i = 0; i < images.length; i ++ ) {

	const im = images[ i ];
	if ( ! im.uri ) { console.log( 'image', i, 'already embedded' ); continue; }
	const data = fs.readFileSync( resolve( im.uri ) );
	const name = path.basename( im.uri );
	const mime = im.mimeType || MIME[ path.extname( im.uri ).toLowerCase() ] || 'application/octet-stream';
	const off = addBin( data );
	im.bufferView = bufferViews.length;
	bufferViews.push( { buffer: 0, byteOffset: off, byteLength: data.length } );
	im.mimeType = mime;
	delete im.uri;
	console.log( `image ${ i }: ${ name } (${ ( data.length / 1024 ).toFixed( 0 ) } kB, ${ mime })` );

}

// ── 3 · assemble the GLB ─────────────────────────────────────────────────────
gltf.buffers = ( gltf.buffers || [] ).map( ( b ) => ( { byteLength: b.byteLength } ) );
gltf.bufferViews = bufferViews;

const jsonBuf = Buffer.from( JSON.stringify( gltf ), 'utf8' );
const jsonPad = pad4( jsonBuf.length );
const jsonChunk = Buffer.concat( [ jsonBuf, Buffer.alloc( jsonPad, 0x20 ) ] );
const binPad = pad4( binLen );
const binChunk = Buffer.concat( [ ...binParts, Buffer.alloc( binPad ) ] );
const total = 12 + 8 + jsonChunk.length + 8 + binChunk.length;

const head = Buffer.alloc( 12 );
head.writeUInt32LE( 0x46546C67, 0 ); // 'glTF'
head.writeUInt32LE( 2, 4 );
head.writeUInt32LE( total, 8 );
const c0 = Buffer.alloc( 8 );
c0.writeUInt32LE( jsonChunk.length, 0 );
c0.writeUInt32LE( 0x4E4F534A, 4 ); // JSON
const c1 = Buffer.alloc( 8 );
c1.writeUInt32LE( binChunk.length, 0 );
c1.writeUInt32LE( 0x004E4942, 4 ); // BIN

fs.mkdirSync( path.dirname( OUT ), { recursive: true } );
fs.writeFileSync( OUT, Buffer.concat( [ head, c0, jsonChunk, c1, binChunk ] ) );

// ── 4 · report ───────────────────────────────────────────────────────────────
let tris = 0, verts = 0;
const min = [ Infinity, Infinity, Infinity ], max = [ - Infinity, - Infinity, - Infinity ];
for ( const m of gltf.meshes || [] ) for ( const p of m.primitives ) {

	if ( p.indices !== undefined ) tris += ( gltf.accessors[ p.indices ].count / 3 ) | 0;
	const a = gltf.accessors[ p.attributes.POSITION ];
	verts += a.count;
	for ( let k = 0; k < 3; k ++ ) {

		min[ k ] = Math.min( min[ k ], a.min[ k ] );
		max[ k ] = Math.max( max[ k ], a.max[ k ] );

	}

}
console.log( `\nwrote ${ OUT } (${ ( fs.statSync( OUT ).size / 1048576 ).toFixed( 2 ) } MB)` );
console.log( `meshes: ${( gltf.meshes || [] ).length} · verts: ${ verts } · tris: ${ tris } · materials: ${( gltf.materials || [] ).length} · images: ${ images.length }` );
console.log( `bounds (raw accessor space): [${ min.map( ( v ) => v.toFixed( 2 ) ).join( ', ' ) }] .. [${ max.map( ( v ) => v.toFixed( 2 ) ).join( ', ' ) }]` );
console.log( `size: ${( max[ 0 ] - min[ 0 ] ).toFixed( 2 )} x ${( max[ 1 ] - min[ 1 ] ).toFixed( 2 )} x ${( max[ 2 ] - min[ 2 ] ).toFixed( 2 )}` );