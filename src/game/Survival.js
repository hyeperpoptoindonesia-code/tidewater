import { Group, Mesh, Vector3, Color } from '../engine/index.js';
import { prepare, mergePrepared, box, cylinder, sphere, lathe, mat4 } from '../world/boat/GeoKit.js';
import { createPropMaterial, PAT } from './GameMaterials.js';
import { ITEMS } from './FishTable.js';
import { Vendor } from './Vendor.js';
import { interactKey } from '../core/Keybinds.js';

// Coastal life & provisions layer:
//   - A warm beach campfire lit as coastal village ambiance
//   - Loose item pickups you can toss (Q) and pick up (E)
//   - Sari's Provisions Stall in the village plaza (fresh water, food, coastal treats)
//   - Sprint fatigue drain & recovery on rest

export const CAMPFIRE = { x: 24, z: - 54 };
// Sari is behind the counter of the market stall in the village plaza.
export const SARI = { x: 40.2, z: - 114.15 };

function propGeo( parts ) {

	return mergePrepared( parts.map( ( [ g, o ] ) => prepare( g, o ) ) );

}

// ------------------------------------------------------------------ item meshes

const ITEM_BUILDERS = {
	bottle: () => ( {
		parts: [
			[ cylinder( 0.05, 0.05, 0.26, 10 ), { color: 0xbfe0e8, rough: 0.15, pattern: PAT.glass || PAT.plain } ],
			[ cylinder( 0.02, 0.035, 0.08, 8 ), { color: 0x9fc4cf, rough: 0.2, pattern: PAT.plain, matrix: mat4( 0, 0.17, 0 ) } ],
		],
		size: 0.35,
	} ),
	brackish: () => itemBottleMesh( 0x7fa8b8 ),
	water: () => itemBottleMesh( 0x9fd8e8 ),
	bread: () => ( {
		parts: [ [ sphere( 0.14, 10, 8 ), { color: 0xc99a5e, rough: 0.75, matrix: mat4( 0, 0.12, 0, 0, 0.3, 0, 1, 0.7, 1.5 ) } ] ],
		size: 0.35,
	} ),
	canned: () => ( {
		parts: [ [ cylinder( 0.07, 0.07, 0.14, 12 ), { color: 0xb8bcc2, rough: 0.35, metal: 0.7, pattern: PAT.machined } ] ],
		size: 0.25,
	} ),
	jerky: () => ( {
		parts: [ [ box( 0.18, 0.04, 0.1 ), { color: 0x8f4c42, rough: 0.85, matrix: mat4( 0, 0.04, 0 ) } ] ],
		size: 0.22,
	} ),
	coffee: () => ( {
		parts: [ [ cylinder( 0.045, 0.05, 0.22, 10 ), { color: 0x6b4b35, rough: 0.45, metal: 0.4, matrix: mat4( 0, 0.11, 0 ) } ] ],
		size: 0.28,
	} ),
	cake: () => ( {
		parts: [ [ sphere( 0.12, 10, 8 ), { color: 0xd4a450, rough: 0.75, matrix: mat4( 0, 0.08, 0, 0, 0, 0, 1, 0.65, 1 ) } ] ],
		size: 0.28,
	} ),
	coral: () => ( {
		parts: [ [ cylinder( 0.03, 0.05, 0.35, 8 ), { color: 0xc2414f, rough: 0.8, matrix: mat4( 0, 0.16, 0 ) } ] ],
		size: 0.38,
	} ),
	shell: () => ( {
		parts: [ [ sphere( 0.11, 10, 8 ), { color: 0xe6d4be, rough: 0.6, matrix: mat4( 0, 0.08, 0, 0, 0, 0, 1.2, 0.7, 0.9 ) } ] ],
		size: 0.28,
	} ),
	pearl: () => ( {
		parts: [ [ sphere( 0.07, 10, 8 ), { color: 0xf4f0e8, rough: 0.18, matrix: mat4( 0, 0.07, 0 ) } ] ],
		size: 0.18,
	} ),
	wood: () => ( {
		parts: [ [ cylinder( 0.09, 0.11, 0.9, 10 ), { color: 0x8a6a48, rough: 0.9, pattern: PAT.wood } ] ],
		size: 0.9,
	} ),
};

function itemBottleMesh( liquid ) {

	return {
		parts: [
			[ cylinder( 0.05, 0.05, 0.26, 10 ), { color: 0xbfe0e8, rough: 0.15, pattern: PAT.glass || PAT.plain } ],
			[ cylinder( 0.045, 0.045, 0.16, 10 ), { color: liquid, rough: 0.3, pattern: PAT.plain, matrix: mat4( 0, 0.0, 0 ) } ],
			[ cylinder( 0.02, 0.035, 0.08, 8 ), { color: 0x9fc4cf, rough: 0.2, pattern: PAT.plain, matrix: mat4( 0, 0.17, 0 ) } ],
		],
		size: 0.35,
	};

}

