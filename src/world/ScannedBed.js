// The player-home bed: a real photogrammetry scan, not a box model.
//
// `vintage_day_bed` (Poly Haven, CC0 1.0 — see public/models/props/CREDITS.md) arrives as a
// single self-contained GLB (packed by tools/props/bedpack.mjs): one mesh, PBR albedo +
// metallic/roughness textures. This module parses it with the engine's GLB loader, uploads
// the textures, and builds one shared geometry + material; Village clones it into every
// player cottage (bed position, house yaw) with a matching collider.
//
// Model space: length along X (~1.97 m), backrest/headboard at -Z (~1.13 m tall), depth
// ~0.86 m along Z — real-world metres, placed without scaling.
import {
	Mesh, Group, BufferGeometry, BufferAttribute, Matrix4, Matrix3, Vector3, Quaternion,
} from '../engine/index.js';
import { Texture } from '../engine/gpu/Texture.js';
import { generateMipmaps } from '../engine/gpu/Mipmaps.js';
import { loadGLB, decodeImage } from '../engine/loaders/GLTF.js';
import { standard } from '../materials/Materials.js';

const BASE = ( ( import.meta.env && import.meta.env.BASE_URL ) || '/' ) + 'models/props/';

function uploadTexture( img, srgb, label ) {

	const tex = new Texture( {
		label,
		width: img.width, height: img.height,
		format: srgb ? 'rgba8unorm-srgb' : 'rgba8unorm',
		mips: true,
		usage: [ 'sample', 'copyDst' ],
		sampler: 'anisoClamp',
		data: img.data,
	} );
	tex.getGPU();
	generateMipmaps( tex );
	return tex;

}

// world matrix per node + the index of the node carrying the mesh (props are static, but
// honour node TRS anyway)
function meshWorld( gltf ) {

	const N = gltf.nodes.length;
	const world = new Array( N );
	let found = - 1;
	const local = ( n ) => {

		const m = new Matrix4();
		const t = n.t || [ 0, 0, 0 ], r = n.r || [ 0, 0, 0, 1 ], s = n.s || [ 1, 1, 1 ];
		return m.compose( new Vector3( t[ 0 ], t[ 1 ], t[ 2 ] ), new Quaternion( r[ 0 ], r[ 1 ], r[ 2 ], r[ 3 ] ), new Vector3( s[ 0 ], s[ 1 ], s[ 2 ] ) );

	};
	const visit = ( i, parent ) => {

		const m = new Matrix4().multiplyMatrices( parent, local( gltf.nodes[ i ] ) );
		world[ i ] = m;
		if ( gltf.nodes[ i ].mesh !== undefined && found < 0 ) found = i;
		for ( const c of gltf.nodes[ i ].children ) visit( c, m );

	};
	for ( const r of gltf.roots ) visit( r, new Matrix4() );
	return { world, idx: found };

}

function floats( a ) {

	if ( a.array instanceof Float32Array ) return { array: a.array, itemSize: a.itemSize };
	const k = a.normalized ? 1 / ( a.componentType === 5120 ? 127 : a.componentType === 5121 ? 255 : a.componentType === 5122 ? 32767 : 65535 ) : 1;
	return { array: Float32Array.from( a.array, ( x ) => x * k ), itemSize: a.itemSize };

}

function applyPos( attr, w ) {

	const a = new BufferAttribute( attr.array, attr.itemSize );
	a.applyMatrix4( w );
	return a.array;

}

function applyNor( array, itemSize, nm ) {

	const out = new Float32Array( array.length );
	for ( let i = 0; i < array.length; i += itemSize ) {

		const x = array[ i ], y = array[ i + 1 ], z = array[ i + 2 ];
		// Matrix3 is column-major: v' = M * v
		out[ i ] = nm.elements[ 0 ] * x + nm.elements[ 3 ] * y + nm.elements[ 6 ] * z;
		out[ i + 1 ] = nm.elements[ 1 ] * x + nm.elements[ 4 ] * y + nm.elements[ 7 ] * z;
		out[ i + 2 ] = nm.elements[ 2 ] * x + nm.elements[ 5 ] * y + nm.elements[ 8 ] * z;

	}
	return out;

}

// bounds over a flat position array
function boundsOf( arr ) {

	const min = new Vector3( Infinity, Infinity, Infinity ), max = new Vector3( - Infinity, - Infinity, - Infinity );
	for ( let i = 0; i < arr.length; i += 3 ) {

		min.x = Math.min( min.x, arr[ i ] ); min.y = Math.min( min.y, arr[ i + 1 ] ); min.z = Math.min( min.z, arr[ i + 2 ] );
		max.x = Math.max( max.x, arr[ i ] ); max.y = Math.max( max.y, arr[ i + 1 ] ); max.z = Math.max( max.z, arr[ i + 2 ] );

	}
	return { min, max };

}

