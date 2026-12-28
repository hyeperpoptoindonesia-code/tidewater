// NPC appearance test: builds the terrain + ground, spawns the Villagers system, waits for
// every roster GLB to arrive, then renders the whole lineup (idle / walk / sit clips) close up.
//   node test/npc-lineup.mjs [outPrefix=C:/tmp/claude-npc-] [only=name,name]
import './headless.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { worldHarness, done } from './world-harness.mjs';
import { decodePNG } from './png-decode.mjs';
import { TerrainData } from '../src/world/TerrainData.js';
import { Colliders } from '../src/world/Colliders.js';
import { Villagers } from '../src/game/Villagers.js';
import { Material } from '../src/engine/render/Material.js';

// headless asset hook: loadGLB reads model files straight out of public/
const PUB = fileURLToPath( new URL( '../public', import.meta.url ) );
globalThis.__assetFile ??= async ( url ) => {

	const rel = String( url ).replace( /^[./]+/, '' ).split( '?' )[ 0 ];
	const b = readFileSync( join( PUB, rel ) );
	return b.buffer.slice( b.byteOffset, b.byteOffset + b.byteLength );

};

// embedded texture PNGs -> RGBA8 (Node has no createImageBitmap)
globalThis.__assetImage ??= async ( bytes, mime ) => {

	if ( mime !== 'image/png' ) throw new Error( 'npc-lineup: unsupported texture ' + mime );
	return decodePNG( bytes );

};

const OUT = process.argv[ 2 ] || 'C:/tmp/claude-npc-';
const ONLY = process.argv[ 3 ] ? process.argv[ 3 ].split( ',' ) : null;

const H = await worldHarness( { width: 2560, height: 1267, sun: [ 0.55, 0.5, 0.45 ] } );

const terrain = new TerrainData();
const colliders = new Colliders();

// coarse heightfield ground (same trick as world-village.mjs)
const x0 = - 30, x1 = 130, z0 = - 190, z1 = 60, step = 0.5;
const nx = Math.round( ( x1 - x0 ) / step ) + 1, nz = Math.round( ( z1 - z0 ) / step ) + 1;
const pos = new Float32Array( nx * nz * 3 );
const nrm = new Float32Array( nx * nz * 3 );
for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

	const x = x0 + i * step, z = z0 + j * step, k = ( j * nx + i ) * 3;
	pos[ k ] = x; pos[ k + 1 ] = terrain.heightAt( x, z ); pos[ k + 2 ] = z;
	const hx = terrain.heightAt( x + 0.25, z ) - terrain.heightAt( x - 0.25, z );
	const hz = terrain.heightAt( x, z + 0.25 ) - terrain.heightAt( x, z - 0.25 );
	const l = Math.hypot( hx, 0.5, hz );
	nrm[ k ] = - hx / l; nrm[ k + 1 ] = 0.5 / l; nrm[ k + 2 ] = - hz / l;

}

const idx = new Uint32Array( ( nx - 1 ) * ( nz - 1 ) * 6 );
let o = 0;
for ( let j = 0; j < nz - 1; j ++ ) for ( let i = 0; i < nx - 1; i ++ ) {

	const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
	idx[ o ++ ] = a; idx[ o ++ ] = c; idx[ o ++ ] = b; idx[ o ++ ] = b; idx[ o ++ ] = c; idx[ o ++ ] = d;

}

const geo = new H.E.BufferGeometry();
geo.setAttribute( 'position', new H.E.BufferAttribute( pos, 3 ) );
geo.setAttribute( 'normal', new H.E.BufferAttribute( nrm, 3 ) );
geo.setIndex( new H.E.BufferAttribute( idx, 3 ) );
const ground = new H.E.Mesh( geo, new Material( { name: 'ground', roughness: 0.95, color: 0xb9ac91 } ) );
ground.receiveShadow = true;
ground.frustumCulled = false;
H.scene.add( ground );

const villagers = new Villagers( { scene: H.scene, terrain, colliders, village: null } );
H.scene.add( villagers.group );

