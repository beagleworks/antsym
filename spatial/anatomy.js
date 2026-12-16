// L. niger. +X is the head, +Y the dorsum. Dimensions are deliberately
// enlarged for viewing. Distinguish measured traces from design choices in
// research/3d.md. All surfaces are generated locally, including the eyes.
import {T,c,PI,TAU,cos,sin,abs,max,indexed} from './kit.js';

// Scale ratios at the mean head length, Seifert (1992), pp. 27–28.
export const HL=3.30,HW=HL/1.0594,SCAPE=HL*.9376;
const umber=0x493128,bean=0x392922,russet=0x77452f,chestnut=0x613c2d,
      bronze=0x88563b,cuticle=0x392f2a,suture=0x332721,
      amber=0xb7743a,horn=0x95613a,coffee=0x523831;

export function chitin(){
  // Broad, low-contrast studio reflections keep the contours readable in a
  // shaft. The dominant illumination still comes from the garden's lights.
  const material=new T.MeshStandardMaterial({
    vertexColors:true,roughness:.365,metalness:.045
  });
  material.onBeforeCompile=shader=>{
    const token='#include <opaque_fragment>';
    shader.fragmentShader=shader.fragmentShader.replace(token,`
      vec3 antN = normalize(normal);
      vec3 antV = normalize(vViewPosition);
      float edge = pow(1. - clamp(dot(antN,antV),0.,1.),3.0);
      float panel = max(0.,dot(antN,normalize(antV+vec3(-.58,.78,.15))));
      float bounce = max(0.,dot(antN,normalize(antV+vec3(.68,.27,-.43))));
      outgoingLight += .32*diffuseColor.rgb;
      outgoingLight += vec3(.82,.91,1.)*(.042*edge + .028*pow(panel,14.)+.023*pow(bounce,29.));
      outgoingLight += vec3(1.,.90,.76)*(.11*pow(panel,96.));
      #include <opaque_fragment>
    `);
  };
  return material;
}

// A stack of elliptical sections, with independent height and half-width.
// The cross-section can be slightly square, as for a worker's head capsule.
class Shell {
  constructor(detail){
    this.xyz=[];this.rgb=[];this.index=[];
    this.fine=detail;this.n=detail?18:9;
  }
  rings(rows,{sides=this.n,z=0,curve=1,bow=0}={}){
    const start=this.xyz.length/3;
    const shaped=v=>curve===1?v:Math.sign(v)*Math.pow(abs(v),curve);
    for(let j=0;j<rows.length;j++){
      const [x,y,ry,rz,color,offset=0]=rows[j];
      const tint=c(color);
      for(let i=0;i<sides;i++){
        const a=TAU*i/sides,dy=shaped(cos(a)),dz=shaped(sin(a));
        const l=.88+.12*dy+.035*abs(dz);
        this.xyz.push(x+bow*dy*ry,y+ry*dy,z+offset+rz*dz);
        this.rgb.push(tint.r*l,tint.g*l,tint.b*l);
        if(j){
          const u=start+(j-1)*sides+i,v=start+(j-1)*sides+(i+1)%sides;
          this.index.push(u,v,u+sides,v,v+sides,u+sides);
        }
      }
    }
  }
  oval(x,y,z,a,b,d,col,sides=this.fine?10:6){
    const rows=[],n=max(4,Math.ceil(.6*sides));
    for(let j=0;j<=n;j++){
      const k=PI*j/n;
      rows.push([x-a*cos(k),y,b*sin(k),d*sin(k),col]);
    }
    this.rings(rows,{z,sides});
  }
  geometry(){return indexed(this.xyz,this.rgb,this.index)}
}

