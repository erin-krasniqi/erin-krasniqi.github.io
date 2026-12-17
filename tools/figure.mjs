// Contour map of global non-local magic for the five-qubit perfect code.
// Run with node tools/figure.mjs. No browser or graphics packages required.
import { writeFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
const { cos, sin, PI, sqrt } = Math;
const dot = (a,b) => a.reduce((s,x,i)=>s+x*b[i], 0);
const unit = a => a.map(x=>x/Math.hypot(...a));
const eye = unit([1.1, .75, 1.19]);
const right = unit([-eye[1], eye[0], 0]);
const up = [-eye[2]*right[1], eye[2]*right[0], eye[0]*right[1]-eye[1]*right[0]];
const project = xyz => [180+143*dot(right,xyz), 161-143*dot(up,xyz), dot(eye,xyz)];
const number = x => Number(x.toFixed(2));
const point = ([x,y]) => number(x)+','+number(y);
const limit = Math.log2(1.5);
const saddle = Math.log2(4/3);
const body = [];

// For unit (x,y,z), the vector of squared coordinates lies in the
// probability simplex. Fixing the magic intersects it with a circle
// around (1/3,1/3,1/3). Reflect those arcs into all eight octants.
function plot(m, weight, color) {
  const q = 2**(1-m)-1;
  const amplitude = sqrt((q-1/3)*2/3);
  const bound = m >= saddle ? PI/3 : Math.acos(-1/(3*amplitude)) - 2*PI/3;
  let path = '';
  for (let k=0; k<3; k++) {
    const section = [];
    for (let j=0; j<=80; j++) {
      const t = 2*PI*k/3 + bound*sin(PI*(j/80-.5));
      const a = [0,1,2].map(i=>sqrt(Math.max(0,1/3 + amplitude*cos(t+2*PI*i/3))));
      assert(Math.abs(dot(a,a)-1)<1e-9);
      assert(Math.abs(a.reduce((v,x)=>v+x**4,0)-q)<1e-9);
      section.push(a);
    }
    for (let octant=0; octant<8; octant++) {
      let prev;
      for (const a of section) {
        const p = project(a.map((x,i)=>octant & (1<<i) ? -x : x));
        if (prev && (p[2]>=0) !== (prev[2]>=0)) {
          const f = p[2]/(p[2]-prev[2]);
          path += (p[2]<0?'L':'M') + point(p.map((x,i)=>x+f*(prev[i]-x)));
        }
        if (p[2]>=0) path += (prev?'L':'M') + point(p);
        prev = p;
      }
    }
  }
  body.push(`<path stroke="${color}" stroke-width="${weight}" d="${path}"/>`);
}
for (let n=1;n<32;n++) plot(n*limit/32, .83, '#175463');
plot(saddle, 1.4,'#082f3d');
body.push('<circle cx="180" cy="161" r="143" stroke="#0d3945" stroke-width="1.4"/>');
for (const axis of [[1,0,0],[0,1,0],[0,0,1]]) {
  const [x,y] = project(axis);
  body.push(`<circle cx="${number(x)}" cy="${number(y)}" r="3" fill="#082f3d"/>`);
}
for (let n=0;n<8;n++) {
  const [x,y,d] = project(unit([1,2,4].map(i=>n&i?-1:1)));
  if (d>0) body.push(`<circle cx="${number(x)}" cy="${number(y)}" r="4" fill="#b23a19"/>`);
}
writeFileSync(new URL('../assets/five-qubits.svg', import.meta.url),
`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 322" fill="none" stroke-linejoin="round">
<title>Global non-local magic on the logical Bloch sphere</title>
<desc>The three visible axis states have zero magic. The red points, where all three logical coordinates have equal absolute value, mark the maxima.</desc>
${body.join('\n')}
</svg>
`);
