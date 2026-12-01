// Adapted from GhostCatcg/3d-earth (MIT, Copyright 2022 GhostCat).
// License: public/vendor/ghostcat-earth/LICENSE. Radius rescaled from 50 to 2.
export const techEarthVertex = `
  varying vec2 vUv; varying vec3 vNormal; varying vec3 vp; varying vec3 vPositionNormal;
  void main(){
    vUv=uv;vNormal=normalize(normalMatrix*normal);vp=position*25.0;
    vPositionNormal=normalize((modelViewMatrix*vec4(position,1.0)).xyz);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
  }
`
export const techEarthFragment = `
  uniform vec3 glowColor;uniform vec3 mapColor;uniform float bias;uniform float power;uniform float time;
  uniform float scale;uniform sampler2D map;uniform sampler2D landMask;
  varying vec2 vUv;varying vec3 vp;varying vec3 vNormal;varying vec3 vPositionNormal;
  void main(){
    float land=1.-smoothstep(.15,.7,texture2D(landMask,vUv).r);
    vec3 water=vec3(.027,.058,.046);
    vec3 base=mix(water,glowColor*.045,land);
    float rim=pow(max(0.,bias+scale*abs(dot(normalize(vNormal),normalize(vPositionNormal)))),power);
    if(vp.y>time && vp.y<time+20.){
      float t=smoothstep(0.,.8,(1.-abs(.5-(vp.y-time)/20.))/3.);
      base=mix(base,glowColor,t*t*land);
    }
    base=mix(base,glowColor,rim*.18);
    vec3 surface=texture2D(map,vUv).rgb;
    float detail=max(surface.r,max(surface.g,surface.b));
    // Country-map detail has its own color, separate from the atmosphere.
    vec3 greenSurface=mapColor*detail*mix(.40,1.,land);
    gl_FragColor=vec4(base+greenSurface,1.);
  }
`
export const atmosphereVertex = `
  varying vec3 vVertexNormal;varying vec3 vVertexWorldPosition;
  void main(){
    vVertexNormal=normalize(normalMatrix*normal);
    vVertexWorldPosition=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`
export const atmosphereFragment = `
  varying vec3 vVertexNormal;varying vec3 vVertexWorldPosition;
  void main(){
    vec3 worldCameraToVertex=vVertexWorldPosition-cameraPosition;
    vec3 viewCameraToVertex=normalize((viewMatrix*vec4(worldCameraToVertex,0.)).xyz);
    float intensity=pow(max(0.,1.+dot(normalize(vVertexNormal),viewCameraToVertex)),3.);
    gl_FragColor=vec4(.40392,.94510,.38824,intensity*.16);
  }
`