// ------------------------------------------------------------------ pickups

// Loose items on the ground: settle on the terrain, picked up with E (or tossed with Q).
export class Pickups {

	constructor( { scene, terrain, material } ) {

		this.scene = scene;
		this.terrain = terrain;
		this.material = material || createPropMaterial( 'survival' );
		this.group = new Group();
		this.group.name = 'Pickups';
		scene.add( this.group );
		this.items = []; // { mesh, x, y, z, vx, vy, vz, item, n, settled, id, remote }
		this._geoCache = new Map();
		this._seq = 0;

	}

	_geo( itemId ) {

		if ( ! this._geoCache.has( itemId ) ) {

			const b = ITEM_BUILDERS[ itemId ] || ITEM_BUILDERS.bottle;
			this._geoCache.set( itemId, propGeo( b().parts ) );

		}
		return this._geoCache.get( itemId );

	}

	spawn( x, y, z, itemId, n = 1, toss = null, opts = null ) {

		if ( this.items.length > 90 ) this.take( this.items[ 0 ] );
		const mesh = new Mesh( this._geo( itemId ), this.material );
		mesh.castShadow = true;
		mesh.rotation.y = Math.random() * Math.PI * 2;
		this.group.add( mesh );
		const it = {
			mesh, item: itemId, n,
			id: ( opts && opts.id ) || `pk${ ++ this._seq }`,
			remote: !! ( opts && opts.remote ),
			x, y: y + 0.4, z,
			vx: toss ? toss.x : ( Math.random() - 0.5 ) * 1.6,
			vy: toss ? toss.y : 2.2 + Math.random(),
			vz: toss ? toss.z : ( Math.random() - 0.5 ) * 1.6,
			settled: false, age: 0,
		};
		mesh.position.set( x, y + 0.4, z );
		this.items.push( it );
		return it;

	}

	update( dt ) {

		for ( const it of this.items ) {

			it.age += dt;
			if ( ! it.settled ) {

				it.vy -= 9.8 * dt;
				it.x += it.vx * dt; it.y += it.vy * dt; it.z += it.vz * dt;
				const g = this.terrain.heightAt( it.x, it.z );
				if ( it.y <= g + 0.08 && it.vy < 0 ) {

					it.y = g + 0.08;
					it.settled = true;
					it.vx = it.vy = it.vz = 0;

				}

			} else {

				it.mesh.rotation.y += dt * 0.4;

			}
			it.mesh.position.set( it.x, it.y, it.z );

		}

	}

	nearest( pos, range ) {

		let best = null, bd = range * range;
		for ( const it of this.items ) {

			const dx = it.x - pos.x, dz = it.z - pos.z, dy = it.y - pos.y;
			const d2 = dx * dx + dz * dz + dy * dy * 0.4;
			if ( d2 < bd ) { bd = d2; best = it; }

		}
		return best;

	}

	take( it ) {

		const i = this.items.indexOf( it );
		if ( i >= 0 ) this.items.splice( i, 1 );
		this.group.remove( it.mesh );

	}

	removeById( id ) {

		const it = this.items.find( ( i ) => i.id === id );
		if ( it ) { this.take( it ); return true; }
		return false;

	}

}

// ------------------------------------------------------------------ campfire

// Peaceful beach campfire ambiance near the shoreline.
export class Campfire {