function head(fine){
  const shell=new Shell(fine);
  const shape=[
    [-1.65, .18,0,0,bean], [-1.53,.2,.73,1.03,bean],
    [-1.3,.17,1.14,1.34,cuticle],[-.86,.10,1.39,1.52,0x46362f],
    [-.30,.05,1.46,HW/2,0x473830],[.29,.01,1.42,1.51,0x4d362e],
    [.8,-.08,1.18,1.33,umber],[1.20,-.13,.94,1.11,chestnut],
    [1.49,-.17,.58,.91,chestnut],[1.65,-.2,0,0,bean]
  ];
  shell.rings(shape,{curve:.8});
  for(const sign of [-1,1]){
    const z=1.495*sign;
    // Small lateral eyes, set flush into the capsule.
    shell.oval(.025,.24,z,.379,.362,.141,0x161519,fine?13:7);
    if(fine){
      shell.oval(.045,.27,1.553*sign,.329,.31,.105,0x100f13,12);
      shell.oval(-.09,.448,1.62*sign,.05,.051,.028,0x987e60,6);
    }
    // Socket and clypeus. The antenna pivots about the socket.
    shell.oval(1.024,.795,.665*sign,.247,.203,.216,coffee);
    shell.oval(1.418,-.535,.638*sign,.313,.337,.31,russet);
    // Opposing, inconspicuous, pointed jaws.
    shell.rings([
      [1.14,-.4,0,0,umber,.72*sign],[1.44,-.47,.344,.236,russet,.78*sign],
      [1.81,-.48,.263,.225,bronze,.61*sign],[2.07,-.50,.153,.154,horn,.25*sign],
      [2.16,-.56,0,0,umber,-.035*sign]
    ],{sides:fine?8:5});
  }
  if(fine)shell.oval(1.43,-.055,0,.262,.38,.62,0x724734);
  return shell.geometry();
}

function trunk(fine,queen){
  const shell=new Shell(fine);
  // Three distinct profiles. Rounded pronotum, depression above the
  // middle legs and a domed propodeum. The dealate queen keeps the
  // enlarged flight musculature region and the wing attachment scars.
  const worker=[
    [-1.86,-.28,0,0,bean],[-1.68,-.15,.52,.55,umber],[-1.38,.01,.83,.78,chestnut],
    [-1.08,.06,.89,.84,0x734838],[-.73,-.027,.70,.74,chestnut],
    [-.51,-.16,.546,.66,bean],[-.41,-.135,.563,.67,coffee],
    [-.13,-.07,.76,.80,chestnut],[.31,.04,.97,.905,0x744a37],
    [.74,.12,1.05,1.01,russet],[.89,.095,1.03,1.019,coffee],
    [.95,.108,1.081,1.078,chestnut],[1.45,.088,1.157,1.17,0x79503e],
    [1.9,.04,1.023,1.04,chestnut],[2.21,-.033,.755,.733,umber],[2.45,-.08,.53,.466,bean],[2.7,-.08,0,0,bean]
  ];
  const dealate=[
    [-2.8,-.3,0,0,umber],[-2.55,-.12,.84,.99,chestnut],[-2.11,.038,1.30,1.55,umber],
    [-1.78,.18,1.40,1.78,coffee],[-1.6,.25,1.59,1.95,0x5f463d],
    [-1.31,.33,1.76,2.045,0x604639],[-1.15,.34,1.68,2.077,bean],
    [-1.08,.4,1.76,2.097,0x614a3c],[-.36,.463,1.82,2.118,0x534038],
    [.47,.44,1.81,2.03,0x5d4337],[1.12,.35,1.62,1.86,0x5c4237],
    [1.56,.17,1.45,1.68,bean],[1.64,.16,1.47,1.68,umber],
    [2.07,.04,1.24,1.32,0x6e4837],[2.47,-.036,.837,1.035,umber],[2.87,-.07,.50,.57,bean],
    [3.23,-.09,0,0,bean]
  ];
  shell.rings(queen?dealate:worker);
  // One upright petiolar scale. Narrow connections remain visible
  // from both the side and above.
  const x=queen?-3.07:-2.202,r=queen?1.16:1;
  shell.oval(x,-.32,0,.91*r,.303*r,.346*r,umber);
  shell.rings([
    [x-.355,-.12,0,0,bean],[x-.24,.1,.552*r,.51*r,umber],
    [x-.077,.31,.812*r,.628*r,chestnut],[x+.085,.29,.798*r,.59*r,umber],
    [x+.21,.045,.485*r,.435*r,bean],[x+.311,-.13,0,0,bean]
  ],{bow:-.125});
  for(const side of [-1,1]){
    if(queen){
      shell.oval(-.47,.40,side*1.966,.592,.39,.193,0x39271e);
      if(fine)shell.oval(-.50,.54,side*2.09,.332,.132,.119,0x946244);
    }
    for(let i=-1;i<2;i++){
      const z=side*(queen?1.36:.565);
      shell.oval(.14+i*(queen?1.46:1.16),queen?-.87:-.591,z,.408,.44,queen?.47:.32,coffee);
    }
  }
  return shell.geometry();
}

