import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  NormalBlending,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from "three";

export const noise = `
float hash(vec3 p){
  p=fract(p*0.1031);
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float noise3(vec3 p){
 vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
 vec2 d=vec2(0.,1.);
 return mix(mix(mix(hash(i),hash(i+d.yxx),f.x),mix(hash(i+d.xyx),hash(i+d.yyx),f.x),f.y),
            mix(mix(hash(i+d.xxy),hash(i+d.yxy),f.x),mix(hash(i+d.xyy),hash(i+d.yyy),f.x),f.y),f.z);
}
float fbm(vec3 p){
 float s=0.;
 for(int i=0;i<5;i++){s+=noise3(p)*exp2(-float(i+1));p=p.yzx*2.08+3.1;}
 return s;
}
`;
const common = `uniform float t, heat, aspectScale, motion;
const float tau=6.28318530718;
`;

// Shared uniforms keep every effect seekable, including the dust emitted before a pause.
export function graphics() {
  const root = new Group();
  const uniforms = {
    t: { value: 0 },
    heat: { value: 0 },
    aspectScale: { value: 1 },
    motion: { value: 1 },
  };
  let seed = 127;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

  function cloud(count: number, code: string, parent = root) {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute(
      "seed",
      new BufferAttribute(Float32Array.from({ length: count * 4 }, rand), 4),
    );
    const obj = new Points(
      geometry,
      new ShaderMaterial({
        uniforms,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        vertexShader:
          common +
          `
        attribute vec4 seed;
        varying vec4 tint;
        void main(){
          float a=seed.x,b=seed.y,c=seed.z,d=seed.w;
          vec3 pos=vec3(0.),col=vec3(1.);
          float radius=.02,opacity=1.;
          ${code}
          vec4 mv=modelViewMatrix*vec4(pos,1.);
          gl_Position=projectionMatrix*mv;
          float pointWidth=radius*aspectScale/max(.01,-mv.z);
          gl_PointSize=clamp(pointWidth,1.,170.);
          tint=vec4(col,opacity*min(pointWidth,1.));
        }
      `,
        fragmentShader: `varying vec4 tint;
        void main(){
          vec2 uv=gl_PointCoord*2.-1.;
          float v=max(0.,1.-dot(uv,uv));
          gl_FragColor=vec4(tint.rgb,tint.a*v*v*v);
        }`,
      }),
    );
    obj.frustumCulled = false;
    parent.add(obj);
    return obj;
  }
  function glow(radius: number, color: string, power = 1) {
    const v = new Color(color).convertLinearToSRGB();
    const halo = new Mesh(
      new PlaneGeometry(radius, radius),
      new ShaderMaterial({
        uniforms: { tone: { value: v }, power: { value: power } },
        blending: AdditiveBlending,
        transparent: true,
        depthWrite: false,
        vertexShader: `varying vec2 coord;
       void main(){coord=uv*2.-1.;
       vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);
       mv.xy+=position.xy*length(modelMatrix[0].xyz);
       gl_Position=projectionMatrix*mv;}`,
        fragmentShader: `varying vec2 coord;uniform vec3 tone;uniform float power;
       void main(){float r=length(coord);
       gl_FragColor=vec4(tone,power*max(0.,exp(-6.*r)-.0025));}`,
      }),
    );
    root.add(halo);
    return halo;
  }
  function body(
    size: number,
    kind: "sun" | "giant" | "rock" | "gas" | "ice" | "companion" | "dark",
  ) {
    const geo = new SphereGeometry(size, 96, 64);
    if (kind === "ice") {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const v = new Vector3().fromBufferAttribute(p, i).normalize();
        v.multiplyScalar(
          size *
            (1 +
              0.11 * Math.cos(8 * v.x + v.z * 3) * Math.sin(7 * v.y) +
              0.07 * Math.sin(16 * (v.x + v.z))),
        );
        p.setXYZ(i, v.x * 1.35, v.y * 0.86, v.z);
      }
      geo.computeVertexNormals();
    }
    const obj = new Mesh(
      geo,
      new ShaderMaterial({
        uniforms: { ...uniforms, lightDir: { value: new Vector3(-1, 0.35, 0.55).normalize() } },
        vertexShader: `
        varying vec3 v,n,eye;
        void main(){
          v=normalize(position);
          n=normalize(mat3(modelMatrix)*normal);
          eye=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
        fragmentShader:
          common +
          noise +
          `
        varying vec3 v,n,eye;
        uniform vec3 lightDir;
        void main(){
          vec3 p=normalize(v);
          float mu=max(0.,dot(normalize(n),normalize(eye)));
          float rim=pow(1.-mu,3.);
          float day=dot(normalize(n),lightDir);
          float clouds=fbm(p*3.+t*2.);
          float cell=fbm(p*11.+clouds*4.+t);
          float grain=noise3(p*170.);
          vec3 color;
          ${
            {
              sun: `color=mix(vec3(1.,.51,.19),vec3(1.3,1.28,1.),cell+.35*mu)+grain*.08;`,
              giant: `
              float fire=clamp((clouds*.65+cell*.55-.25)*1.7+.17*grain,0.,1.);
              color=mix(vec3(.29,.032,.006),vec3(1.4,.51,.08),fire);
              color+=vec3(.69,.61,.41)*smoothstep(.59,.99,fire);
              color*=.72+.35*mu;
              color+=rim*vec3(.9,.26,.02);`,
              companion: `color=vec3(1.,.93,.74)+.26*mu;`,
              ice: `color=vec3(.64,.78,.85)*(.12+max(day,0.))*(.2+.65*cell+.45*grain)+vec3(.1,.3,.38)*rim;`,
              dark: `color=vec3(.012,.009,.014)+vec3(.72,.33,.13)*rim*(.4+.6*clouds);`,
              rock: `
              float cracks=abs(cell-.52);
              float lava=1.-smoothstep(.001,.036+.18*heat,cracks);
              color=vec3(.55,.38,.28)*(.19+max(day,0.))*(.6*clouds+grain*.5);
              color+=vec3(1.,.24,.04)*lava*(.18+heat*1.4)+heat*vec3(.8,.19,.04)+vec3(.6,.21,.03)*rim;`,
              gas: `
              float bands=sin(43.*p.y+clouds*7.+cell*1.3);
              float gas=fbm(vec3(p.x*4.+t*3.,p.y*33.+clouds*3.,p.z*5.));
              float strength=heat*(.28+smoothstep(-.45,1.,day)*.88);
              color=mix(vec3(.15,.16,.28),vec3(.87,.75,.66),gas+.14*bands)*(.16+.96*max(day,0.));
              color+=strength*mix(vec3(.9,.08,.008),vec3(1.43,.74,.19),gas+.25*bands);
              color+=rim*mix(vec3(.24,.43,.65),vec3(1.,.43,.09),heat);`,
            }[kind]
          }
          gl_FragColor=vec4(color,1.);
        }`,
      }),
    );
    root.add(obj);
    return obj;
  }

  function disk(radius: number, style: "rings" | "dust" | "core") {
    const obj = new Mesh(
      new PlaneGeometry(radius * 2, radius * 2),
      new ShaderMaterial({
        uniforms,
        transparent: true,
        side: DoubleSide,
        depthWrite: false,
        blending: style === "rings" ? NormalBlending : AdditiveBlending,
        vertexShader: `varying vec2 coord;
       void main(){coord=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:
          common +
          noise +
          `
        varying vec2 coord;
        float band(float r,float m,float w){float v=(r-m)/w;return exp(-v*v);}
        void main(){
          float r=length(coord);
          if(r>1.||r<.035) discard;
          float a=atan(coord.y,coord.x)+t*3./pow(.2+r,1.5);
          float grain=fbm(vec3(r*150.,0.,0.));
          float curls=fbm(vec3(cos(a+r*5.)*4.,sin(a+r*5.)*4.,r*47.));
          float line=.5+.5*cos(r*440.+grain*8.);
          vec3 col; float density;
          ${
            {
              rings: `
              float f=.34+.65*grain+.23*line;
              col=mix(vec3(.19,.095,.064),vec3(1.,.74,.44),grain)*f;
              col+=vec3(.49,.39,.27)*(band(r,.77,.007)+band(r,.54,.015)+band(r,.94,.003));
              density=(1.-smoothstep(.56,1.,r))*(1.-.56*band(r,.71,.019)-.82*band(r,.83,.008));
              density*=smoothstep(.07,.1,r); `,
              dust: `
              float f=band(r,.069,.04)+band(r,.31,.095)+.6*band(r,.44,.037)+.74*band(r,.71,.092)+.46*band(r,.9,.05);
              col=mix(vec3(.44,.45,.84),vec3(1.,.59,.31),.35+.65*curls);
              density=f*(.15+.81*grain+.15*line+.55*curls)*(.85+.29*cos(a+5.*r));`,
              core: `
              density=(band(r,.39,.04)+.8*band(r,.5,.18)+.21*band(r,.75,.17))*(curls+.7);
              col=mix(vec3(.97,.14,.02),vec3(1.,.93,.71),grain+.25*cos(a));`,
            }[style]
          }
          gl_FragColor=vec4(col,clamp(density,0.,1.));
        }`,
      }),
    );
    obj.rotation.x = -Math.PI / 2;
    root.add(obj);
    return obj;
  }
  const sky = cloud(
    13500,
    `
    float h=2.*b-1.,ring=sqrt(1.-h*h);
    pos=110.*vec3(ring*cos(tau*a),h,ring*sin(tau*a));
    radius=(.21+.45*pow(c,9.))/projectionMatrix[1][1]*2.4;
    col=mix(vec3(.57,.74,1.),vec3(1.,.82,.64),d);
    opacity=.19+.78*c;`,
  );
  sky.renderOrder = -5;
  return { root, uniforms, body, glow, cloud, disk, sky };
}
export type Graphics = ReturnType<typeof graphics>;
