import {createServer} from "node:http";
import {readFileSync} from "node:fs";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import assert from "node:assert/strict";

function exercise(){
  const doc=document.querySelector("iframe").contentDocument;
  const get=s=>doc.querySelector(s);
  const click=s=>get(s).click();
  const check=(ok,label)=>{if(!ok) throw Error(label)};
  try{
    const stage=get("#stage").getBoundingClientRect();
    check(stage.x===0 && stage.y===0 && Math.abs(stage.width-390)<.1,"largura");
    click('[data-tab="layers"]');
    get(".depth-0:nth-child(2) .layer-main").click();
    click('[data-action="fillW"]');
    check(get(".selected").style.width==="1920px","preenchimento");
    click("#tools");click("#gridBtn");
    const canvas=get("#guides");
    const pixels=canvas.getContext("2d").getImageData(100,100,80,80).data;
    check(pixels.some(v=>v>0),"grade");
    click(".depth-1 .layer-main");
    const tab=name=>Array.from(doc.querySelectorAll("#tabs button")).find(b=>b.textContent===name).click();
    tab("Texto");check(get("textarea"),"texto");
    tab("Alinhar");
    get("#reference").selectedIndex=1;
    get("#reference").dispatchEvent(new Event("change"));
    click('[data-action="align:Base"]');
    check(get(".selected").style.top==="120px","irmão");
    click("#previewBtn");
    check(doc.defaultView.getComputedStyle(canvas).display==="none","prévia");
    document.title="mobile-ok";
  }catch(e){ document.title=String(e) }
}
const routes={"/index.html":"text/html","/assets/app.js":"text/javascript","/assets/styles.css":"text/css"};
const server=createServer((req,res)=>{
  const path=req.url.split("?")[0];
  if(path==="/") return res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"}).end(`<!doctype html><title>iniciando</title><script>${exercise}</script><iframe width="390" height="800" src="/index.html" onload="exercise()"></iframe>`);
  if(!Object.hasOwn(routes,path)) return res.writeHead(404).end();
  res.setHeader("Content-Type",routes[path]+"; charset=utf-8");
  res.end(readFileSync("."+path,"utf8").replace(/<link [^>]*https:[^>]*>/g,""));
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
try{
  const {stdout}=await promisify(execFile)("google-chrome",["--headless","--disable-gpu","--dump-dom","--virtual-time-budget=4000",`http://127.0.0.1:${server.address().port}/`],{timeout:30000});
  assert.equal(stdout.match(/<title>(.*?)<\/title>/)?.[1],"mobile-ok");
}finally{server.close()}