// Parses the bed GLB once; returns { geometry, material, bounds } shared by every cottage.
export async function buildBedModel() {

	const gltf = await loadGLB( BASE + 'vintage_day_bed.glb' );
	const { world, idx } = meshWorld( gltf );
	if ( idx < 0 ) throw new Error( 'bed GLB has no mesh node' );
	const prim = gltf.meshes[ gltf.nodes[ idx ].mesh ][ 0 ];
	const A = prim.attributes;
	if ( ! A || ! A.POSITION ) throw new Error( 'bed GLB has no POSITION' );

	const w = world[ idx ];
	const geo = new BufferGeometry();
	const pos = applyPos( floats( A.POSITION ), w );
	geo.setAttribute( 'position', new BufferAttribute( pos, 3 ) );
	if ( A.NORMAL ) {

		const n = floats( A.NORMAL );
		geo.setAttribute( 'normal', new BufferAttribute( applyNor( n.array, n.itemSize, new Matrix3().getNormalMatrix( w ) ), 3 ) );

	}
	if ( A.TEXCOORD_0 ) geo.setAttribute( 'uv', new BufferAttribute( floats( A.TEXCOORD_0 ).array, 2 ) );
	if ( prim.indices ) geo.setIndex( new BufferAttribute( prim.indices instanceof Uint8Array ? Uint16Array.from( prim.indices ) : prim.indices, 1 ) );
	if ( geo.computeBoundingSphere ) geo.computeBoundingSphere();

	// ── textures: albedo (sRGB) + metallic/roughness (linear); the scan's geometry carries the
	// shape. Image decoding can be unavailable (headless Node runs have no createImageBitmap):
	// fall back to the flat material rather than losing the bed entirely.
	let textures = {};
	try {

		const gm = ( gltf.materials || [] )[ prim.material ] || {};
		const pbr = gm.pbrMetallicRoughness || {};
		const imgs = gltf.images || [];
		const jobs = [];
		if ( pbr.baseColorTexture && imgs[ pbr.baseColorTexture.index ] ) jobs.push( pbr.baseColorTexture.index );
		if ( pbr.metallicRoughnessTexture && imgs[ pbr.metallicRoughnessTexture.index ] ) jobs.push( pbr.metallicRoughnessTexture.index );
		else jobs.push( - 1 );
		const decoded = await Promise.all( jobs.map( ( i ) => i < 0 ? null : decodeImage( imgs[ i ].bytes, imgs[ i ].mimeType ) ) );
		if ( decoded[ 0 ] ) textures.bedAlbedoTex = uploadTexture( decoded[ 0 ], true, 'bedAlbedo' );
		if ( decoded[ 1 ] ) textures.bedMRTex = uploadTexture( decoded[ 1 ], false, 'bedMR' );

	} catch ( e ) {

		console.warn( '[ScannedBed] textures unavailable, using the flat material', e );
		textures = {};

	}

	const hasTex = !! textures.bedAlbedoTex;
	const material = standard( {
		name: 'scannedBed',
		roughness: 0.82,
		metalness: 0,
		side: 'double',
		textures,
		surface: hasTex ? /* wgsl */`
	let alb = textureSample( bedAlbedoTex, smpAnisoClamp, in.uv );
	let mr = textureSample( bedMRTex, smpAnisoClamp, in.uv );
	s.albedo = alb.rgb;
	s.roughness = mr.g;
	s.metalness = mr.b;
` : undefined,
	} );

	return { geometry: geo, material, bounds: boundsOf( pos ) };

}

// One placed bed: shared geometry + material, own transform and collider. The XZ centre of
// the scan lands on (x, z), its feet on floorY, and `yaw` turns the backrest (model -Z)
// toward the cottage's back wall. Returns the holder group.
export function placeBed( { parent, model, x, z, yaw, floorY, colliders, name } ) {

	const bb = model.bounds;
	const cx = ( bb.min.x + bb.max.x ) / 2, cz = ( bb.min.z + bb.max.z ) / 2;
	const mesh = new Mesh( model.geometry, model.material );
	mesh.name = 'scannedBed_' + name;
	mesh.castShadow = true;
	mesh.receiveShadow = true;
	mesh.position.set( - cx, - bb.min.y, - cz );
	const holder = new Group();
	holder.name = 'bed_' + name;
	holder.position.set( x, floorY, z );
	holder.rotation.y = yaw;
	holder.add( mesh );
	parent.add( holder );

	if ( colliders ) {

		const hx = ( bb.max.x - bb.min.x ) / 2 * 0.95;
		const hy = ( bb.max.y - bb.min.y ) / 2;
		const hz = ( bb.max.z - bb.min.z ) / 2 * 0.95;
		colliders.addBox( new Vector3( x, floorY + hy, z ), new Vector3( hx, hy, hz ), yaw, { walkable: true, solid: true, tag: 'bed' } );

	}
	return holder;

}