"use strict";
(() => {
  const NEBULA = `#version 300 es
precision highp float;
precision highp int;
uniform float uPulse, uGain;
uniform mat3 uMix;
uniform float uTime;
uniform vec2 uResolution;
uniform int uReference, uDebug;
vec3 domainExtent();
struct Lamp {
    vec3 dir;
    float reach;
    vec3 irradiance;
};
Lamp distant(vec3 direction, vec3 power) {
    return Lamp(normalize(direction), 8., power);
}
float segmentTransmission(float extinctionCoefficient, float distance) {
    return exp(-extinctionCoefficient * distance);
}
float phaseHG(float mu, float g) {
    float d = 1. + g * g - 2. * g * clamp(mu, -1., 1.);
    return (1. - g * g) / (12.5663706 * d * sqrt(d));
}
float lattice(vec3 cell) {
    uvec3 c = uvec3(ivec3(cell));
    uint h = c.x * 1597334677u + c.y * 3812015801u + c.z * 2798796415u;
    h = (h ^ (h >> 16u)) * 2246822519u;
    return float((h ^ (h >> 13u)) >> 8u) / 16777216.;
}
float grain(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    vec4 a = vec4(lattice(i), lattice(i + vec3(0, 1, 0)), lattice(i + vec3(0, 0, 1)),
                  lattice(i + vec3(0, 1, 1)));
    i.x += 1.;
    vec4 b = vec4(lattice(i), lattice(i + vec3(0, 1, 0)), lattice(i + vec3(0, 0, 1)),
                  lattice(i + vec3(0, 1, 1)));
    vec4 v = mix(a, b, f.x);
    return mix(mix(v.x, v.y, f.y), mix(v.z, v.w, f.y), f.z);
}
float billow(vec3 p) {
    return .56 * grain(p) + .29 * grain(p * 2.07 + 3.1) + .15 * grain(p * 4.19 - 2.8);
}
vec2 volumeSpan(vec3 o, vec3 d) {
    vec3 extent = domainExtent();
    vec3 a = o / extent, b = d / extent;
    float v = dot(a, b), q = dot(b, b);
    float h = v * v - q * (dot(a, a) - 1.);
    if (h <= 0.)
        return vec2(1., 0.);
    return (-v + vec2(-1., 1.) * sqrt(h)) / q;
}
float envelope(vec3 p) {
    return 1. - smoothstep(.77, 1., length(p / domainExtent()));
}

struct Medium {
    vec3 extinction;
    vec3 scattering;
    vec3 emission;
    float g;
};
vec3 segmentWeight(vec3 sigma, float ds) {
    vec3 x = sigma * ds;
    vec3 exact = (1. - exp(-x)) / max(sigma, vec3(1.e-20));
    return mix(exact, ds * (1. - .5 * x + x * x / 6.), lessThan(x, vec3(.002)));
}

float gaussianProfile(float offset) {
    return exp(-offset * offset);
}

vec3 domainExtent() {
    return vec3(1.);
}
const float pi = 3.14159265359;
float sq(float x) {
    return x * x;
}
float bell(float x, float width) {
    return exp(-sq(x / width));
}
float sphereMask(vec2 uv, float radius) {
    return 1. - smoothstep(radius - .003, radius + .003, length(uv));
}
vec3 nightSky(vec2 uv) {
    vec2 cell = uv * 105.;
    float seed = lattice(vec3(floor(cell), 3.));
    vec2 offset = vec2(fract(seed * 51.), fract(seed * 341.)) * .6 + .2;
    float star =
        exp(-55. * dot(fract(cell) - offset, fract(cell) - offset)) * smoothstep(.945, 1., seed);
    return vec3(.002, .004, .011) + star * vec3(.9, .94, 1.);
}
vec3 daylight(vec2 uv) {
    float haze = exp(-3. * max(uv.y + .38, 0.));
    float mist = billow(vec3(2.8 * uv + vec2(.013 * uTime, 0.), 2.));
    return mix(vec3(.070, .16, .33), vec3(.48, .50, .52), haze) * (.82 + .32 * mist);
}
vec3 wavelengthMicrons() {
    return vec3(.65, .55, .45);
}
float scatteringAngle(vec2 slope) {
    return atan(length(slope));
}
vec3 interfaceTransmission(vec3 cosI, vec3 cosT, vec3 index) {
    vec3 rs = (cosI - index * cosT) / max(cosI + index * cosT, vec3(1.e-8));
    vec3 rp = (index * cosI - cosT) / max(index * cosI + cosT, vec3(1.e-8));
    return 1. - .5 * (rs * rs + rp * rp);
}
vec3 iceRefraction(float angle, float blur) {
    vec3 index = vec3(1.307, 1.311, 1.317), sum = vec3(0.);
    for (int j = 0; j < 256; j++) {
        float incidence = asin((float(j) + .5) / 256.);
        vec3 exitSine = index * sin(pi / 3. - asin(sin(incidence) / index));
        vec3 deviation = incidence + asin(clamp(exitSine, -1., 1.)) - pi / 3.;
        vec3 weight = exp(-pow(abs((angle - deviation) / blur), vec3(2.)));
        vec3 entry = asin(sin(incidence) / index), exitAngle = pi / 3. - entry;
        vec3 cosOut = sqrt(max(vec3(0.), 1. - exitSine * exitSine));
        vec3 transmission = interfaceTransmission(vec3(cos(incidence)), cos(entry), index) *
                            interfaceTransmission(cos(exitAngle), cosOut, 1. / index);
        sum += weight * transmission * (1. - step(vec3(1.), exitSine));
    }
    return sum / (256. * blur);
}

vec2 diskOffset(int sampleIndex, float radius) {
    if (sampleIndex == 0)
        return vec2(0.);
    float phi = .5 * pi * float(sampleIndex - 1);
    return sqrt(5. / 8.) * radius * vec2(cos(phi), sin(phi));
}
float diskSampleAngle(vec2 slope, int sampleIndex, float radius) {
    vec3 view = normalize(vec3(slope, 1.)),
         source = normalize(vec3(diskOffset(sampleIndex, radius), 1.));
    return atan(length(cross(view, source)), dot(view, source));
}

float dustDensity(vec3 p) {
    vec3 q = p - vec3(-.42, -.05, 0.);
    float lane = bell(q.y + .14 * sin(5. * q.x + 2. * q.z), .095);
    return (.20 + 2. * sq(billow(4.6 * p)) + .85 * lane) * exp(-3.4 * dot(q, q));
}
vec3 experiment(vec2 uv) {
    int steps = uReference != 0 ? 128 : 36;
    vec3 star = vec3(.28, .12, .04), L = vec3(0.), T = vec3(1.);
    float shear = .05 * sin(.36 * uTime);
    vec3 starT = vec3(1.);
    float dz = 2. / float(steps), ds = dz * sqrt(1. + shear * shear);
    for (int j = 0; j < steps; j++) {
        vec3 p = vec3(uv, 1. - dz * (float(j) + .5));
        p.x += shear * p.z;
        float clump = .2 + 2. * sq(billow(4.6 * p));
        float dust = dustDensity(p);
        float r = length(p - star);
        float ion = clump * bell(r - .51, .16);
        vec3 k = dust * vec3(.85, 1.25, 1.9);
        int lightSteps = uReference != 0 ? 12 : 4;
        float column = 0.;
        for (int k = 0; k < lightSteps; k++)
            column += dustDensity(mix(p, star, (float(k) + .5) / float(lightSteps)));
        vec3 direct = exp(-vec3(.85, 1.25, 1.9) * column * r / float(lightSteps));
        vec3 reflected = direct * dust * vec3(.12, .43, 1.35) / (.13 + r * r);
        vec3 emitted = ion * vec3(2.2, .13, .30) * (1. + uPulse);
        vec3 source = uDebug == 2 ? reflected : (uDebug == 3 ? emitted : reflected + emitted);
        L += T * segmentWeight(k, ds) * source;
        if (p.z + .5 * dz > star.z)
            starT = T * exp(-k * ds * clamp((p.z + .5 * dz - star.z) / dz, 0., 1.));
        T *= exp(-k * ds);
    }
    vec2 starUV = star.xy - vec2(shear * star.z, 0.);
    vec3 background = T * nightSky(uv) + starT * vec3(6., 5., 4.) * bell(length(uv - starUV), .012);
    return L + (uDebug == 0 ? background : vec3(0.));
}

out vec4 fragColor;
void main() {
    vec2 uv = (2. * gl_FragCoord.xy - uResolution) / uResolution.y;
    float a = .03 * uTime;
    uv = mat2(cos(a), -sin(a), sin(a), cos(a)) * uv * .56 + vec2(.28, .12);
    vec3 L = max(experiment(uv), vec3(0.));
    vec3 c = uMix * pow(L / (1. + L), vec3(1. / 2.2)) * uGain;
    vec2 q = gl_FragCoord.xy / uResolution;
    float vig = smoothstep(0., .2, q.x) * smoothstep(1., .8, q.x) * smoothstep(0., .22, q.y) * smoothstep(1., .78, q.y);
    fragColor = vec4(c * (.3 + .7 * vig), 1.);
}
`;

  const SPLASH = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform float uTime;
out vec4 fragColor;
uniform float uGain;
uniform vec3 uTint;

float hash(vec2 v) {
    vec3 p=fract(v.xyx*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
}

float noise2(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.0-2.0*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+1.0),f.x),f.y);
}

