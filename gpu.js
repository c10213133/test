import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import './look.js'; // the haze of the place comes in through three's fog text
// What the graphics chip has to do for every pixel, kept small. Import this file before any material is drawn: it edits three's shader text.
// LITE: phones, tablets and computers set to low. The picture goes straight to the screen in one pass, with the colour grade at the
// end of every material, and lamps far away or switched off cost next to nothing.
const kept = (() => { try { return JSON.parse(localStorage.getItem('bears-trip-v1'))?.set?.q; } catch { return null; } })();
export const TOUCH = matchMedia('(pointer:coarse)').matches, LITE = TOUCH || kept === 'low';
export const ENV = LITE ? 64 : 128; // edge of the sky cube that lights everything
const S = THREE.ShaderChunk, rep = (k, a, b) => { if (!S[k].includes(a)) console.error('gpu.js: three changed ' + k); S[k] = S[k].replaceAll(a, b); };

// Fog belongs before tone mapping: then a frame drawn straight to the screen has the same haze as one drawn through a buffer.
// (three hands over the fog colour ready for the screen when there is no buffer, so it is taken back to linear light first)
S.tonemapping_fragment = S.fog_fragment.replace('fogColor', '\n#ifdef TONE_MAPPING\nsRGBTransferEOTF(vec4(fogColor,1.)).rgb\n#else\nfogColor\n#endif\n') + '\n' + S.tonemapping_fragment; S.fog_fragment = '';
// The renderer hands every material one number, toneMappingExposure: exposure * 1000 in the whole part, night (0..1) in the fraction.
export const packExposure = (e, n) => Math.floor(e * 1000) + Math.min(.99, Math.max(0, n) * .99);
rep('tonemapping_pars_fragment', 'toneMappingExposure', 'tmE'); rep('tonemapping_pars_fragment', 'uniform float tmE;', 'uniform float toneMappingExposure;\n#define tmE (floor(toneMappingExposure)*.001)');
export const GRADE = `vec3 grade(vec3 c,float n,float k){float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,1.13);c=mix(c,c*c*(3.-2.*c),.24);c*=1.+.42*(1.-smoothstep(0.,.24,l));return c+mix(vec3(-.002,.004,.020),vec3(.022,.009,-.018),smoothstep(.10,.70,l))*(1.-.35*n)*mix(smoothstep(0.,.05,l),1.,k);}`;
S.tonemapping_pars_fragment += '\n' + GRADE;
S.colorspace_fragment += '\n#ifdef TONE_MAPPING\n#if defined(OPAQUE)||defined(ALPHA_TO_COVERAGE)||defined(SOLID_)\ngl_FragColor.rgb=grade(clamp(gl_FragColor.rgb,0.,1.),fract(toneMappingExposure),1.);\n#else\ngl_FragColor.rgb=grade(clamp(gl_FragColor.rgb,0.,1.),fract(toneMappingExposure),0.);\n#endif\n#endif\n'; // a glow that adds light must stay black where it is black

// Lamps: the number of lights never changes (a new number means new programs for every material), so an unused one must be free.
const L = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
{ const parts = S.lights_fragment_begin.split(L); if (parts.length !== 4) console.error('gpu.js: three changed the light loop');
  const point = LITE ? `#ifdef STANDARD
    if(directLight.visible){if(material.roughness<.62){vec3 sp_=reflectedLight.directSpecular;${L}reflectedLight.directSpecular=mix(sp_,reflectedLight.directSpecular,smoothstep(.62,.40,material.roughness));/* fades out: a hard limit drew torn patches */}else reflectedLight.directDiffuse+=saturate(dot(geometryNormal,directLight.direction))*directLight.color*BRDF_Lambert(material.diffuseColor);}
    #else
    if(directLight.visible){${L}}
    #endif
    }` : `if(directLight.visible){${L}}}`;
  S.lights_fragment_begin = parts[0].replace('getPointLightInfo(', 'if(pointLight.color!=vec3(0.)){getPointLightInfo(') + point + parts[1].replace('getSpotLightInfo(', 'if(spotLight.color!=vec3(0.)){getSpotLightInfo(') + `if(directLight.visible){${L}}}` + parts[2] + L + parts[3];
  S.lights_fragment_begin = S.lights_fragment_begin.replace('( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap', '( receiveShadow && dot(geometryNormal,directLight.direction)>0. ) ? getShadow( directionalShadowMap'); }
