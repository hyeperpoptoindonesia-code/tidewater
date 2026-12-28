import test from 'node:test';
import assert from 'node:assert/strict';
import {
	CONTROL_MODES,
	normalizeControlMode,
	loadControlMode,
	saveControlMode,
	stickAxes,
	axesToMoveState,
} from '../src/core/ControlMode.js';
import { Input } from '../src/core/Input.js';

function createMemoryStorage() {

	const map = new Map();
	return {
		getItem( k ) { return map.has( k ) ? map.get( k ) : null; },
		setItem( k, v ) { map.set( k, String( v ) ); },
	};

}

test( 'control mode normalizes and persists safely', () => {

	assert.equal( normalizeControlMode( 'keypad' ), CONTROL_MODES.KEYPAD );
	assert.equal( normalizeControlMode( 'mouse' ), CONTROL_MODES.MOUSE );
	assert.equal( normalizeControlMode( 'unknown' ), CONTROL_MODES.MOUSE );

	const store = createMemoryStorage();
	assert.equal( loadControlMode( store ), CONTROL_MODES.MOUSE );
	assert.equal( saveControlMode( 'keypad', store ), CONTROL_MODES.KEYPAD );
	assert.equal( loadControlMode( store ), CONTROL_MODES.KEYPAD );

} );

test( 'stickAxes applies deadzone and clamps magnitude inside maxRadius', () => {

	const center = stickAxes( 0, 0, 40 );
	assert.deepEqual( center, { x: 0, y: 0, mag: 0, clampedX: 0, clampedY: 0 } );

	const dead = stickAxes( 3, 2, 40, 0.14 );
	assert.equal( dead.x, 0 );
	assert.equal( dead.y, 0 );
	assert.equal( dead.mag, 0 );

	const outer = stickAxes( 100, 0, 40 );
	assert.ok( Math.abs( outer.x - 1 ) < 1e-6 );
	assert.equal( outer.y, 0 );
	assert.ok( Math.abs( outer.mag - 1 ) < 1e-6 );
	assert.ok( Math.abs( outer.clampedX - 40 ) < 1e-6 );

} );

test( 'axesToMoveState maps forward/back/strafe and outer forward sprint', () => {

	const rest = axesToMoveState( 0, 0 );
	assert.deepEqual( rest, { forward: false, back: false, left: false, right: false, sprint: false } );

	const sprintUp = axesToMoveState( 0, - 0.95 );
	assert.equal( sprintUp.forward, true );
	assert.equal( sprintUp.sprint, true );

	const gentleDiag = axesToMoveState( 0.5, 0.5 );
	assert.equal( gentleDiag.right, true );
	assert.equal( gentleDiag.back, true );
	assert.equal( gentleDiag.sprint, false );

} );

test( 'Input integrates virtual stick, action hits, virtual mouse, and look without DOM', () => {

	const inp = new Input( null );
	inp.setControlMode( CONTROL_MODES.KEYPAD, false );
	assert.equal( inp.controlMode, CONTROL_MODES.KEYPAD );

	inp.setVirtualStick( 0, - 0.95 );
	const ax = inp.moveAxes();
	assert.ok( ax.y > 0.9 );
	assert.equal( inp.down( 'forward' ), true );
	assert.equal( inp.down( 'sprint' ), true );

	inp.setVirtualAction( 'interact', true );
	assert.equal( inp.down( 'interact' ), true );
	assert.equal( inp.hit( 'interact' ), true );
	inp.endFrame();
	assert.equal( inp.hit( 'interact' ), false );
	assert.equal( inp.down( 'interact' ), true );

	inp.setVirtualMouse( 0, true );
	assert.equal( inp.virtualLmb, true );
	inp.addVirtualLook( 14, - 6 );
	const look = inp.consumeLook();
	assert.deepEqual( look, { x: 14, y: - 6 } );

	inp.clearVirtual();
	assert.equal( inp.virtualLmb, false );
	assert.equal( inp.down( 'forward' ), false );
	assert.equal( inp.down( 'interact' ), false );

} );
