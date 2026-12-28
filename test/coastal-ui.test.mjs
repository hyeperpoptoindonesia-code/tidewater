import test from 'node:test';
import assert from 'node:assert/strict';
import { QUESTS, SideQuests } from '../src/game/SideQuests.js';
import { WORLD } from '../src/world/WorldLayout.js';
import { ITEMS, FISH_IDS } from '../src/game/FishTable.js';
import { GameState } from '../src/game/GameState.js';
import { STORY_STAGE } from '../src/game/StoryMission.js';

test( 'SideQuests removes crafting and building quests and opens with coastal fishing', () => {

	const legacyIds = [ 'firstFire', 'timberStack', 'stoneByStone', 'raiseWalls', 'stockedLarder' ];
	for ( const id of legacyIds ) {

		assert.equal( QUESTS.some( ( q ) => q.id === id ), false, `${ id } should not exist in QUESTS` );

	}

	const mem = new Map();
	const storage = { getItem: ( k ) => mem.get( k ) ?? null, setItem: ( k, v ) => mem.set( k, v ) };
	const state = new GameState( storage );
	const game = { state, guide: { seen: { storyStage: STORY_STAGE.COMPLETE } }, toast() {}, app: null };
	const sq = new SideQuests( game, storage );
	const card = sq.update( 1 / 60 );
	assert.equal( card?.key, 'intro:bigFish' );
	assert.equal( sq.active, 'bigFish' );

} );

test( 'WORLD preserves cottage A through H ownership slots', () => {

	assert.deepEqual( WORLD.playerHomes, [ 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H' ] );

} );

test( 'Coastal provisions and 18-species fish catalogue are intact without crafting tools for sale', () => {

	assert.equal( FISH_IDS.length, 18 );

	for ( const id of [ 'water', 'bread', 'canned', 'jerky', 'coffee', 'cake' ] ) {

		assert.ok( ITEMS[ id ], `Missing provision ${ id }` );
		assert.ok( Number.isFinite( ITEMS[ id ].price ) && ITEMS[ id ].price > 0, `${ id } must have a shop price` );
		assert.ok( ITEMS[ id ].food > 0 || ITEMS[ id ].drink > 0, `${ id } must replenish food or drink` );

	}

	for ( const legacy of [ 'axe', 'pickaxe', 'lighter' ] ) {

		if ( ITEMS[ legacy ] ) assert.equal( ITEMS[ legacy ].price, undefined, `${ legacy } must not be sold in shop` );

	}

} );
