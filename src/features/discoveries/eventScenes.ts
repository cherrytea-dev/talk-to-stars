import { BufferGeometry, Line, LineBasicMaterial, Vector3 } from "three";
import {
  apparentSpeed,
  EARTH,
  heatRise,
  passage,
  ramp,
  ringLight,
  tau,
  TOUR,
  type EventId,
} from "./events";
import type { Graphics } from "./eventGraphics";

export interface Frame {
  t: number;
  angle: number;
  view: string;
  observed: boolean;
}
type XYZ = [number, number, number];
export type Pose = { eye: XYZ; look?: XYZ; zoom?: number };
type Animate = (frame: Frame) => Pose;
const orbit = (eye: XYZ, view: string): Pose => ({
  eye: view === "Overhead" ? [0, Math.hypot(...eye), 0.01] : eye,
});

function eclipse({ body, glow, disk, cloud }: Graphics): Animate {
  const star = body(0.61, "sun"),
    halo = glow(8, "#ffab51", 4);
  star.position.z = halo.position.z = -4;
  halo.renderOrder = -2;
  const rings = disk(3.3, "rings"),
    planet = body(0.265, "dark");
  rings.rotation.x += 0.32;
  const dust = cloud(
    14500,
    `
    float r=.32+2.9*a;
    float phi=b*tau+t*1.6/pow(r,1.5);
    pos=vec3(r*cos(phi),r*sin(phi),.055*(c-.5));
    radius=.012+.02*d;
    col=vec3(1.,.72,.39);
    opacity=.38;`,
  );
  dust.rotation.copy(rings.rotation);
  return ({ t, view }) => {
    const earth = view === EARTH;
    const x = (t - 0.5) * 7.4;
    // Keep the crossing centred in the observer frame, and the rings centred in orbit.
    rings.position.x = dust.position.x = planet.position.x = earth ? x : 0;
    star.position.x = halo.position.x = earth ? 0 : -x;
    halo.material.uniforms.power.value = earth ? 4 * ringLight(t) : 4;
    dust.visible = !earth;
    if (earth) return { eye: [0, 0, 45], zoom: 14 };
    if (view === TOUR) return { eye: [1.35, 0.8 - 1.6 * t, 4.7 - 8 * t], look: [0, 0, -4] };
    return { eye: [4.8, 2.4, 8.5] };
  };
}

function giant({ body, glow, cloud }: Graphics): Animate {
  const main = body(1.48, "giant");
  glow(15, "#ff521b", 1.82);
  const partner = body(0.09, "companion"),
    halo = glow(2, "#bcdcff", 4);
  cloud(
    24000,
    `
    float phi=tau*a, h=b*2.-1.,ring=sqrt(1.-h*h);
    float r=1.48+.92*pow(c,3.)*(.7+.3*sin(13.*phi+t*tau+8.*h));
    pos=r*vec3(ring*cos(phi),h,ring*sin(phi));
    radius=.055+.24*d;
    col=vec3(1.,.28,.046);
    opacity=.12*(1.-c);`,
  );
  cloud(
    26000,
    `
    float age=a*a, phi=tau*(t-.95*age);
    float width=.06+age*.71;
    float r=2.27+1.71*age+width*(b+c-1.);
    pos=vec3(r*cos(phi),width*(2.*d-1.+.38*sin(23.*age+phi*2.)),r*sin(phi));
    radius=.035+.17*c;
    opacity=(.013+.088*age)*(1.-age);
    col=mix(vec3(.48,.72,1.),vec3(1.,.31,.048),smoothstep(.0,.19,age));`,
  );
  return ({ view, t }) => {
    main.rotation.y = -t * 2;
    partner.position.set(2.27 * Math.cos(t * tau), 0, 2.27 * Math.sin(t * tau));
    halo.position.copy(partner.position);
    halo.visible = view !== EARTH || partner.position.z > 0 || Math.abs(partner.position.x) > 1.45;
    if (view === EARTH) return { eye: [0, 0, 32], zoom: 4 };
    return orbit([2, 5.6, 6.8], view);
  };
}