float fbm(vec2 p) {
    mat2 octave=mat2(1.73,1.12,-1.12,1.73);
    float value=0.0, weight=.53;
    for(int i=0;i<4;i++){
        value+=weight*noise2(p); p=octave*p+vec2(9.4,17.1); weight*=.50;
    }
    return value;
}

float sq(float v) { return v*v; }

float gauss(float v) { return exp(-v*v); }

float pixel() { return 2.0/min(uResolution.x,uResolution.y); }

vec2 screen() { return (gl_FragCoord.xy-.5*uResolution)*pixel(); }

vec3 studio(vec3 r) {
    vec3 c=mix(vec3(.067,.083,.096),vec3(.44,.57,.67),smoothstep(-.5,.85,r.y));
    float left=dot(r,normalize(vec3(-.64,.72,.23)));
    float back=dot(r,normalize(vec3(.41,.43,-.80)));
    c+=vec3(.94,1.02,1.06)*smoothstep(.82,.90,left);
    c+=vec3(1.01,.79,.51)*smoothstep(.92,.975,back);
    c*=1.0-.66*smoothstep(.89,.97,dot(r,normalize(vec3(.89,.24,.30))));
    return c;
}

vec3 cameraRay(vec2 uv,vec3 eye,vec3 target,float scale) {
    vec3 f=normalize(target-eye), right=normalize(cross(f,vec3(0,1,0)));
    return normalize(f+scale*(right*uv.x+cross(right,f)*uv.y));
}