// the shadow map covers a square round the bears: shadows of tall buildings fade out before its border instead of ending in a straight line
{ const s = S.shadowmap_pars_fragment, k = 'return mix( 1.0, shadow, shadowIntensity );', i = s.indexOf(k); if (i < 0) console.error('gpu.js: three changed the shadow chunk'); else S.shadowmap_pars_fragment = s.slice(0, i) + 'if(shadow<1.){vec2 e_=abs(shadowCoord.xy-.5);shadow=mix(shadow,1.,smoothstep(.34,.49,max(e_.x,e_.y)));}\n\t\t' + s.slice(i); }
if (LITE) { // soft shadow edges from 9 reads of the map instead of 16
  const s = S.shadowmap_pars_fragment, a = s.indexOf('vec2 texelSize', s.indexOf('SHADOWMAP_TYPE_PCF_SOFT')), b = s.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )'); if (a < 0 || b < a) console.error('gpu.js: three changed the shadow chunk'); else S.shadowmap_pars_fragment = s.slice(0, a) + `
    vec2 st=shadowCoord.xy*shadowMapSize-.5,f=fract(st+.5),o=(floor(st+.5)-.5)/shadowMapSize,t=1./shadowMapSize;float z=shadowCoord.z;
    #define SC(i,j) texture2DCompare(shadowMap,o+vec2(i,j)*t,z)
    vec3 r0=vec3(SC(0.,0.),SC(1.,0.),SC(2.,0.)),r1=vec3(SC(0.,1.),SC(1.,1.),SC(2.,1.)),r2=vec3(SC(0.,2.),SC(1.,2.),SC(2.,2.)),w=vec3(1.-f.x,1.,f.x);
    #undef SC
    shadow=(dot(r0,w)*(1.-f.y)+dot(r1,w)+dot(r2,w)*f.y)*.25;
    ` + s.slice(b); }

// ---- the picture through a buffer (computers): scene, glow, then one last pass for glow, tone mapping, colour grade and dark corners ----
// dark corners: centre x, y, how tight, how dark. Photo mode draws them in round its frame.
export const VIG = { value: new THREE.Vector4(.5, .5, 1, .34) };
export class Post {
  constructor(renderer, bloom, night) {
    this.r = renderer; this.night = night; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.bloom = bloom ? new UnrealBloomPass(new THREE.Vector2(4, 4), .3, .55, .95) : null; if (this.bloom) { const h = this.bloom.materialHighPassFilter; h.fragmentShader = h.fragmentShader.replace('void main() {', 'float sane(float c){return c>=0.&&c<64.?c:c>=64.?64.:0.;}\nvoid main() {').replace(/vec4 texel = texture2D\( tDiffuse, vUv \);/, 'vec4 texel = texture2D( tDiffuse, vUv ); texel = vec4(sane(texel.r),sane(texel.g),sane(texel.b),1.);'); if (!h.fragmentShader.includes('sane(texel')) console.error('gpu.js: three changed the high pass'); }
    this.mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, defines: bloom ? { GLOW: 1 } : {}, uniforms: { vig: VIG, t: { value: this.rt.texture }, g: { value: this.bloom?.renderTargetsHorizontal[0].texture }, toneMappingExposure: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `uniform sampler2D t,g;uniform vec4 vig;varying vec2 u;
