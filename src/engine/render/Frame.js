import { UniformBlock } from '../gpu/Uniforms.js';
import { setFrameUniforms } from '../gpu/Shader.js';
import { Vector2, Vector3, Vector4, Matrix4, Color } from '../math/index.js';

// Per-frame uniforms visible to every shader as `frame` (group 0, binding 0).
//
// Camera matrices are written by the renderer for the camera being drawn. `viewProj` includes the
// sub-pixel TAA jitter; `viewProjNoJitter` / `prevViewProjNoJitter` are for motion vectors.
// The simulation globals (the former Globals.js `G` uniforms) live here too: `G.sunDir.value` is the
// handle of `frame.sunDir` and so on, so CPU code keeps its `.value` accessors.
const FRAME_FIELDS = {
	view: 'mat4x4f',
	proj: 'mat4x4f',
	viewProj: 'mat4x4f',
	invView: 'mat4x4f',
	invProj: 'mat4x4f',
	invViewProj: 'mat4x4f',
	viewProjNoJitter: 'mat4x4f',
	prevViewProjNoJitter: 'mat4x4f',
	cameraPos: [ 'vec3f', new Vector3() ],
	near: [ 'f32', 0.1 ],
	prevCameraPos: [ 'vec3f', new Vector3() ],
	far: [ 'f32', 60000 ],
	// internal render size (px) and its inverse; output (canvas) size
	resolution: [ 'vec2f', new Vector2( 1, 1 ) ],
	invResolution: [ 'vec2f', new Vector2( 1, 1 ) ],
	outputResolution: [ 'vec2f', new Vector2( 1, 1 ) ],
	// sub-pixel jitter in NDC units (applied in viewProj)
	jitter: [ 'vec2f', new Vector2() ],
	// last frame's jitter (NDC): last frame's buffers were rendered with it (prevViewProjNoJitter + this)
	prevJitter: [ 'vec2f', new Vector2() ],
	frameIndex: [ 'u32', 0 ],
	time: [ 'f32', 0 ], // simulation time (s)
	dt: [ 'f32', 1 / 60 ],
	seaLevel: [ 'f32', 0 ],

	// Sun (or moon at night) direction, pointing toward the light.
	sunDir: [ 'vec3f', new Vector3( 0.3, 0.6, - 0.7 ).normalize() ],
	night: [ 'f32', 0 ], // 0 = day, 1 = full night
	// Radiance-scaled irradiance of the sun at sea level after atmospheric extinction.
	sunColor: [ 'vec3f', new Color( 1, 1, 1 ) ],
	exposure: [ 'f32', 1 ],
	// Hemispherical sky irradiance at sea level (cosine-weighted, divided by PI).
	skyIrradiance: [ 'vec3f', new Color( 0.3, 0.4, 0.6 ) ],
	cameraUnderwater: [ 'f32', 0 ],
	// Average horizon sky color (fog / aerial perspective fallback).
	horizonColor: [ 'vec3f', new Color( 0.6, 0.7, 0.8 ) ],
	cameraWaterHeight: [ 'f32', 0 ],
	// Water optical properties (per meter). Tropical clarity: red still dies first, but green and
	// blue travel far enough to read the reef and the slope from a dive away.
	waterAbsorption: [ 'vec3f', new Vector3( 0.3, 0.055, 0.024 ) ],
	windSpeed: [ 'f32', 7 ], // m/s at 10 m height
	waterScattering: [ 'vec3f', new Vector3( 0.014, 0.022, 0.03 ) ],
	envIntensity: [ 'f32', 1 ],
	// direction the wind blows toward
	windDir: [ 'vec2f', new Vector2( 0.35, 0.94 ).normalize() ],
	// 1 when the frame renders with reversed depth (always, except shadow maps)
	reversedDepth: [ 'f32', 1 ],
	pad0: [ 'f32', 0 ],
	// free slots for experiments / debug views
	debug: [ 'vec4f', new Vector4() ],
};

const CAMERA_FIELDS = [ 'view', 'proj', 'viewProj', 'invView', 'invProj', 'invViewProj', 'viewProjNoJitter', 'prevViewProjNoJitter',
	'cameraPos', 'near', 'prevCameraPos', 'far', 'resolution', 'invResolution', 'jitter', 'prevJitter', 'reversedDepth' ];
const CAMERA_FIELD_SET = new Set( CAMERA_FIELDS );

// The main frame block (main camera; also what compute shaders see).
export const FrameUniforms = new UniformBlock( 'Frame', FRAME_FIELDS, { label: 'frame' } );
const NON_CAMERA_FIELDS = FrameUniforms.order.filter( ( k ) => ! CAMERA_FIELD_SET.has( k ) );

