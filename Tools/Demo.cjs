// Run via node Tests/player.cjs --demo. Only the fixture and a synthetic queue are filmed.
const fs = require("node:fs");
const assert = require("node:assert/strict");
const {execFileSync} = require("node:child_process");

function scene(icon) {
  const $ = s => document.querySelector(s);
  const tracks = [
    ["微光", "北岸", "03:46", "#efa091", "#ba464d"],
    ["夜航", "远洋电台", "04:12", "#8a94cb", "#35457b"],
    ["山间来信", "原野", "03:25", "#92c9b2", "#357068"],
    ["夏日慢车", "午后四点", "04:03", "#ffcc82", "#cc6d4f"],
    ["潮汐", "蓝色海岸", "03:52", "#8dc1e1", "#476f98"]
  ];
  const cover = i => `<svg viewBox="0 0 48 48" class="cover">
    <rect width="48" height="48" fill="${tracks[i][3]}"/>
    <circle cx="${[15,29,27,17,30][i]}" cy="16" r="${i%2?8:10}" fill="#fff3cf"/>
    <path d="M0 30L${i*6+6} 19L48 33V48H0" fill="${tracks[i][4]}" opacity=".5"/>
    <path d="M0 29Q22 45 48 ${13+i*3}V48H0Z" fill="${tracks[i][4]}"/></svg>`;
  const glyph = path => `<svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor"
    stroke-width="2" stroke-linejoin="round" stroke-linecap="round" fill="none"><path d="${path}"/></svg>`;
  document.body.insertAdjacentHTML("afterbegin",`
    <style>
      body{min-height:100vh;background:linear-gradient(138deg,#fff2ea,#ffebed 50%,#f5edfa);color:#28252c;--colorPrimary1:#ef334a}
      aside{position:fixed;inset:40px auto 40px 34px;width:228px}
      .brand{display:flex;align-items:center;gap:8px;font:720 20px -apple-system;letter-spacing:-.5px}
      .brand img{width:50px;margin-left:-7px}
      #step{font:600 13px -apple-system;letter-spacing:1.5px;color:#c62443;margin-top:56px}
      #caption{font-size:29px;letter-spacing:-1px;margin:8px 0 12px}
      #copy{white-space:pre-line;font-size:16px;line-height:1.65;min-height:58px;color:#504750}
      #detail{margin-top:26px}
      #detail>svg{display:block;height:76px;width:76px;color:#ea294b;margin:0 0 8px -6px}
      #detail strong{font-size:19px}
      .draws{font-size:13px;font-weight:550;color:#6e6067;margin:0 0 14px}
      .draws div{display:flex;gap:8px;margin-top:6px}
      .draws span{color:#fff;background:#e92e4c;border-radius:9px;display:grid;place-items:center;
        width:42px;height:38px;font:650 17px -apple-system;font-variant-numeric:tabular-nums}
      .draws span:empty{background:#ffffff90}
      #progress{position:absolute;bottom:8px;display:flex;gap:6px}
      #progress i{display:block;width:37px;height:4px;border-radius:3px;background:#dbcdd3}
      #progress .on{background:#ed3052}
      main,#queue,footer{position:fixed!important;left:288px;top:28px;box-sizing:border-box;
        margin:0;width:708px!important;height:436px!important;background:#fff;border-radius:18px 18px 0 0!important}
      main{box-shadow:0 12px 32px #67173512}
      nav{gap:9px}
      .cmd-anchor-link-title{white-space:nowrap}
      #play>div{font-size:14px;line-height:32px}
      #play h4{font-size:15px;margin:0 0 8px}
      #play p{margin:0 0 20px}
      #play input{accent-color:#ef334a;margin-right:8px}
      #queue{padding:23px 26px}
      #queue h2{padding:0;display:flex;align-items:center;height:32px}
      #queue small{font-size:14px;color:#8a8890;font-weight:450;margin-left:10px}
      #gear{margin-left:auto;display:flex;gap:6px;font:500 14px -apple-system;align-items:center;color:#595860}
      #gear:hover, #next:hover{color:#ef334a}
      .track{display:grid;grid-template-columns:44px 58px 1.35fr 1fr 56px;align-items:center;
        height:64px;margin:0 -8px;padding:0 12px;box-sizing:border-box;font-size:15px;border-radius:9px}
      .track em,.track time{font-style:normal;color:#878691;font-size:13px;font-variant-numeric:tabular-nums}
      .track b{font-weight:550}
      .track label{color:#716f76;font-size:14px}
      .head{height:40px;color:#96959d;font-size:13px;margin-top:12px}
      .cover{width:42px;height:42px;border-radius:7px}
      .now{background:#fff2f4;color:#eb354a}
      .now em{color:inherit;font-weight:650}
      footer{inset:464px auto auto 288px!important;height:76px!important;display:flex!important;
        justify-content:center;gap:23px;align-items:center;border-top:2px solid #eeedf1;border-radius:0 0 18px 18px!important}
      footer::before{content:"";width:28%;height:2px;background:#f33752;position:absolute;top:-2px;left:0}
      #cover{position:absolute;left:26px;display:flex;align-items:center;gap:12px}
      #cover strong{font-size:14px;font-weight:570}
      #cover small{display:block;font-size:12px;color:#83828a;margin-top:3px}
      footer>span,#next{display:grid;place-items:center}
      #playButton{border-radius:50%;background:#f12f4a;color:white;width:40px;height:40px}
      #next{transform:scaleX(-1)}
      #mode{color:#23262e}
      #queueIcon{position:absolute;right:31px;color:#66656f}
      #pointer{pointer-events:none;position:fixed;overflow:visible;inset:auto;border:none;padding:0;
        background:none;margin:0;width:0;height:0}
      #pointer svg{position:absolute;left:-4px;top:-3px;filter:drop-shadow(0 1px 2px #0004)}
      #pointer.hit:before{content:"";position:absolute;inset:-18px;background:#ee30452b;border-radius:50%;border:2px solid #ed304ebf}
    </style>
    <aside><div class="brand"><img src="${icon}">NCM Dice</div>
      <div id="step"></div><h1 id="caption"></h1><div id="copy"></div>
      <div id="detail"></div><div id="progress"></div>
    </aside>`);
  const footer = $("footer"), mode = footer.firstElementChild;
  mode.id="mode";
  mode.querySelector("button svg").setAttribute("viewBox","0 0 24 24");
  const prev = '<svg viewBox="0 0 24 24" width="21" fill="currentColor"><path d="M4 4h3v16H4zM20 5Q20 3 18 4L7 11V13L18 20Q20 21 20 19Z"/></svg>';
  const list = glyph("M4 5h16M4 12h16M4 19h10");
  const gear = glyph("M12 2 21 7V17L12 22 3 17V7ZM15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12Z");
  footer.insertAdjacentHTML("beforeend",`<div id="cover"></div><span>${prev}</span>
    <span id="playButton"><svg viewBox="0 0 24 24" width="24" fill="currentColor">
      <path d="M7 5Q7 3 9 4L21 11Q22 12 21 13L9 20Q7 21 7 19Z"/></svg></span>
    <span id="next">${prev}</span><span>${list}</span>
    <span id="queueIcon">${glyph("M4 9h4l5-4v14l-5-4H4ZM16 8q4 4 0 8M19 5q6 7 0 14")}</span>`);
  $("main").insertAdjacentHTML("afterend",`<section id="queue">
    <h2>播放队列<small>5 首 · 模拟队列</small><span id="gear">${gear}设置</span></h2>
    <div class="track head"><span>#</span><span></span><span>歌曲</span><span>歌手</span><span>时长</span></div>
    ${tracks.map(([title,artist,len],i)=>`<div class="track song"><em>0${i+1}</em>${cover(i)}
      <b>${title}</b><label>${artist}</label><time>${len}</time></div>`).join("")}</section>`);
  $("#play>div").innerHTML = `<h4>播放列表</h4><p><input type="radio" checked>双击播放单曲时，替换当前播放列表<br>
    <input type="radio">双击播放单曲时，单曲播放并添加到播放列表</p>
    <h4>播放歌曲时</h4><p><input type="checkbox" checked>启用音乐淡入淡出</p>`;
  $("#page_pc_setting").scrollTop=0;
  $("#gear").onclick=()=>$("#queue").hidden=true;
  window.track = i=>{
    setCurrentTrack(i);
    document.querySelectorAll(".song").forEach((row,j)=>row.classList.toggle("now",i===j));
    $("#cover").innerHTML=cover(i)+"<div><strong>"+tracks[i][0]+"</strong><small>"+tracks[i][1]+"</small></div>";
  };
  track(2);
  window.results=[[],[]];
  window.round=0;
  $("#next").onclick=()=>{
    const i=Number(jump("call"));
    results[round].push(i+1);
    track(i);
  };
  const captions = [
    ["左键切换骰子","五点可以连续抽到同一首。\n两点会跳过正在听的歌。"],
    ["右键直接选","右键点击播放模式，\n选择「真随机」切回五点。"],
    ["设置随机种子","在设置里选「云音乐骰子」，\n输入 2026 并点「应用」。"],
    ["重听同一段","点「重置」，再切四首歌。\n两次抽取的顺序完全相同。"],
    ["恢复原版随机","清空种子后点「应用」，\n再选「原版随机」。"]
  ];
  window.caption = (n,draws=false)=>{
    $("#step").textContent="0"+n+"  /  05";
    $("#caption").textContent=captions[n-1][0];
    $("#copy").textContent=captions[n-1][1];
    $("#progress").innerHTML=captions.map((_,i)=>'<i class="'+(i<n?"on":"")+'"></i>').join("");
    const face=mode.querySelector("#ncm-dice").shadowRoot.querySelector("#face svg");
    if(draws && n===3) $("#copy").textContent="点四次「下一首」，\n记下这组歌曲编号。";
    const label=face?(face.querySelectorAll("circle").length===5?"五点 · 真随机":"两点 · 不连播"):"原版随机";
    $("#detail").innerHTML=draws ? results.map((row,i)=>`<div class="draws">${i?"重置后":"第一次抽取"}<div>
      ${Array.from({length:4},(_,j)=>"<span>"+(row[j]?"0"+row[j]:"")+"</span>").join("")}</div></div>`).join("")
      : (face||mode.querySelector("button svg")).outerHTML+"<strong>"+label+"</strong>";
  };
  document.body.insertAdjacentHTML("beforeend",`<div id="pointer" popover="manual">
    <svg viewBox="0 0 24 29" width="24" height="29"><path d="M3 2L3 23L8.6 17.4L13 27L17 25L12.5 16H21Z"
      fill="#191920" stroke="white" stroke-linejoin="round" stroke-width="1.7"/></svg></div>`);
  window.point = (x,y,hit=false) => {
    const p=$("#pointer");
    if(hit && p.matches(":popover-open")) p.hidePopover();
    if(!p.matches(":popover-open")) p.showPopover();
    p.style.left=x+"px"; p.style.top=y+"px";
    p.classList.toggle("hit",hit);
  };
}

