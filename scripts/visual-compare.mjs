import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { chromium } from '@playwright/test';

const [beforeName,afterName,outputName]=process.argv.slice(2);
if(!beforeName||!afterName||!outputName)throw Error('Usage: npm run visual:compare -- BEFORE AFTER OUTPUT');
const beforeDir=resolve(beforeName),afterDir=resolve(afterName),outputDir=resolve(outputName);
const manifest=async dir=>JSON.parse(await readFile(resolve(dir,'manifest.json'),'utf8'));
const [before,after]=await Promise.all([manifest(beforeDir),manifest(afterDir)]);
const previous=new Map(before.views.map(view=>[view.id,view]));
const report={before:before.capturedAt,after:after.capturedAt,views:[]};

async function checkedImage(dir,entry){
  if(entry.file!==basename(entry.file)||!entry.file.endsWith('.jpg'))throw Error(`Invalid capture filename for ${entry.id}`);
  const bytes=await readFile(resolve(dir,entry.file));
  if(createHash('sha256').update(bytes).digest('hex')!==entry.sha256)throw Error(`Capture checksum mismatch for ${entry.id}`);
  return bytes.toString('base64');
}

await mkdir(outputDir,{recursive:true});
await writeFile(resolve(outputDir,'comparison.json'),'',{flag:'wx'});
const browser=await chromium.launch();
try{
  const page=await browser.newPage();
  for(const current of after.views){
    const earlier=previous.get(current.id);
    if(!earlier?.file||!current.file||earlier.errors.length||current.errors.length||
      earlier.quality!==current.quality||earlier.weather!==current.weather||
      earlier.renderer.gpu!==current.renderer.gpu||
      JSON.stringify(earlier.renderer.pixelSize)!==JSON.stringify(current.renderer.pixelSize)||
      JSON.stringify(before.viewport)!==JSON.stringify(after.viewport)){
      report.views.push({id:current.id,status:'unmatched'});
      continue;
    }
    const a=earlier.state.camera,b=current.state.camera;
    const [positionalBefore,positionalAfter]=a&&b?[a,b]:[earlier.state,current.state];
    const distance=Math.hypot(...['x','y','z'].map(axis=>positionalBefore[axis]-positionalAfter[axis]));
    const angle=a&&b?Math.max(...['yaw','pitch'].map(axis=>Math.abs(Math.atan2(Math.sin(a[axis]-b[axis]),Math.cos(a[axis]-b[axis]))))):null;
    const images=await Promise.all([checkedImage(beforeDir,earlier),checkedImage(afterDir,current)]);
    const result=await page.evaluate(async images=>{
      const decoded=await Promise.all(images.map(async source=>{
        const image=new Image();image.src=`data:image/jpeg;base64,${source}`;await image.decode();return image;
      }));
      const w=720,h=Math.round(w*decoded[0].height/decoded[0].width);
      const canvas=document.createElement('canvas');canvas.width=w*2;canvas.height=h;
      const ctx=canvas.getContext('2d');
      decoded.forEach((image,i)=>ctx.drawImage(image,w*i,0,w,h));
      const [a,b]=[0,w].map(x=>ctx.getImageData(x,0,w,h).data);
      let change=0;
      for(let i=0;i<a.length;i+=4)change+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
      return {meanChannelDelta:change/(w*h*3*255),image:canvas.toDataURL('image/jpeg',.88).split(',')[1]};
    },images);
    const file=`${basename(current.file,'.jpg')}.jpg`;
    await writeFile(resolve(outputDir,file),Buffer.from(result.image,'base64'),{flag:'wx'});
    const status=!a||!b?'pose-unverified':distance<=.6&&angle<=.04&&a.fov===b.fov?'comparable':'pose-mismatch';
    report.views.push({id:current.id,file,positionDeltaMetres:distance,angleDeltaRadians:angle,
      meanChannelDelta:result.meanChannelDelta,status});
  }
}finally{await browser.close();}
await writeFile(resolve(outputDir,'comparison.json'),JSON.stringify(report,null,2)+'\n');
console.log(resolve(outputDir,'comparison.json'));