	constructor( { scene, terrain, colliders, localLights, lit = true } ) {

		const y = terrain.heightAt( CAMPFIRE.x, CAMPFIRE.z );
		this.x = CAMPFIRE.x;
		this.z = CAMPFIRE.z;
		this.y = y;
		this.lit = lit;
		this.t = 0;
		const P = [];
		const add = ( g, o ) => P.push( prepare( g, o ) );
		for ( let i = 0; i < 9; i ++ ) {

			const a = i / 9 * Math.PI * 2;
			add( sphere( 0.11 + ( i % 3 ) * 0.03, 7, 5 ), {
				color: [ 0x77797c, 0x8d8f92, 0x6a6d70 ][ i % 3 ], rough: 0.95,
				matrix: mat4( Math.cos( a ) * 0.55, 0.08, Math.sin( a ) * 0.55, i, 0.3, 0, 0.8, 0.7, 0.8 ),
			} );

		}
		for ( let i = 0; i < 3; i ++ ) {

			const a = i / 3 * Math.PI * 2 + 0.5;
			add( cylinder( 0.05, 0.06, 0.85, 7 ), {
				color: 0x4a3423, rough: 0.9, pattern: PAT.wood,
				matrix: mat4( Math.cos( a ) * 0.2, 0.3, Math.sin( a ) * 0.2, 0, 0, Math.cos( a ) * 0.5, Math.sin( a ) * 0.5, 1 ),
			} );

		}
		for ( let i = 0; i < 2; i ++ ) add( cylinder( 0.04, 0.04, 0.5, 6 ), { color: 0x1d1712, rough: 1, matrix: mat4( i * 0.12 - 0.06, 0.1, i * 0.1, Math.PI / 2, i, 0 ) } );
		this.group = new Group();
		this.group.name = 'Campfire';
		this.group.position.set( this.x, y, this.z );
		const mesh = new Mesh( mergePrepared( P ), createPropMaterial( 'campfire' ) );
		mesh.castShadow = true;
		this.group.add( mesh );
		scene.add( this.group );

		const flameMat = createPropMaterial( 'flame' );
		flameMat.emissive = new Color( 1.0, 0.45, 0.12 );
		flameMat.emissiveIntensity = 2.2;
		const f1 = new Mesh( propGeo( [ [ lathe( [ [ 0.001, 0 ], [ 0.16, 0.18 ], [ 0.1, 0.42 ], [ 0.001, 0.62 ] ], 8 ), { color: 0xff8a2a, rough: 0.6 } ] ] ), flameMat );
		const f2 = new Mesh( propGeo( [ [ lathe( [ [ 0.001, 0 ], [ 0.09, 0.12 ], [ 0.06, 0.3 ], [ 0.001, 0.42 ] ], 8 ), { color: 0xffd76a, rough: 0.6 } ] ] ), flameMat );
		f1.position.y = 0.12;
		f2.position.y = 0.16;
		f1.name = 'flameOuter';
		f2.name = 'flameInner';
		this.group.add( f1, f2 );
		this.flames = [ f1, f2 ];
		this.setLit( lit );

		if ( colliders ) colliders.addCylinder( this.x, this.z, 0.75, y - 0.2, y + 0.5, { tag: 'campfire' } );
		if ( localLights ) {

			this.light = localLights.add( {
				position: new Vector3( this.x, y + 0.7, this.z ),
				color: new Color( 1.0, 0.55, 0.25 ),
				intensity: 9, range: 14, flicker: 0.22,
				entry: { on: this.lit, always: true },
			} );

		}

	}

	setLit( on ) {

		this.lit = on;
		if ( this.light && this.light.entry ) this.light.entry.on = on;
		for ( const f of this.flames ) f.visible = on;

	}

	update( dt ) {

		if ( ! this.lit ) return;
		this.t += dt;
		const s = 1 + Math.sin( this.t * 11 ) * 0.12 + Math.sin( this.t * 23 + 1 ) * 0.08;
		this.flames[ 0 ].scale.set( s, 1 + Math.sin( this.t * 13 ) * 0.15, s );
		this.flames[ 1 ].scale.set( s * 0.9, 1 + Math.sin( this.t * 17 + 2 ) * 0.18, s * 0.9 );
		this.flames[ 0 ].rotation.y += dt * 2;
		this.flames[ 1 ].rotation.y -= dt * 3;

	}

}

// ------------------------------------------------------------------ controller

export class Survival {

	constructor( game ) {

		this.game = game;
		const app = game.app;
		this.pickups = new Pickups( { scene: app.scene, terrain: app.terrainData, material: game.stand.material } );
		this.campfire = new Campfire( {
			scene: app.scene, terrain: app.terrainData, colliders: app.colliders,
			localLights: app.localLights, lit: true,
		} );
		const tx = SARI.x, tz = SARI.z;
		const base = ( ( import.meta.env && import.meta.env.BASE_URL ) || '/' );
		this.vendor = new Vendor( {
			name: 'Sari · Provisions Stall', kind: 'shop',
			position: new Vector3( tx, app.terrainData.heightAt( tx, tz ), tz ),
			yaw: Math.atan2( 41.5 - tx, - 110.8 - tz ),
			radius: 2.8,
			greeting: 'Morning! Fresh water, warm bread and tinned fish — stock up before you cast off.',
			idle: 'Fresh coastal provisions at the plaza stall.',
			material: game.stand.material,
			character: {
				url: base + 'models/characters/villagers/npc_sari.glb',
				idle: 'idle_neutral_01', talk: 'gestic_talk_relaxed_01', greet: 'wave_01',
			},
		} );
		this.vendor.sells = [];
		this.vendor.items = [ 'water', 'bread', 'canned' ];
		this.vendor.tierItems = { 2: [ 'jerky' ], 3: [ 'coffee', 'cake' ] };
		app.scene.add( this.vendor.group );
		game.vendors.push( this.vendor );
		this._pkSeq = 0;

	}

