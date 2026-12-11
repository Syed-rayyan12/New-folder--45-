// Adapted from GhostCatcg/3d-earth (MIT, Copyright 2022 GhostCat).
// License: public/images/earth/LICENSE. Radius rescaled from 50 to 2.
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
    vec3 water=vec3(.032,.066,.053);
    vec3 base=mix(water,glowColor*.045,land);
    float rim=pow(max(0.,bias+scale*abs(dot(normalize(vNormal),normalize(vPositionNormal)))),power);
    if(vp.y>time && vp.y<time+20.){
      float t=smoothstep(0.,.8,(1.-abs(.5-(vp.y-time)/20.))/3.);
      base=mix(base,glowColor,t*t*land);
    }
    base=mix(base,glowColor,rim*.18);
    vec3 surface=texture2D(map,vUv).rgb;
    float detail=max(surface.r,max(surface.g,surface.b));
    // Longitude samples converge at the poles; average the map detail there to
    // prevent the equirectangular texture from pulling into a radial streak.
    float poleBlend=1.-smoothstep(.025,.16,min(vUv.y,1.-vUv.y));
    if(poleBlend>.001){
      float polarDetail=0.;
      // Avoid the nearly black outermost texture row at the exact pole.
      float polarV=clamp(vUv.y,.06,.94);
      for(int i=0;i<16;i++){
        float u=(float(i)+.5)/16.;
        vec3 polarSurface=texture2D(map,vec2(u,polarV)).rgb;
        polarDetail+=max(polarSurface.r,max(polarSurface.g,polarSurface.b));
      }
      // Keep the polar cap from falling into a dark patch after the longitude average.
      float averagedPolarDetail=max(polarDetail*.0625,.55);
      detail=mix(detail,averagedPolarDetail,poleBlend);
    }
    // Country-map detail has its own color, separate from the atmosphere.
    vec3 greenSurface=mapColor*detail*mix(.45,1.,land);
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
