// Tidewater Electron preload — bridges the game's localStorage saves to disk.
//
// Runs in the page's main world BEFORE any game script, so:
//   1. it seeds localStorage from Documents/Tidewater/saves.json (disk wins), and
//   2. it mirrors every localStorage write/remove to the main process, which
//      persists it into the save file (atomic, debounced).
//
// In a normal browser this file never loads and the game behaves exactly as before.
'use strict';

const { ipcRenderer } = require( 'electron' );

( () => {

	let ls = null;
	try {

		ls = window.localStorage;

	} catch {

		return; // storage blocked (private mode etc.) — nothing to mirror

	}

	// 1 · collect whatever the browser profile has, then merge with the save file
	const local = {};
	try {

		for ( let i = 0; i < ls.length; i ++ ) {

			const k = ls.key( i );
			if ( k ) local[ k ] = ls.getItem( k );

		}

	} catch { /* ignore */ }

	let merged = null;
	try {

		merged = ipcRenderer.sendSync( 'tw-storage-merge', local ) || null;

	} catch ( e ) {

		console.warn( '[Saves] merge unavailable, using localStorage only', e );

	}

	if ( merged && typeof merged === 'object' ) {

		try {

			for ( const k of Object.keys( merged ) ) {

				if ( ls.getItem( k ) !== merged[ k ] ) ls.setItem( k, merged[ k ] );

			}

		} catch { /* ignore */ }

	}

	// 2 · mirror future writes to disk
	const proto = window.Storage && window.Storage.prototype;
	if ( ! proto ) return;

	const origSetItem = proto.setItem;
	const origRemoveItem = proto.removeItem;

	proto.setItem = function ( key, value ) {

		const r = origSetItem.call( this, key, value );
		if ( this === ls ) {

			try { ipcRenderer.send( 'tw-storage-set', String( key ), String( value ) ); } catch { /* ignore */ }

		}
		return r;

	};

	proto.removeItem = function ( key ) {

		const r = origRemoveItem.call( this, key );
		if ( this === ls ) {

			try { ipcRenderer.send( 'tw-storage-remove', String( key ) ); } catch { /* ignore */ }

		}
		return r;

	};

} )();