	dropPickup( x, y, z, itemId, n = 1, toss = null ) {

		const net = this.game.app?.net;
		const id = net?.connected ? `${ net.sid }:p${ ++ this._pkSeq }` : null;
		const it = this.pickups.spawn( x, y, z, itemId, n, toss, id ? { id } : null );
		if ( id ) net.sendEvent( {
			k: 'pk', id, item: itemId, n,
			p: [ + x.toFixed( 2 ), + y.toFixed( 2 ), + z.toFixed( 2 ) ],
			t: toss ? [ toss.x, toss.y, toss.z ] : null,
		} );
		return it;

	}

	spawnRemote( ev ) {

		if ( ! ev || typeof ev.id !== 'string' || ev.id.length > 48 ) return;
		if ( ! ITEMS[ ev.item ] || this.pickups.items.some( ( i ) => i.id === ev.id ) ) return;
		const p = ev.p;
		if ( ! Array.isArray( p ) || p.length < 3 || ! p.every( Number.isFinite ) ) return;
		const toss = Array.isArray( ev.t ) && ev.t.length === 3 && ev.t.every( Number.isFinite )
			? { x: ev.t[ 0 ], y: ev.t[ 1 ], z: ev.t[ 2 ] } : null;
		const n = Math.max( 1, Math.min( 99, Math.floor( ev.n ) || 1 ) );
		this.pickups.spawn( p[ 0 ], p[ 1 ], p[ 2 ], ev.item, n, toss, { id: ev.id, remote: true } );

	}

	removeRemote( id ) {

		if ( typeof id === 'string' ) this.pickups.removeById( id );

	}

	_announceGone( pk ) {

		const net = this.game.app?.net;
		if ( net?.connected && pk?.id ) net.sendEvent( { k: 'pkx', id: pk.id } );

	}

	update( dt, p, inp ) {

		this.pickups.update( dt );
		this.campfire.update( dt );

		// fatigue builds while sprinting and eases naturally at a walking pace or rest
		const s = this.game.state;
		let d = - 2.4 * dt;
		if ( p && p.mode === 'walk' && inp ) {

			const sprint = inp.down( 'sprint' );
			const moving = inp.down( 'forward' ) || inp.down( 'left' ) || inp.down( 'back' ) || inp.down( 'right' ) || inp.down( 'ArrowUp' ) || inp.down( 'ArrowDown' ) || inp.down( 'ArrowLeft' ) || inp.down( 'ArrowRight' );
			if ( sprint && moving ) d += 5.0 * dt;

		}
		s.fatigue = Math.max( 0, Math.min( 100, s.fatigue + d ) );
		if ( p && p.mode === 'walk' ) p.speedMul = s.fatigue >= 80 ? 0.78 : s.fatigue >= 50 ? 0.9 : 1;

	}

	interact( inp, p ) {

		const game = this.game, s = game.state;
		const hud = game.hud;
		if ( p.mode !== 'walk' || game.fight || game._sleep || game._blackout ) return false;
		if ( hud && ( hud.invOpen || hud.standOpen || hud.catchOpen ) ) return false;
		if ( game._cardDismissed ) return false;
		if ( this.vendor && this.vendor.inRange( p.position ) ) return false;
		if ( p.prompt ) return false;

		// loose pickups on the ground
		const pk = this.pickups.nearest( p.position, 1.7 );
		if ( pk ) {

			const it = ITEMS[ pk.item ];
			if ( ! p.prompt ) p.prompt = { key: interactKey(), text: `Pick up ${ it ? it.name : pk.item }${ pk.n > 1 ? ` ×${ pk.n }` : '' }` };
			if ( inp.hit( 'interact' ) ) {

				const f = s.addItem( pk.item, pk.n );
				if ( f ) {

					this.pickups.take( pk );
					this._announceGone( pk );
					game.toast( `+${ it ? it.name : pk.item }${ pk.n > 1 ? ` ×${ pk.n }` : '' }`, 1600 );

				} else game.toast( 'No room in your backpack', 2000 );

			}
			return true;

		}

		// beach campfire ambiance
		const cd = Math.hypot( p.position.x - this.campfire.x, p.position.z - this.campfire.z );
		if ( cd < 2.8 ) {

			if ( s.countOf( 'brackish' ) > 0 ) {

				if ( ! p.prompt ) p.prompt = { key: interactKey(), text: 'Boil seawater into fresh water' };
				if ( inp.hit( 'interact' ) ) {

					s.removeItems( 'brackish', 1 );
					s.addItem( 'water', 1 );
					game.toast( '+Fresh water — drink it from your backpack (I)', 2400 );

				}

			} else if ( ! p.prompt ) {

				p.prompt = { key: '…', text: 'Warm beach campfire · coastal gathering spot' };

			}
			return true;

		}

		return false;

	}

}