module.exports = async function capture(page) {
  const dir = fs.mkdtempSync("build/frames-");
  const frames = [];
  const frame = async (ms=80) => {
    const file = String(frames.length).padStart(4,"0")+".png";
    await page.screenshot({path:dir+"/"+file,scale:"css",caret:"hide"});
    frames.push(`file '${file}'\nduration ${ms/1000}`);
  };
  let x=654, y=434, step=1, draws=false;
  const point = (hit=false)=>page.evaluate(p=>{
    point(p.x,p.y,p.hit);
    caption(p.step,p.draws);
  },{x,y,hit,step,draws});
  async function click(locator,ms,button="left") {
    const box=await locator.boundingBox();
    assert.ok(box,"Missing control");
    const x0=x, y0=y, dx=Math.round(box.x+box.width/2)-x, dy=Math.round(box.y+box.height/2)-y;
    const count=Math.min(9, Math.ceil(Math.hypot(dx,dy)/46));
    for(let i=1;i<=count;i++) {
      const t=0.5-0.5*Math.cos(Math.PI*i/count);
      x=x0+Math.round(dx*t); y=y0+Math.round(dy*t);
      await page.mouse.move(x,y);
      await point();
      await frame(40);
    }
    await page.mouse.click(x,y,{button});
    await point(true);
    await frame(120);
    if(locator===toggle || locator===apply || locator===native){
      x+=locator===toggle?16:9; y+=14;
      await page.mouse.move(x,y);
    }
    await point();
    await frame(ms);
  }
  const tab=page.locator("#ncm-dice-tab [role=link]");
  const settings=page.locator("#ncm-dice-settings"), seed=settings.locator("input[type=text]");
  const apply=settings.getByText("应用",{exact:true}), native=settings.getByText("原版随机",{exact:true});
  const next=page.locator("#next"), toggle=page.locator("#mode > button"), menu=page.locator("#popup");
  const dots = async n=>assert.equal(await page.locator("#face circle").count(),n);
  await native.click();
  await page.setViewportSize({width:1024,height:568});
  await page.evaluate(scene,"data:image/png;base64,"+fs.readFileSync("Assets/Icon.png","base64"));
  await point();
  await frame(720);
  await click(toggle,1440);
  await dots(5);
  await click(toggle,1360);
  await dots(2);
  step=2;
  await click(toggle,1280,"right");
  assert.ok(await menu.isVisible());
  await click(menu.getByRole("menuitemradio").first(),880);
  await dots(5);
  step=3;
  await click(page.locator("#gear"),400);
  await click(tab,840);
  await click(seed,200);
  for(const digit of "2026") {
    await page.keyboard.type(digit);
    await frame(160);
  }
  await click(apply,800);
  draws=true;
  for(let i=0;i<4;i++) await click(next,i===3?960:320);
  step=4;
  await page.evaluate(()=>{window.round=1;});
  await click(settings.getByText("重置",{exact:true}),720);
  for(let i=0;i<4;i++) await click(next,i===3?1600:320);
  const [first,again]=await page.evaluate(()=>results);
  assert.deepEqual(first,[4,1,5,5]);
  assert.deepEqual(again,first);
  step=5; draws=false;
  await click(seed,160);
  await seed.fill("");
  await frame(320);
  await click(apply,640);
  await click(native,1280);
  await dots(0);
  assert.equal(await seed.inputValue(),"");
  assert.ok(await settings.getByText("重置",{exact:true}).isDisabled());
  fs.writeFileSync(dir+"/timing.txt",frames.join("\n")+"\n");
  const ffmpeg = (...args)=>execFileSync("ffmpeg",["-v","error","-y",...args],{cwd:dir,stdio:"inherit"});
  ffmpeg("-i","%04d.png","-vf","palettegen","-frames:v","1","-update","1","palette.png");
  ffmpeg("-f","concat","-i","timing.txt","-i","palette.png","-filter_complex",
    "paletteuse=dither=none:diff_mode=rectangle","-fps_mode","vfr","-loop","0","-final_delay","128","../Demo.gif");
  fs.rmSync(dir,{recursive:true});
  console.log("Rendered build/Demo.gif from", frames.length, "frames");
};