function jet({ body, glow, cloud, disk, uniforms }: Graphics): Animate {
  const hole = body(0.29, "dark"),
    core = disk(0.98, "core"),
    bloom = glow(6, "#ff7b37", 2.4);
  hole.position.x = core.position.x = bloom.position.x = -3.6;
  core.rotation.set(0.3, 1.19, 0.1);
  cloud(
    40000,
    `
    float l=a*7.7;
    float w=(.06+.053*l)*(.86+.12*cos(5.*l));
    float phi=tau*b+l*2.-t*6.;
    float r=w*(.16+.86*c);
    pos=vec3(l-3.6,r*cos(phi)+w*.46*sin(l*3.),r*sin(phi));
    float shock=pow(.5+.5*cos(l*3.93+.4*sin(l*6.)),9.);
    float knot=pow(.5+.5*cos(6.*(l-1.3*t*motion)),14.);
    radius=.037+.15*d;
    col=mix(vec3(.26,.26,1.),vec3(1.,.31,.74),c);
    opacity=(.018+.098*knot+.067*shock)*(1.-smoothstep(5.3,7.7,l))*smoothstep(.2,.53,l);
    // Reduce overlap when looking nearly along the jet axis.
    opacity*=length(cameraPosition)<15.?.18:min(1.,pow(24.2/projectionMatrix[1][1],1.6));`,
  );
  const beacon = glow(1.7, "#adeaff", 3.9);
  return ({ view, angle, observed, t }) => {
    const speed = observed ? apparentSpeed(angle) / 0.985 : 1;
    uniforms.motion.value = speed;
    const l = 7.2 * (speed === 1 ? t : (t * speed) % 1);
    beacon.position.set(l - 3.6, (0.06 + 0.053 * l) * 0.46 * Math.sin(l * 3), 0);
    beacon.scale.setScalar(1);
    if (view === TOUR) return { eye: [-4.8 + t * 7.6, 0.64, 1.05], look: [-2.8 + t * 7.6, 0, 0] };
    const theta = (angle * tau) / 360;
    beacon.scale.setScalar(Math.max(0.43, Math.sin(theta)));
    const zoom = 10 / Math.max(0.39, Math.sin(theta));
    return { eye: [80 * Math.cos(theta), 1.2, 80 * Math.sin(theta)], zoom };
  };
}

function heat({ root, body, glow, uniforms }: Graphics): Animate {
  const planet = body(0.13, "gas"),
    sun = body(0.26, "sun"),
    flare = glow(5, "#ffb84d", 4);
  const points = Array.from({ length: 241 }, (_, i) => {
    const p = passage(i / 240);
    return new Vector3(p.x * 24, 0, p.z * 24);
  });
  const path = new Line(
    new BufferGeometry().setFromPoints(points),
    new LineBasicMaterial({ color: 0x8db8ce, transparent: true, opacity: 0.46 }),
  );
  root.add(path);
  return ({ view, t }) => {
    const p = passage(t),
      follow = view === "Follow planet";
    const dir = new Vector3(-p.x, 0, -p.z).normalize();
    planet.material.uniforms.lightDir.value.copy(dir);
    uniforms.heat.value = heatRise(t) / 610;
    planet.rotation.y = -t * 6;
    path.visible = !follow;
    if (follow) {
      planet.scale.setScalar(8);
      planet.position.set(0, 0, 0);
      sun.position.copy(dir).multiplyScalar(5 + 35 * p.au);
      flare.position.copy(sun.position);
      sun.scale.setScalar(1.73);
      flare.scale.setScalar(1.8);
      // Keep the illuminated limb in view throughout the near passage.
      return { eye: [dir.x * 2.1 - dir.z * 4.05, 1.35, dir.z * 2.1 + dir.x * 4.05] };
    }
    planet.scale.setScalar(1);
    sun.scale.setScalar(1);
    flare.scale.setScalar(1);
    planet.position.set(24 * p.x, 0, 24 * p.z);
    sun.position.set(0, 0, 0);
    flare.position.set(0, 0, 0);
    return { eye: [-1, 9.3, 0.001], look: [-1, 0, 0] };
  };
}

