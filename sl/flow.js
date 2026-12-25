import * as THREE from 'three';
// What happens after a step (a burst of paper stars, a hop, a line) and after a day (next day in one tap, the album of the whole trip).
const $ = i => document.getElementById(i);
let stars = null;
function burst(scene, x, y, z) { // one draw call; the stars move in the shader, so a phone has nothing to calculate
  if (!stars) {
    const n = 26, dir = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new THREE.Color(), pal = ['#ffd24a', '#f2571e', '#5fc6cf', '#fffdf8', '#e77fb0'];
    for (let i = 0; i < n; i++) { const a = i * 2.4, r = .5 + (i % 5) * .22; dir.set([Math.cos(a) * r, 2.6 + (i % 7) * .28, Math.sin(a) * r], i * 3); c.set(pal[i % 5]); col.set([c.r, c.g, c.b], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(dir, 3)); g.setAttribute('tint', new THREE.BufferAttribute(col, 3));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 9 }, h: { value: 600 } }, vertexShader: 'attribute vec3 tint;varying vec3 c;varying float a;varying float r;uniform float t;uniform float h;void main(){c=tint;a=clamp(2.6-t*2.,0.,1.);r=t*5.+tint.g*9.;vec3 p=vec3(position.x*t*1.3,position.y*t-3.4*t*t,position.z*t*1.3);vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=t>1.4||q.z>-1.5?0.:h*.13/max(.6,-q.z);}',
      fragmentShader: 'varying vec3 c;varying float a;varying float r;void main(){vec2 p=gl_PointCoord-.5;float k=atan(p.y,p.x)+r;float s=.30+.13*cos(k*5.);if(length(p)>s||a<.02)discard;gl_FragColor=vec4(c,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    stars = new THREE.Points(g, m); stars.frustumCulled = false; stars.layers.set(1); stars.userData.live = true; stars.renderOrder = 5; scene.add(stars); stars.onBeforeRender = r => { const t = (performance.now() - stars.t0) / 1000; m.uniforms.t.value = t; m.uniforms.h.value = r.domElement.height; if (t > 1.4) stars.visible = false; };
  }
  stars.position.set(x, y, z); stars.t0 = performance.now(); stars.visible = true;
}
// after a step. Returns how long the scene should stay before it changes (ms), so the last line of a place can be read.
export function cheer(step, next, { scene, big, cub, zone, toast, calm }) {
  if (step.quiet || !next) return 0; // a quiet step ends quietly
  if (!zone.drive && !zone.jeep && !zone.dive && !zone.pad && !zone.sea) { const dx = cub.l.x - big.l.x, dz = cub.l.z - big.l.z, near = Math.hypot(dx, dz) < 2.1 && !zone.fa && !zone.pool?.on; if (near) { big.yaw = Math.atan2(dx, dz); cub.yaw = big.yaw + Math.PI; big.wave = cub.wave = 0; big.five = cub.five = 1.1; } for (const b of [big, cub]) if (b.ground && !b.lying && !zone.pool?.on && !(near && b === big)) { b.vel.y = b === big ? 2.6 : 3.4; b.ground = false; } }
  const p = cub.root.position, q = big.root.position; if (!calm) burst(scene, (p.x + q.x) / 2, Math.max(p.y, q.y) + 1.1, (p.z + q.z) / 2);
  if (step.done) toast(step.done, 2600); return next.zone !== step.zone ? (step.done ? 1500 : 450) : 0;
}
// after a day
export function dayDone(id, { save, S, DAYS, LEVELS, start }) {
  const pic = S.album.filter(p => p.n !== 'Travel snap').at(-1) || S.album.at(-1); if (pic) (save.pics ||= {})[id] = pic.u; // one picture per day for the last page
  let b = $('eX'); if (!b) { b = document.createElement('button'); b.id = 'eX'; b.className = 'btn'; $('eD').before(b); }
  const i = DAYS.findIndex(d => d.id === id), n = DAYS[i + 1]; b.hidden = !n?.open; $('eD').classList.toggle('alt', !!n?.open);
  if (n) { b.textContent = 'Go to ' + n.d; b.onclick = () => start(false, n.id, 0); return b; }
  // the last page: the trip in numbers and one picture of every day
  const all = Object.keys(LEVELS), won = all.filter(k => save.done[k]), sum = f => won.reduce((a, k) => a + (save.done[k][f] || 0), 0), tot = all.reduce((a, k) => a + LEVELS[k].stamps, 0);
  $('res').innerHTML = [['Days travelled', `${won.length} / ${all.length}`], ['Stars', `${sum('stars')} / ${all.length * 3}`], ['Travel stamps', `${sum('stamps')} / ${tot}`]].map(r => `<div>${r[0]}<b>${r[1]}</b></div>`).join('');
  const F = DAYS.filter(d => save.pics?.[d.id]).map(d => { const f = document.createElement('figure'), im = new Image(); im.src = save.pics[d.id]; im.alt = d.title; f.append(im, d.d); return f; }); if (F.length) $('alb').replaceChildren(...F); return $('eD');
}