${S.tonemapping_pars_fragment.replace(/#ifndef saturate[\s\S]*?#endif/, '#define saturate(a) clamp(a,0.,1.)')}
      vec3 sane(vec3 c){return vec3(c.r>=0.&&c.r<64.?c.r:c.r>=64.?64.:0.,c.g>=0.&&c.g<64.?c.g:c.g>=64.?64.:0.,c.b>=0.&&c.b<64.?c.b:c.b>=64.?64.:0.);} // one broken pixel must not spread through the glow
      void main(){vec3 c=sane(texture2D(t,u).rgb);
      #ifdef GLOW
      c+=texture2D(g,u).rgb;
      #endif
      c=ACESFilmicToneMapping(c);c=mix(pow(c,vec3(.41666))*1.055-.055,c*12.92,vec3(lessThanEqual(c,vec3(.0031308))));c=grade(c,fract(toneMappingExposure),1.);float d=length((u-vig.xy)*vec2(1.,.86))*vig.z;c*=1.-smoothstep(.42,.86,d)*vig.w;gl_FragColor=vec4(c,1.);}` });
    this.quad = new FullScreenQuad(this.mat);
  }
  setSize(w, h) { this.rt.setSize(w, h); this.bloom?.setSize(w, h); }
  render(scene, camera) {
    const r = this.r, b = this.bloom; r.setRenderTarget(this.rt); r.render(scene, camera);
    if (b) { b.strength = .12 + .34 * this.night.value; b.highPassUniforms.tDiffuse.value = this.rt.texture; b.highPassUniforms.luminosityThreshold.value = b.threshold; this.draw(b.materialHighPassFilter, b.renderTargetBright); let src = b.renderTargetBright;
      for (let i = 0; i < b.nMips; i++) { const m = b.separableBlurMaterials[i], u = m.uniforms; u.colorTexture.value = src.texture; u.direction.value = UnrealBloomPass.BlurDirectionX; this.draw(m, b.renderTargetsHorizontal[i]); u.colorTexture.value = b.renderTargetsHorizontal[i].texture; u.direction.value = UnrealBloomPass.BlurDirectionY; this.draw(m, src = b.renderTargetsVertical[i]); }
      const c = b.compositeMaterial.uniforms; c.bloomStrength.value = b.strength; c.bloomRadius.value = b.radius; c.bloomTintColors.value = b.bloomTintColors; this.draw(b.compositeMaterial, b.renderTargetsHorizontal[0]); }
    this.mat.uniforms.toneMappingExposure.value = r.toneMappingExposure; this.draw(this.mat, null);
  }
  draw(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.quad.render(this.r); }
  dispose() { this.rt.dispose(); this.bloom?.dispose(); this.mat.dispose(); this.quad.dispose(); }
}
// Without the buffer the dark corners are the last thing drawn in the scene: one quad that multiplies what is there.
export function corners() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { vig: VIG }, depthTest: false, depthWrite: false, transparent: true, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform vec4 vig;varying vec2 u;void main(){float d=length((u-vig.xy)*vec2(1.,.86))*vig.z;gl_FragColor=vec4(vec3(1.-smoothstep(.42,.86,d)*vig.w),1.);}' }));
  m.frustumCulled = false; m.renderOrder = 1e6; m.layers.set(1); m.userData.live = true; return m;
}
// Compile without blocking, then draw the place once with nothing culled: that sends every buffer and texture to the graphics chip.
const ready = new WeakMap(), sleep = ms => new Promise(r => setTimeout(r, ms));
export async function warm(renderer, scene, camera, group, extra, target, key, draw) {
  if (ready.get(group) === key) return; ready.set(group, key); const old = renderer.getRenderTarget(), all = new Set(), P = renderer.properties, end = performance.now() + 9000;
  renderer.setRenderTarget(target); try { for (const g of [group, ...extra]) for (const m of renderer.compile(g, camera, scene)) all.add(m); } finally { renderer.setRenderTarget(old); }
  while (all.size && performance.now() < end) { for (const m of all) { const p = P.get(m).currentProgram; if (!p || p.isReady()) all.delete(m); } if (all.size) await sleep(16); }
  draw(); const tex = new Set(), free = [], none = []; for (const G of [group, ...extra]) G.traverse(o => { if (o.isInstancedMesh && !o.visible && !o.count) { none.push(o); o.visible = true; } if (o.isMesh && o.frustumCulled) { free.push(o); o.frustumCulled = false; } const m = o.material; if (m && !Array.isArray(m)) for (const k of ['map', 'normalMap', 'emissiveMap', 'bumpMap', 'roughnessMap', 'alphaMap']) if (m[k]?.isTexture && m[k].image) tex.add(m[k]); });
  let t = performance.now(); for (const q of tex) { renderer.initTexture(q); if (performance.now() - t > 12) { await sleep(0); t = performance.now(); } }
  try { draw(); } finally { for (const o of free) o.frustumCulled = true; for (const o of none) if (!o.count) o.visible = false; }
}
// For the very first picture: only the programs of what the camera sees now, a few at a time, so the menu comes early and the loading
// screen stays alive. The rest of the place follows in warm(), behind the first fade.
export async function glimpse(renderer, scene, camera, target) {
  const P = renderer.properties, eye = new THREE.Frustum(), seen = new Set(), made = [], end = performance.now() + 9000; camera.updateMatrixWorld(); eye.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const list = []; scene.traverseVisible(o => { const m = o.material; if (!m || Array.isArray(m) || !o.layers.test(camera.layers) || (o.frustumCulled && !o.isSprite && !eye.intersectsObject(o))) return; const k = m.uuid + (o.isInstancedMesh ? 'i' : '') + o.receiveShadow; if (!seen.has(k)) { seen.add(k); list.push(o); } });
  const par = renderer.extensions.has('KHR_parallel_shader_compile'); let t = performance.now();
  for (const o of list) { const old = renderer.getRenderTarget(); renderer.setRenderTarget(target); try { for (const m of renderer.compile(o, camera, scene)) { const q = P.get(m).currentProgram; if (q) par ? made.push(q) : q.getUniforms(); } } finally { renderer.setRenderTarget(old); } if (performance.now() - t > 20) { await sleep(0); t = performance.now(); } }
  while (made.some(q => !q.isReady()) && performance.now() < end) await sleep(16);
}