function nursery({ body, glow, disk, cloud }: Graphics): Animate {
  body(0.112, "sun");
  glow(3.6, "#ffde9e", 4.8);
  disk(4.1, "dust");
  const planets = [14, 57].map((au, i) => {
    const globe = body(i ? 0.099 : 0.125, "gas"),
      halo = glow(0.98, "#ff9b53", 3.2);
    const flow = cloud(
      3650,
      `
      float r=(.022+.32*a)*${i ? "1." : "0.66"};
      float phi=13.*a+floor(b*2.)*3.14159+t*45.+.75*(c-.5);
      pos=vec3(r*cos(phi),.06*(d-.5),r*sin(phi));
      radius=.012+.04*c;opacity=.22*(1.-a);
      col=vec3(1.,.57,.21);`,
    );
    return { globe, halo, flow, r: (4.1 * au) / 100, turns: (57 / au) ** 1.5 };
  });
  cloud(
    12000,
    `
    float r=4.1*(.18+.8*a);
    float phi=b*tau+t*tau*pow(2.337/r,1.5);
    pos=vec3(r*cos(phi),r*.09*(c-.5),r*sin(phi));
    col=vec3(1.,.78,.53);radius=.02+.032*d;opacity=.24*smoothstep(.15,.43,abs(r-2.337));`,
  );
  return ({ t, view }) => {
    planets.forEach(({ globe, halo, flow, r, turns }, i) => {
      const phi = t * tau * turns + i * 3;
      globe.position.set(Math.cos(phi) * r, 0, Math.sin(phi) * r);
      globe.material.uniforms.lightDir.value.copy(globe.position).normalize().negate();
      halo.position.copy(globe.position);
      flow.position.copy(globe.position);
    });
    if (view === TOUR) return { eye: [1.13, 0.53 - t, 5.1 - 9 * t], look: [0, 0.02, 3.8 - 9 * t] };
    return orbit([3.2, 6.6, 7.6], view);
  };
}

function comet({ body, glow, cloud }: Graphics): Animate {
  const parts = [0.31, 0.17, 0.23, 0.145, 0.115].map((r, i) => {
    const stone = body(r, "ice"),
      coma = glow(r * 9, "#52ddeb", 1.65);
    const dust = cloud(
      5700,
      `
      float age=a*a;
      float w=(.13+age*.46);
      float phase=b*tau;
      pos=vec3(-age*3.15,w*cos(phase)*c+age*.72,w*sin(phase)*c);
      col=mix(vec3(.24,.62,1.),vec3(.85,1.,.91),b);
      radius=.03+.084*d;
      opacity=.105*(1.-age);`,
    );
    return { r, stone, coma, dust, index: [0, 1, -1, 2, -1][i] };
  });
  const burst = cloud(
    11500,
    `
    float age=max(0.,t-.075);
    float h=2.*b-1.,r=sqrt(1.-h*h);
    pos=age*(.35+2.6*c)*vec3(r*cos(a*tau)-age,h,r*sin(a*tau));
    radius=.03+.08*d;opacity=.35*(1.-smoothstep(.08,.58,age))*step(.075,t);
    col=vec3(.63,.86,1.);`,
  );
  return ({ t, view }) => {
    const split = Math.max(0, t - 0.075),
      late = Math.max(0, t - 0.816);
    burst.position.x = -0.8 * split;
    parts.forEach(({ stone, coma, dust, index, r }, i) => {
      const active = i === 0 || t >= (i === 4 ? 0.816 : 0.075);
      stone.visible = coma.visible = dust.visible = active;
      const k = (index - 0.36) * split;
      stone.position.set(
        1.52 * k + (i === 4 ? late * 2 : 0),
        -0.76 * k + (i === 4 ? late * 3 : 0),
        split * Math.sin(i * 4),
      );
      stone.scale.setScalar(
        i === 0
          ? 1.5 - 0.5 * ramp(0.075, 0.19, t)
          : ramp(i === 4 ? 0.816 : 0.075, i === 4 ? 0.87 : 0.17, t),
      );
      stone.rotation.set(t * 6, i + t * 9, t * 4);
      coma.position.copy(stone.position);
      dust.position.copy(stone.position);
      dust.scale.setScalar(0.38 + 2 * r);
    });
    if (view === EARTH) return { eye: [0, 0, 33], zoom: 4.9 };
    return orbit([2, 2.5, 6.55], view);
  };
}

