// Tidewater — Electron launcher.
// Serves the built game (dist/) from a tiny built-in static server and opens it
// in a desktop window. WebGPU is enabled for the ocean renderer.
'use strict';

const { app, BrowserWindow, ipcMain } = require( 'electron' );
const http = require( 'node:http' );
const fs = require( 'node:fs' );
const path = require( 'node:path' );

// WebGPU (Chromium flag — harmless if already on by default)
app.commandLine.appendSwitch( 'enable-unsafe-webgpu' );

const ROOT = path.join( __dirname, '..', 'dist' );
if ( ! fs.existsSync( path.join( ROOT, 'index.html' ) ) ) {
	console.error( 'dist/index.html not found — run `npm run build` first.' );
	app.exit( 1 );
}

// ── File saves ──────────────────────────────────────────────────────────────
// The game persists progress in localStorage. On Electron we mirror every key
// into a plain JSON file on disk (Documents/Tidewater/saves.json) so saves live
// on the computer itself, survive profile resets, and are easy to back up.
function savesDir() {

	try {

		return path.join( app.getPath( 'documents' ), 'Tidewater' );

	} catch {

		return path.join( app.getPath( 'userData' ), 'saves' );

	}

}

const SAVE_FILE = () => path.join( savesDir(), 'saves.json' );
let savesCache = null; // { key: value } loaded from disk
let saveTimer = null;

function readSaves() {

	if ( savesCache !== null ) return savesCache;
	try {

		savesCache = JSON.parse( fs.readFileSync( SAVE_FILE(), 'utf8' ) );
		if ( ! savesCache || typeof savesCache !== 'object' || Array.isArray( savesCache ) ) savesCache = {};

	} catch {

		savesCache = {};

	}
	return savesCache;

}

function writeSavesNow() {

	if ( saveTimer ) { clearTimeout( saveTimer ); saveTimer = null; }
	const dir = savesDir();
	try {

		fs.mkdirSync( dir, { recursive: true } );
		const file = SAVE_FILE();
		const tmp = file + '.tmp';
		fs.writeFileSync( tmp, JSON.stringify( readSaves(), null, 2 ) );
		fs.renameSync( tmp, file ); // atomic: never a half-written save
		console.log( '[Saves] written to', file );

	} catch ( e ) {

		console.error( '[Saves] write failed', e );

	}

}

function queueWrite() {

	if ( saveTimer ) return;
	saveTimer = setTimeout( () => { saveTimer = null; writeSavesNow(); }, 150 );

}

ipcMain.on( 'tw-storage-merge', ( e, local ) => {

	// First load of a session: merge disk state with whatever localStorage has
	// (disk wins on conflicts — it is the source of truth), persist, and hand
	// the merged map back so the renderer can seed localStorage before the game reads it.
	const fileData = readSaves();
	const localData = local && typeof local === 'object' ? local : {};
	const merged = { ...localData, ...fileData };
	savesCache = merged;
	writeSavesNow();
	e.returnValue = merged;

} );

const seenSaveKeys = new Set();

ipcMain.on( 'tw-storage-set', ( e, key, value ) => {

	if ( typeof key !== 'string' ) return;
	if ( ! seenSaveKeys.has( key ) ) {

		seenSaveKeys.add( key );
		console.log( '[Saves] tracking key:', key );

	}
	readSaves()[ key ] = typeof value === 'string' ? value : String( value );
	queueWrite();

} );

ipcMain.on( 'tw-storage-remove', ( e, key ) => {

	if ( typeof key !== 'string' ) return;
	const data = readSaves();
	delete data[ key ];
	queueWrite();

} );

app.on( 'before-quit', () => { writeSavesNow(); } );

const MIME = {
	'.html': 'text/html; charset=utf-8',
	'.js': 'text/javascript; charset=utf-8',
	'.mjs': 'text/javascript; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.json': 'application/json; charset=utf-8',
	'.svg': 'image/svg+xml',
	'.png': 'image/png',
	'.jpg': 'image/jpeg',
	'.jpeg': 'image/jpeg',
	'.webp': 'image/webp',
	'.gif': 'image/gif',
	'.ico': 'image/x-icon',
	'.mp3': 'audio/mpeg',
	'.ogg': 'audio/ogg',
	'.wav': 'audio/wav',
	'.mp4': 'video/mp4',
	'.webm': 'video/webm',
	'.glb': 'model/gltf-binary',
	'.gltf': 'model/gltf+json',
	'.wasm': 'application/wasm',
	'.woff': 'font/woff',
	'.woff2': 'font/woff2',
	'.ttf': 'font/ttf',
	'.txt': 'text/plain; charset=utf-8',
};

function serve( req, res ) {

	let pathname = decodeURIComponent( ( req.url || '/' ).split( '?' )[ 0 ] );
	if ( pathname.endsWith( '/' ) ) pathname += 'index.html';
	const file = path.normalize( path.join( ROOT, pathname ) );
	if ( ! file.startsWith( ROOT ) ) { res.writeHead( 403 ).end(); return; } // no path traversal

	fs.stat( file, ( err, st ) => {

		if ( err || ! st.isFile() ) {

			// Real 404 for anything that looks like an asset (.glb, .png, .bin …):
			// serving index.html there made loaders fail with cryptic "bad magic" errors.
			// Only extension-less (document-style) paths get the SPA fallback.
			if ( ! path.extname( file ) ) {

				const fallback = path.join( ROOT, 'index.html' );
				if ( fs.existsSync( fallback ) ) return send( req, res, fallback, fs.statSync( fallback ) );

			}
			res.writeHead( 404 ).end( 'Not found' );
			return;

		}

		send( req, res, file, st );

	} );

}