// wait for every GLB (real or fallback) to attach
{

	const t0 = Date.now();
	while ( Date.now() - t0 < 20000 && villagers.agents.some( ( a ) => ! a.model ) ) await new Promise( ( r ) => setTimeout( r, 100 ) );
	const missing = villagers.agents.filter( ( a ) => ! a.model ).map( ( a ) => a.name || '?' );
	console.log( 'models:', villagers.agents.filter( ( a ) => a.model ).length + '/' + villagers.agents.length, missing.length ? 'STILL STAND-IN: ' + missing.join( ',' ) : '' );

}

// ---- arrange in a row on open ground, facing +Z (toward the camera)
const SPACING = 2.1, Z = - 100;
const n = villagers.agents.length;
const cx = 45;
const clips = [ 'idle_neutral_01', 'walk_neutral_01', 'sit_chair_idle_neutral_01', 'wave_01' ];
const pick = [ 0, 0, 1, 2, 0, 1, 2, 0, 1, 3 ]; // per-agent clip for the "states" shot

villagers.agents.forEach( ( a, i ) => {

	const x = cx + ( i - ( n - 1 ) / 2 ) * SPACING;
	a.group.position.set( x, terrain.heightAt( x, Z ), Z );
	a.group.rotation.y = 0; // models face +Z, the camera sits on the +Z side
	a.group.visible = true;
	if ( a.model ) {

		a.model.play( clips[ 0 ], { fade: 0, loop: true } );
		a.model.update( 0.5 );

	}

} );

const rowView = { pos: [ cx, terrain.heightAt( cx, Z ) + 2.0, Z + 14 ], target: [ cx, terrain.heightAt( cx, Z ) + 0.9, Z ], fov: 45 };
const closeView = { pos: [ cx - ( n - 1 ) / 2 * SPACING, terrain.heightAt( cx, Z ) + 1.5, Z + 3.2 ], target: [ cx - ( n - 1 ) / 2 * SPACING, terrain.heightAt( cx, Z ) + 0.95, Z ], fov: 40 };

await new Promise( ( r ) => setTimeout( r, 300 ) );

if ( ! ONLY || ONLY.includes( 'idle' ) ) await H.shot( OUT + 'idle.png', rowView );
if ( ! ONLY || ONLY.includes( 'close' ) ) await H.shot( OUT + 'close.png', closeView );

if ( ! ONLY || ONLY.includes( 'states' ) ) {

	villagers.agents.forEach( ( a, i ) => {

		if ( ! a.model ) return;
		a.model.play( clips[ pick[ i ] ], { fade: 0, loop: true } );
		a.model.update( pick[ i ] === 1 ? 0.35 : 0.6 );

	} );
	await H.shot( OUT + 'states.png', rowView );

}

if ( ! ONLY || ONLY.includes( 'fish' ) ) {

	// seated fishing: fake pier bench near the shoreline so the float lands in water
	const a = villagers.agents[ 0 ];
	const fx = cx + 6;
	let fz = Z, gy = terrain.heightAt( fx, Z );
	for ( let z = Z + 40; z > Z - 80; z -= 0.5 ) {

		const h = terrain.heightAt( fx, z );
		if ( h > 0.15 && h < 1.2 ) { fz = z; gy = h; break; }

	}

	a.position.set( fx, gy, fz );
	a.group.position.set( fx, gy, fz );
	a.state = 'fish';
	a.seat = { x: fx, z: fz, floorY: gy, y: gy + 0.45, yaw: 0 };
	a.sitBlend = 1;
	a.yaw = 0;
	a._ensureGear();
	if ( a.model ) {

		a.model.play( a.clips.sit, { fade: 0, loop: true } );
		a.model.update( 0.7 );
		console.log( 'fish agent', a.name, 'clips=', Object.values( a.clips ).join( '|' ), 'current=', a.model.current,
			'layers=', a.model.layers.map( ( l ) => l.clip.name + ':' + l.weight.toFixed( 2 ) + '@' + l.time.toFixed( 2 ) ).join( ',' ) );

	}
	a._updateFishing( 0.016 );
	a._gear.group.visible = true;
	a._gear.lineMesh.visible = true;
	a._gear.lineMat.uniforms.lineShow.value = 1;
	await H.shot( OUT + 'fish.png', { pos: [ fx + 2.3, gy + 1.4, fz + 2.4 ], target: [ fx, gy + 0.7, fz ], fov: 42 } );

}

await done();