// Gaster is made in its own coordinate system, attached at x=0.
// Shallow overlapping lips catch light separately as the body turns.
function gaster(fine,queen){
  const s=new Shell(fine),rows=[];
  const length=queen?6.97:5.12,y=queen?2.29:1.634,z=queen?2.545:1.89;
  const plate=(fraction,rel,color)=>{
    const t=fraction;
    const radius=Math.pow(max(0,4*t*(1-t)),.544)*(.866+.232*t)*rel;
    rows.push([(t-1)*length,(1-t)*(.47+1.15*t),radius*y,radius*z,color]);
  };
  plate(0,0,0x291e1c);plate(.024,.88,bean);plate(.082,1,cuticle);
  for(const t of [.128,.29,.495,.72]){
    if(fine)plate(t-.043,1,0x40342d);
    plate(t-.014,.995,0x413630);plate(t-.006,.98,suture);
    plate(t,.984,0x5b4633);plate(t+.006,1.002,0x544437);
    plate(t+.028,1.004,cuticle);
  }
  plate(.83,1,0x483832);plate(.9,1,0x51392d);
  plate(.962,.93,umber);plate(.991,.88,bean);plate(1,0,bean);
  s.rings(rows,{sides:fine?24:10,bow:-.067});
  return s.geometry();
}

// Limb sections are scaled along +X by the pose solver. Keep the tibia
// tapered and the tarsus much finer than the femur even at low zoom.
function segment(profile,fine,r=.1){
  const shell=new Shell(fine);
  shell.rings(profile.map(([x,width,col,h=0])=>[x,h,r*width,r*width,col]),{sides:fine?8:5});
  return shell.geometry();
}
function flagellum(fine){
  const rows=[[0,.47,umber]];
  const n=fine?11:4;
  for(let i=0;i<n;i++){
    const r=(i>n*.6?1.14:1)-.052*i/n;
    const h=x=>.127*sin(PI*x);
    rows.push([i/n,r*.82,coffee,h(i/n)],[(i+.46)/n,r,i===n-1?amber:horn,h((i+.46)/n)],
      [(i+.94)/n,r*.94,bronze,h((i+.94)/n)]);
  }
  rows.push([1,0,horn]);
  return segment(rows,fine,fine?.086:.116);
}
export function anatomy(fine){
  return {
    head:head(fine),
    trunk:trunk(fine,false),queen:trunk(fine,true),
    gaster:gaster(fine,false),royal:gaster(fine,true),
    scape:segment([[0,1.25,bean],[.12,.85,horn],[.79,.81,bronze],[.964,1.18,amber],[1.027,.3,chestnut]],fine,fine?.101:.124),
    flag:flagellum(fine),
    femur:segment([[-.059,0,coffee],[0,.84,horn],[.19,.91,chestnut],[.45,1.08,umber],[.86,.76,chestnut],[.99,.69,horn],[1.04,0,horn]],fine,.191),
    tibia:segment([[-.038,0,horn],[0,.87,bronze],[.26,.86,umber],[.87,1.03,chestnut],[1.03,.72,horn],[1.06,0,horn]],fine,.138),
    foot:segment([[-.09,0,chestnut],[0,1.02,horn],[.55,.78,bronze],[.8,.60,horn],[1,.83,coffee],[1.036,0,coffee]],fine,.105)
  };
}