function impact({ body, glow, cloud, uniforms }: Graphics): Animate {
  const worlds = [body(0.71, "rock"), body(0.62, "rock")];
  const flash = glow(9, "#ffbc62", 8);
  const star = body(0.16, "sun"),
    sunlight = glow(4.5, "#ffbd76", 4);
  // An expanding shell leads the slower particles stripped from both bodies.
  cloud(
    12000,
    `
    float age=max(0.,t-.28);
    float r=(1.-exp(-5.3*age))*(4.4+.22*c);
    float h=2.*b-1.,w=sqrt(1.-h*h);
    pos=r*vec3(w*cos(a*tau),h*.67,w*sin(a*tau));
    pos.y+=.32*pos.x;
    radius=.04+.052*d;
    opacity=step(.28,t)*.23*(1.-smoothstep(.06,.27,age));
    col=vec3(1.,.51,.19);`,
  );
  cloud(
    39000,
    `
    float u=max(0.,t-.28);
    float spread=1.-exp(-5.*u);
    float phi=tau*a;
    float h=2.*b-1.,w=sqrt(1.-h*h);
    float r=(.42+3.1*c)*spread;
    vec3 outflow=r*vec3(w*cos(phi),h*.6,w*sin(phi));
    outflow.y+=outflow.x*.32;
    float orbit=2.6+.88*(b+c-1.);
    float phase=3.14159+(d-.5)*.24+max(0.,u-.19)*29.*(pow(2.6/orbit,1.5)-1.+.21*(a-.5));
    orbit+=.25*(d-.5);
    float pullback=smoothstep(.16,.55,u);
    vec3 ring=vec3(orbit*(1.+cos(phase)),.19*(a-.5),orbit*sin(phase));
    pos=mix(outflow,ring,pullback)-vec3(2.6*pullback,0.,0.);
    radius=(.021+.081*d)*(1.-.56*pullback);
    opacity=step(.28,t)*(.035+.22*d);
    col=mix(vec3(1.,.22,.02),vec3(1.,.88,.5),b*b+.37*(1.-spread));
    col=mix(col,vec3(.83,.57,.45),.51*pullback);`,
  );
  return ({ t, view }) => {
    const age = t - 0.28,
      pull = ramp(0.16, 0.55, age);
    uniforms.heat.value = ramp(0.235, 0.33, t);
    worlds.forEach((world, i) => {
      const side = i * 2 - 1;
      world.position.set(side * (0.64 - 7.5 * Math.min(0.088, age)) - 2.6 * pull, side * 0.12, 0);
      world.rotation.y = side * t * 3;
      world.scale.setScalar(1 - ramp(0, 0.14, age));
      world.visible = age < 0.14;
    });
    flash.material.uniforms.power.value = 11 * ramp(0.25, 0.29, t) * (1 - ramp(0.29, 0.48, t));
    star.visible = sunlight.visible = pull > 0;
    star.position.x = sunlight.position.x = 2.6 * (1 - pull);
    star.scale.setScalar(pull);
    sunlight.scale.setScalar(pull);
    return orbit([0.6, 2.8 + 3 * pull, 6.9], view);
  };
}
export const scenes: Record<EventId, (g: Graphics) => Animate> = {
  eclipse,
  giant,
  heat,
  jet,
  comet,
  impact,
  nursery,
};