function send( req, res, file, st ) {

	const ext = path.extname( file ).toLowerCase();
	const type = MIME[ ext ] || 'application/octet-stream';
	const headers = {
		'Content-Type': type,
		'Accept-Ranges': 'bytes',
		'Cache-Control': 'no-cache',
	};

	// Range support so the intro video and audio can seek
	const range = req.headers.range;
	if ( range ) {

		const m = /bytes=(\d*)-(\d*)/.exec( range );
		let start = m && m[ 1 ] ? parseInt( m[ 1 ], 10 ) : 0;
		let end = m && m[ 2 ] ? parseInt( m[ 2 ], 10 ) : st.size - 1;
		if ( isNaN( start ) || start > end || end >= st.size ) { start = 0; end = st.size - 1; }
		const len = end - start + 1;
		res.writeHead( 206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': len } );
		if ( req.method === 'HEAD' ) return res.end();
		fs.createReadStream( file, { start, end } ).pipe( res );
		return;

	}

	res.writeHead( 200, { ...headers, 'Content-Length': st.size } );
	if ( req.method === 'HEAD' ) return res.end();
	fs.createReadStream( file ).pipe( res );

}

function startServer() {

	return new Promise( ( resolve, reject ) => {

		const server = http.createServer( serve );
		server.on( 'error', reject );
		// 0 = free port; TIDEWATER_PORT pins one for testing/diagnostics
		server.listen( Number( process.env.TIDEWATER_PORT ) || 0, '127.0.0.1', () => resolve( server ) );

	} );

}

async function createWindow( url ) {

	const win = new BrowserWindow( {
		title: 'Tidewater',
		width: 1440,
		height: 900,
		minWidth: 960,
		minHeight: 600,
		backgroundColor: '#000000',
		show: false,
		autoHideMenuBar: true,
		icon: path.join( ROOT, 'tidewater-mark.svg' ),
		webPreferences: {
			spellcheck: false,
			// preload runs in the page world so it can mirror localStorage writes
			// to the save file; the game itself never sees Node or IPC.
			preload: path.join( __dirname, 'preload.cjs' ),
			contextIsolation: false,
			sandbox: false,
			nodeIntegration: false,
		},
	} );

	win.once( 'ready-to-show', () => win.show() );
	win.on( 'closed', () => { app.quit(); } );

	await win.loadURL( url );

	// open external links (if any) in the system browser, never inside the game window
	win.webContents.setWindowOpenHandler( ( { url } ) => {
		require( 'electron' ).shell.openExternal( url );
		return { action: 'deny' };
	} );

	// ── diagnostics: surface renderer console + crashes in this log ──────────
	win.webContents.on( 'console-message', ( e, level, message, line, sourceId ) => {

		// level: 0 verbose, 1 info, 2 warning, 3 error — log warning & error
		if ( level >= 2 ) console.log( `[renderer:${ level === 3 ? 'ERROR' : 'WARN' }]`, message, `(${ sourceId }:${ line })` );

	} );
	win.webContents.on( 'preload-error', ( e, preloadPath, error ) => {

		console.error( '[preload-error]', preloadPath, error );

	} );
	// A GPU driver reset (DXGI_ERROR_DEVICE_HUNG) or renderer crash must not kill the
	// session: reload the page instead (progress autosaves continuously), with a cap.
	let crashRetries = 0;
	win.webContents.on( 'render-process-gone', ( e, details ) => {

		console.error( '[render-process-gone]', JSON.stringify( details ) );
		if ( crashRetries < 3 && ! win.isDestroyed() ) {

			crashRetries ++;
			console.log( `[renderer] auto-reload after crash (attempt ${ crashRetries })` );
			setTimeout( () => {

				if ( ! win.isDestroyed() ) void win.loadURL( url ).catch( ( err ) => console.error( '[renderer] reload failed', err ) );

			}, 900 );

		}

	} );
	win.webContents.on( 'unresponsive', () => console.error( '[renderer] unresponsive' ) );
	win.webContents.on( 'did-fail-load', ( e, code, desc, failingUrl ) => {

		console.error( '[did-fail-load]', code, desc, failingUrl );

	} );

	return win;

}

app.whenReady().then( async () => {

	const server = await startServer();
	const { port } = server.address();
	const url = process.env.TIDEWATER_URL || `http://127.0.0.1:${port}/`;
	await createWindow( url );

	app.on( 'activate', () => {
		if ( BrowserWindow.getAllWindows().length === 0 ) {
			createWindow( url ).catch( ( e ) => { console.error( e ); app.exit( 1 ); } );
		}
	} );

} );

app.on( 'window-all-closed', () => app.quit() );
process.on( 'unhandledRejection', ( e ) => console.error( e ) );