setFrameUniforms( FrameUniforms );

// Extra views (shadow cascades, cube faces, reflection cameras): same struct, own buffer and own
// camera fields; every other field follows the main block. A buffer can only hold one value per
// submit, so each camera drawn in a frame needs its own view block.
export function createViewUniforms( label ) {

	const block = new UniformBlock( 'Frame', FRAME_FIELDS, { label } );
	// UniformBlock reuses initial object instances from FRAME_FIELDS, so clone camera math fields
	// once here to keep extra views (shadow cascades, etc.) isolated from the main frame block.
	for ( const k of CAMERA_FIELDS ) {

		const v = block.fields[ k ].value;
		if ( v && typeof v === 'object' && v.clone ) block.fields[ k ].value = v.clone();

	}

	block.onBeforePack = () => {

		const src = FrameUniforms.fields;
		const dst = block.fields;
		for ( let i = 0; i < NON_CAMERA_FIELDS.length; i ++ ) {

			const k = NON_CAMERA_FIELDS[ i ];
			dst[ k ].value = src[ k ].value;

		}

	};
	return block;

}

const F = FrameUniforms.fields;

// Shared simulation state (same names as the three.js version's Globals.js).
export const G = {
	time: F.time,
	dt: F.dt,
	seaLevel: F.seaLevel,
	sunDir: F.sunDir,
	sunColor: F.sunColor,
	skyIrradiance: F.skyIrradiance,
	horizonColor: F.horizonColor,
	waterAbsorption: F.waterAbsorption,
	waterScattering: F.waterScattering,
	cameraUnderwater: F.cameraUnderwater,
	cameraWaterHeight: F.cameraWaterHeight,
	exposure: F.exposure,
	windDir: F.windDir,
	windSpeed: F.windSpeed,
	night: F.night,
	envIntensity: F.envIntensity,
};

export const GRAVITY = 9.81;

const _m = new Matrix4();
const _vp = new Matrix4();
const _vpj = new Matrix4();
const _camPos = new Vector3();

function _mat4Field( field ) {

	const v = field.value;
	if ( v && v.isMatrix4 ) return v;
	const m = new Matrix4();
	field.value = m;
	return m;

}

function _vec3Field( field ) {

	const v = field.value;
	if ( v && v.isVector3 ) return v;
	const vec = new Vector3();
	field.value = vec;
	return vec;

}

function _vec2Field( field ) {

	const v = field.value;
	if ( v && v.isVector2 ) return v;
	const vec = new Vector2();
	field.value = vec;
	return vec;

}

// Write the camera state for a draw. `jitter` in pixels (internal resolution).
export function setFrameCamera( camera, width, height, { jitterX = 0, jitterY = 0, prevViewProj = null, prevCameraPos = null, block = FrameUniforms } = {} ) {

	const fields = block.fields;
	camera.updateMatrixWorld();
	if ( camera.matrixWorldInverse ) camera.matrixWorldInverse.copy( camera.matrixWorld ).invert();
	const view = camera.matrixWorldInverse;
	const proj = camera.projectionMatrix;
	_vp.multiplyMatrices( proj, view );
	// jitter: translate clip xy by 2 * px / size (times w, so a pre-multiplied translation)
	const jx = 2 * jitterX / width, jy = 2 * jitterY / height;
	_m.makeTranslation( jx, jy, 0 );
	_vpj.multiplyMatrices( _m, _vp );
	_camPos.setFromMatrixPosition( camera.matrixWorld );

	_mat4Field( fields.view ).copy( view );
	_mat4Field( fields.proj ).copy( proj );
	// Copy previous-frame values before overwriting current ones in case callers alias them.
	_mat4Field( fields.prevViewProjNoJitter ).copy( prevViewProj || _vp );
	_mat4Field( fields.viewProjNoJitter ).copy( _vp );
	_mat4Field( fields.viewProj ).copy( _vpj );
	_mat4Field( fields.invView ).copy( camera.matrixWorld );
	_mat4Field( fields.invProj ).copy( proj ).invert();
	_mat4Field( fields.invViewProj ).copy( _vpj ).invert();

	_vec3Field( fields.prevCameraPos ).copy( prevCameraPos || _camPos );
	_vec3Field( fields.cameraPos ).copy( _camPos );

	fields.near.value = camera.near;
	fields.far.value = camera.far;
	_vec2Field( fields.resolution ).set( width, height );
	_vec2Field( fields.invResolution ).set( 1 / width, 1 / height );

	const jitter = _vec2Field( fields.jitter );
	_vec2Field( fields.prevJitter ).copy( jitter );
	jitter.set( jx, jy );
	fields.reversedDepth.value = camera.reversedDepth === false ? 0 : 1;

}