vec4 finish(vec3 color) {
    return vec4(clamp(color,0.0,1.0),1.0);
}

struct Event { float age; float lift; float radius; float height; };
Event impact() {
    float t=fract(.305+max(uTime,0.0)*.112);
    float lift=smoothstep(.025,.23,t)*(1.0-smoothstep(.48,.91,t));
    return Event(t,lift,.24+.48*sqrt(t),.020+.46*lift);
}
float crest(float a,Event e) {
    float phase=11.0*a+.83*sin(3.0*a+.6)+.32*sin(5.0*a-.7);
    float fingers=pow(.5+.5*cos(phase),2.35);
    float uneven=.54+.27*sin(4.0*a+1.7)+.17*cos(2.0*a+.4);
    return e.height*(.71+.12*sin(3.0*a)+(.38+.57*uneven)*fingers);
}
float sheetRadius(float y,float a,Event e) {
    float t=clamp(y/max(e.height,.015),0.0,1.65);
    return e.radius+.115*t*t+.030*exp(-t*11.0)+.018*t*cos(11.0*a+.83*sin(3.0*a+.6));
}
vec3 rimPoint(float a,Event e) {
    float y=crest(a,e), r=sheetRadius(y,a,e);
    return vec3(r*cos(a),y,r*sin(a));
}
float sheetField(vec3 p,Event e) {
    return length(p.xz)-sheetRadius(p.y,atan(p.z,p.x),e);
}
vec3 sheetNormal(vec3 p,Event e) {
    float a=atan(p.z,p.x), cap=crest(a,e);
    float r=max(.01,length(p.xz));
    vec2 radial=p.xz/r, tangent=vec2(-radial.y,radial.x);
    float dy=(sheetRadius(p.y+.001,a,e)-sheetRadius(p.y-.001,a,e))/.002;
    float da=(sheetRadius(p.y,a+.001,e)-sheetRadius(p.y,a-.001,e))/.002;
    vec2 side=radial-tangent*da/r;
    vec3 normal=normalize(vec3(side.x,-dy,side.y));
    float lip=exp(-abs(cap-p.y)*108.0);
    float capSlope=(crest(a+.002,e)-crest(a-.002,e))/.004;
    vec3 upper=normalize(vec3(-tangent.x*capSlope/r,1,-tangent.y*capSlope/r));
    return normalize(normal+.97*lip*upper);
}
float poolHeight(float r,Event e) {
    float x=r-e.radius;
    float ring=.010*sin(32.0*x-19.0*e.age)*exp(-sq((x-.24)/.44));
    float cavity=-.10*exp(-sq(r/max(.1,e.radius*.82)))*e.lift;
    return ring+cavity+.045*gauss(x/.082)*e.lift;
}
vec3 pool(vec3 eye,vec3 ray,Event e) {
    if(ray.y>-.012) return studio(ray)*.68;
    float t=max(0.0,-eye.y/ray.y);
    vec3 p=eye+t*ray; float r=max(.001,length(p.xz));
    float slope=(poolHeight(r+.002,e)-poolHeight(r-.002,e))/.004;
    vec2 g=slope*p.xz/r;
    vec3 n=normalize(vec3(-g.x,1,-g.y));
    vec3 rr=refract(ray,n,.7502);
    vec2 bed=p.xz+rr.xz*(.32/max(.1,-rr.y));
    float sand=fbm(bed*5.0);
    vec3 col=mix(vec3(.093,.230,.267),vec3(.28,.402,.37),sand);
    float f=.066+.90*pow(1.0-clamp(dot(-ray,n),0.0,1.0),4.0);
    col=mix(col,studio(reflect(ray,n)),f);
    col+=vec3(.07,.115,.111)*clamp(slope,0.0,.65)*exp(-.75*r);
    return col;
}
float sphereHit(vec3 eye,vec3 ray,vec3 center,float radius) {
    vec3 q=eye-center; float b=dot(q,ray), h=b*b-dot(q,q)+radius*radius;
    return h>0.0?-b-sqrt(h):100.0;
}
vec3 sampleCrown(vec2 uv,Event e) {
    vec3 eye=vec3(1.64,1.52,3.34);
    vec3 ray=cameraRay(uv,eye,vec3(0,.22,0),.255);
    vec3 background=pool(eye,ray,e);
    float groundT=(-.10-eye.y)/min(ray.y,-.01);
    float start=max(0.0,length(eye)-1.38);
    float end=min(groundT,length(eye)+1.25);
    float t=start, previous=sheetField(eye+t*ray,e);
    vec3 n=vec3(0,1,0);
    bool hit=false;
    for(int j=1;j<=64;j++){
        float next=mix(start,end,float(j)/64.0);
        float current=sheetField(eye+next*ray,e);
        if(previous*current<=0.0) {
            float lo=t, hi=next;
            for(int i=0;i<10;i++){
                float mid=.5*(lo+hi);
                if(sheetField(eye+mid*ray,e)*previous>0.0) lo=mid; else hi=mid;
            }
            float root=.5*(lo+hi);
            vec3 p=eye+root*ray;
            if(p.y>=-.005 && p.y<=crest(atan(p.z,p.x),e)){
                t=root; n=sheetNormal(p,e); hit=true; break;
            }
        }
        t=next; previous=current;
    }
    float nearest=hit?t:100.0;
    bool onRim=false;
    vec3 a0=rimPoint(0.0,e);
    for(int j=1;j<=208;j++){
        vec3 b=rimPoint(6.2831853*float(j)/208.0,e);
        vec3 axis=b-a0;
        float len=length(axis);
        axis/=max(.00001,len);
        vec3 w=eye-a0;
        vec3 v=ray-axis*dot(ray,axis), offset=w-axis*dot(w,axis);
        float alongRay=dot(v,offset), v2=max(.000001,dot(v,v));
        float rimY=.5*(a0.y+b.y);
        float radius=.0055+.0075*smoothstep(.43,.78,rimY);
        float h=alongRay*alongRay-v2*(dot(offset,offset)-radius*radius);
        if(h>=0.0){
            float td=(-alongRay-sqrt(h))/v2;
            float along=dot(w+td*ray,axis);
            vec3 center=a0+clamp(along,0.0,len)*axis;
            if(along<0.0 || along>len) td=sphereHit(eye,ray,center,radius);
            if(td<nearest && td>0.0) {
                nearest=td; n=normalize(eye+td*ray-center); hit=true; onRim=true;
            }
        }
        a0=b;
    }
    for(int j=0;j<11;j++){
        float id=float(j), phase=6.2831853*id;
        float a=phase/11.0;
        for(int k=0;k<3;k++) a=(phase-.83*sin(3.0*a+.6)-.32*sin(5.0*a-.7))/11.0;
        float rnd=hash(vec2(id,23.0));
        float release=.20+.16*rnd;
        float age=e.age-release;
        if(age<=0.0 || age>.55) continue;
        Event launch=Event(release,1.0,.24+.48*sqrt(release),.48);
        float y0=crest(a,launch);
        float y=y0+.019+age*(1.85+.69*rnd)-6.5*age*age;
        float dist=sheetRadius(y0,a,launch)+age*(.92+.33*rnd);
        vec3 c=vec3(cos(a)*dist,y,sin(a)*dist);
        float rad=(.014+.016*rnd)*smoothstep(.0,.030,age);
        float td=sphereHit(eye,ray,c,rad);
        if(td<nearest && td>0.0 && c.y>.025){nearest=td;n=normalize(eye+td*ray-c);hit=true;onRim=true;}
    }
    if(!hit) return background;
    vec3 p=eye+nearest*ray;
    n=faceforward(n,ray,n);
    vec3 refracted=refract(ray,n,.7502);
    vec3 transmitted=pool(p+.018*refracted,refracted,e);
    vec3 refl=reflect(ray,n);
    vec3 reflected=studio(refl);
    float tallWindow=gauss((refl.x+.29*refl.z+.40)/.17)*smoothstep(-.38,.24,refl.y);
    float strip=gauss((refl.x-.48*refl.z-.54)/.087)*smoothstep(-.25,.29,refl.y);
    reflected+=vec3(.91,1.02,1.01)*tallWindow+vec3(1.03,.79,.51)*strip;
    float f=.024+.94*pow(1.0-max(dot(-ray,n),0.0),4.0);
    transmitted=mix(transmitted,background,.45);
    vec3 water=mix(transmitted*vec3(.89,.98,.99),reflected,.19+.77*f);
    water+=vec3(.055,.093,.098)*clamp(p.y/.55,0.0,1.0);
    float interior=smoothstep(.04,.36,p.y);
    float band=dot(reflect(ray,n),normalize(vec3(-.58,.70,.39)));
    water+=vec3(.24,.30,.29)*smoothstep(.91,.987,band)*interior;
    if(onRim) {
        float key=.5+.5*dot(n,normalize(vec3(-.40,.79,.46)));
        water+=vec3(.38,.47,.48)*pow(key,3.0);
    }
    water=water/(vec3(1.0)+.20*water)*1.25;
    float skirt=smoothstep(.0,.095,p.y);
    return mix(background,water,smoothstep(.025,.19,e.lift)*(.18+.82*skirt));
}
void main() {
    Event e=impact(); vec2 p=screen();
    vec3 c=sampleCrown(p,e);
    float l=dot(c,vec3(.299,.587,.114));
    vec3 col=mix(uTint*pow(l,1.3)*2.2,vec3(1.,.9,.9),smoothstep(.62,1.,l)*.8);
    vec2 q=gl_FragCoord.xy/uResolution;
    col*=uGain*(.5+.5*smoothstep(1.,.3,length((q-.5)*vec2(1.,1.4))));
    fragColor=finish(col);
}
`;

  const VERT = "#version 300 es\nin vec2 p;\nvoid main() { gl_Position = vec4(p, 0., 1.); }";

  function shader(id, frag, { scale, fps, uniforms, speed = 1 }) {
    const c = Q.$(id);
    const gl = c.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
    if (!gl) return c.classList.add("off");
    const compile = (type, text) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(id + ": " + gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    try {
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, frag));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(id + ": " + gl.getProgramInfoLog(prog));
    } catch (e) {
      console.warn(e);
      return c.classList.add("off");
    }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = (n) => gl.getUniformLocation(prog, n);
    const uRes = U("uResolution"),
      uTime = U("uTime");
    Q.every(fps, (t) => {
      const r = c.parentElement.getBoundingClientRect();
      const k = Math.min(devicePixelRatio || 1, 2) * scale * Q.quality;
      const w = Math.max(16, Math.round(r.width * k)),
        h = Math.max(16, Math.round(r.height * k));
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.uniform2f(uRes, w, h);
      gl.uniform1f(uTime, t * speed);
      uniforms(gl, U, t);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
  }

  const MIX = {
    normal: [1, 0, 0, 0, 1, 0, 0, 0, 1],
    moon: [0.1, 1, 0.3, 0.6, 0.3, 0.2, 0, 0.3, 0.9],
    crash: [1.25, 0.1, 0, 0.3, 0.3, 0, 0.4, 0, 0.25],
    margin: [1.3, 0, 0, 0.2, 0.2, 0, 0.3, 0, 0.2],
    singularity: [0.8, 0.3, 1, 0.4, 0.4, 0.6, 0.6, 0.6, 1],
    kick: [1, 0.55, 0.05, 0.2, 0.3, 0, 0.1, 0.1, 0.3],
  };
  const TINT = {
    normal: [0.85, 0.03, 0.06],
    moon: [0.1, 0.95, 0.45],
    crash: [1, 0.02, 0.03],
    margin: [1, 0.02, 0.03],
    singularity: [0.6, 0.35, 1],
    kick: [1, 0.6, 0.08],
  };

  Q.initShaders = () => {
    const mix = [...MIX.normal],
      tint = [...TINT.normal];
    let pulse = 0;
    Q.on("move", (pct) => (pulse = Math.min(2, pulse + Math.abs(pct) * 30)));
    Q.on("mode", () => (pulse = 1.5));
    shader("c-nebula", NEBULA, {
      scale: 0.34,
      fps: 15,
      uniforms: (gl, U) => {
        const target = MIX[Q.m.mode] || MIX.normal;
        for (let i = 0; i < 9; i++) mix[i] += (target[i] - mix[i]) * 0.12;
        pulse *= 0.93;
        gl.uniformMatrix3fv(U("uMix"), false, mix);
        gl.uniform1f(U("uPulse"), pulse + 0.15 * Math.sin(Q.time * 2.4));
        gl.uniform1f(U("uGain"), 0.72);
      },
    });
    shader("c-splash", SPLASH, {
      scale: 0.5,
      fps: 24,
      speed: 1.4,
      uniforms: (gl, U) => {
        const target = TINT[Q.m.mode] || TINT.normal;
        for (let i = 0; i < 3; i++) tint[i] += (target[i] - tint[i]) * 0.1;
        gl.uniform3fv(U("uTint"), tint);
        gl.uniform1f(U("uGain"), 1);
      },
    });
  };
})();
