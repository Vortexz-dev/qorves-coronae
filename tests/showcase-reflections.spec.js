import {readFile} from 'node:fs/promises';
import {test,expect} from '@playwright/test';
import * as T from 'three';
import {createShowcaseReflections} from '../src/showcase-reflections.js';

test('a fixed High viewport updates reflected motion and backs off on slow frames',()=>{
  const pane=new T.MeshBasicMaterial(),emitter=new T.MeshBasicMaterial();
  const scene=new T.Scene(),viewer=new T.PerspectiveCamera(70,1.5,.12,11000);
  viewer.position.set(0,1.71,4);
  const uniforms={showcaseMirrorMap:{value:null},showcaseMirrorDepth:{value:null},showcaseMirrorMatrix:{value:new T.Matrix4()},
    showcaseMirrorUnproject:{value:new T.Matrix4()},showcaseMirrorEye:{value:new T.Vector3()},
    showcaseMirrorInfo:{value:new T.Vector4()},showcaseMirrorTexel:{value:new T.Vector2()}};
  const reflects=createShowcaseReflections(T,scene,pane,uniforms,[{x:0,z:0,nx:0,nz:1,width:8,height:4}]);
  let target=null;
  const drawVisibility=[];
  const renderer={
    capabilities:{maxTextureSize:4096},extensions:{has:()=>true},
    xr:{enabled:false},shadowMap:{autoUpdate:true},autoClear:true,
    state:{buffers:{depth:{setMask(){}}}},
    getRenderTarget:()=>target,setRenderTarget(next){target=next;},
    render(){drawVisibility.push([pane.visible,emitter.visible]);},
  };
  const tick=(time,duration)=>{
    reflects.update(renderer,viewer,2,time,duration,emitter);
    return reflects.state();
  };
  try{
    expect(tick(10,.016)).toEqual({active:true,captures:1});
    expect(tick(10.010,.016)).toEqual({active:true,captures:1});
    expect(tick(10.035,.016)).toEqual({active:true,captures:2});
    expect(tick(10.080,.040)).toEqual({active:true,captures:2});
    expect(tick(10.110,.040)).toEqual({active:true,captures:3});
    viewer.position.x=150;
    expect(tick(10.200,.016)).toEqual({active:false,captures:3});
    expect(drawVisibility).toEqual([[false,false],[false,false],[false,false]]);
    expect(pane.visible&&emitter.visible).toBe(true);
  }finally{
    reflects.dispose();pane.dispose();emitter.dispose();
  }
});

test('a translated showcase reflection uses only resolved depth samples',async({page})=>{
  const host='http://coronae-shader.test';
  const modules={
    '/three.module.js':'../node_modules/three/build/three.module.js',
    '/three.core.js':'../node_modules/three/build/three.core.js',
    '/optics-frontage.js':'../src/optics-frontage.js',
    '/ward-passages.js':'../src/ward-passages.js',
    '/ward-street-kit.js':'../src/ward-street-kit.js',
  };
  const browserErrors=[];
  page.on('pageerror',error=>browserErrors.push(error.message));
  page.on('console',message=>{if(message.type()==='error')browserErrors.push(message.text());});
  await page.route(`${host}/**`,async route=>{
    const path=new URL(route.request().url()).pathname;
    const source=Object.hasOwn(modules,path)?modules[path]:null;
    if(source)return route.fulfill({contentType:'text/javascript',body:await readFile(new URL(source,import.meta.url),'utf8')});
    if(path==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Showcase shader probe</title><link rel="icon" href="data:,">'});
    return route.abort();
  });
  await page.goto(host);
  const colors=await page.evaluate(async()=>{
    const T=await import('/three.module.js');
    const {createOpticsGlazing}=await import('/optics-frontage.js');
    function surface(T,width,height,paint){
      const canvas=document.createElement('canvas');
      canvas.width=width;canvas.height=height;
      paint(canvas.getContext('2d'));
      return new T.CanvasTexture(canvas);
    }
    function texture(values){
      const texture=new T.DataTexture(Uint8Array.from(values),1,1);
      texture.needsUpdate=true;
      return texture;
    }
    const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true});
    renderer.setSize(64,64,false);
    const scene=new T.Scene();
    const camera=new T.PerspectiveCamera(55,1,.1,32);
    camera.position.set(0,1.7,4);
    const {material,uniforms}=createOpticsGlazing(T,surface);
    const plane=new T.Mesh(new T.PlaneGeometry(3,3),material);
    plane.position.y=1.7;
    scene.add(plane);
    uniforms.showcaseMirrorMap.value=texture([255,18,12,255]);
    uniforms.showcaseMirrorTexel.value.set(.001,.001);
    uniforms.showcaseMirrorMatrix.value.makeTranslation(.5,.5,0).scale(new T.Vector3(.02,.02,.02));
    uniforms.showcaseMirrorUnproject.value.makeTranslation(0,1.7,4);
    uniforms.showcaseMirrorEye.value.set(-.25,1.7,4);
    const clear=texture([255,255,255,255]);
    const resolved=texture([105,105,105,255]);
    const gl=renderer.getContext(),pixel=new Uint8Array(4);
    function sample(active,depth){
      uniforms.showcaseMirrorInfo.value.set(0,1,0,Number(active));
      uniforms.showcaseMirrorDepth.value=depth;
      renderer.render(scene,camera);
      gl.readPixels(32,32,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      return Array.from(pixel);
    }
    const disabled=sample(false,clear);
    const rejected=sample(true,clear);
    const valid=sample(true,resolved);
    uniforms.showcaseMirrorEye.value.copy(camera.position);
    const still=sample(true,clear);
    for(const tex of [clear,resolved,uniforms.showcaseMirrorMap.value,material.roughnessMap])tex.dispose();
    plane.geometry.dispose();material.dispose();renderer.dispose();
    return {disabled,rejected,valid,still};
  });
  expect(browserErrors).toEqual([]);
  expect(colors.rejected).toEqual(colors.disabled);
  expect(colors.valid[0]).toBeGreaterThan(colors.disabled[0]+25);
  expect(colors.still).toEqual(colors.valid);
});
