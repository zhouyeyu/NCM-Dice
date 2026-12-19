// Offline integration fixture. No NetEase binaries or music are distributed.
const {chromium} = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const {execFileSync} = require("node:child_process");
const source = fs.readFileSync("build/云音乐骰子.app/Contents/Resources/shuffle.js","utf8");
// Load the local copy of the client function for this version without starting the app.
const effect = execFileSync("python3",["-c",String.raw`
import zipfile,re
with zipfile.ZipFile('/Applications/NeteaseMusic.app/Contents/Resources/resources.pack') as z:
 s=z.read(next(n for n in z.namelist() if n.startswith('webfiles/hybrid/app.chunk.'))).decode()
 assert 'tid_playmode_btn' in s and 'namespace:"playingList"' in s and 'getAppContext' in s
 assert any(b'tid_setting_play_link' in z.read(n) for n in z.namelist() if n.startswith('webfiles/hybrid/') and n.endswith('.js'))
 p=s.index('jump2Track(e,t){',s.index('namespace:"playingList"'))
 print(s[p:s.index(',refreshRandomPlayingList',p)])
`],{encoding:"utf8"});

(async()=>{
 const browser = await chromium.launch({channel:"chrome",headless:true});
 try {
  const page = await browser.newPage({viewport:{width:1100,height:500},deviceScaleFactor:2});
  const errors = [];
  page.on("pageerror",e=>errors.push(e.message));
  const layout = `<nav role="list">
    <div class="cmd-anchor-link"><div class="cmd-anchor-link-title">账号</div></div>
    <div class="cmd-anchor-link"><div class="cmd-anchor-link-title">常规</div></div>
    <span data-testid="tid_setting_play_link"><div class="cmd-anchor-link"><div class="cmd-anchor-link-title cmd-anchor-link-title-active" role="link" tabindex="0">播放</div></div></span>
    <div class="cmd-anchor-link"><div class="cmd-anchor-link-title">消息与隐私</div></div>
    <div class="cmd-anchor-link"><div class="cmd-anchor-link-title">快捷键</div></div>
    <div class="cmd-anchor-link"><div class="cmd-anchor-link-title">音质与下载</div></div>
    </nav><div id="page_pc_setting">
    <section id="play" class="group"><h3>播放</h3><div>播放列表</div></section>
    <section id="privacy" class="group"><h3>消息与隐私</h3></section></div>`;
  await page.route("**/*",r=>r.fulfill({contentType:"text/html",body:`<!DOCTYPE html><meta charset="utf-8">
    <style>
    body{background:#f3f4f7;margin:0;font:14px -apple-system;color:#23262e}
    main{background:white;margin:30px 0 0 28px;padding:0 25px;border-radius:16px;width:654px}
    h2{font-size:21px;margin:0;padding:21px 0 14px}
    nav{display:flex;border-bottom:1px solid #8882}
    .cmd-anchor-link-title{font-size:15px;line-height:35px;font-weight:600;color:#72767d;margin-right:20px;position:relative}
    .cmd-anchor-link-title-active{color:#202124}
    .cmd-anchor-link-title-active:after{content:"";position:absolute;bottom:0;left:10%;width:80%;height:3px;background:#ed3546;border-radius:8px}
    #page_pc_setting{height:331px;overflow-y:auto;scrollbar-width:none}
    #page_pc_setting::-webkit-scrollbar{display:none}
    .group{display:flex;padding:25px 0 0;min-height:330px;border-bottom:1px solid #8882;box-sizing:border-box}
    .group h3{width:112px;margin:0;font-size:16px}
    #privacy{min-height:600px}
    </style><body>
    <main><h2>设置</h2><div id="settings-fixture">${layout}</div></main>
    <div data-testid="tid_playmode_btn" hidden></div>
    <footer style="position:fixed;bottom:43px;right:25px;width:315px;border-radius:16px;background:white;height:76px;display:grid;place-items:center">
    <div data-testid="tid_playmode_btn" style="width:24px;height:24px;text-align:center"><button type="button" style="border:0;background:none;padding:0;cursor:pointer;color:#242b36"><svg width="24" height="24" fill="none" stroke="#293347" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h1c7 0 7 12 14 12h3m-3-3 3 3-3 3M3 18h1q3 0 5-3m5-6q2-3 4-3h3m-3 3 3-3-3-3"/></svg></button></div></footer>`}));
  await page.goto("https://fixture.invalid/");
  await page.evaluate(()=>{
    localStorage.setItem("TrueShuffle.mode.v1","avoid");
    localStorage.setItem("TrueShuffle.seed.v1","legacy-seed");
  });
  await page.evaluate(`(function(location){${source}})({protocol:'orpheus:',hostname:'orpheus',pathname:'/app.html'});`);
  await page.evaluate(`(()=>{
    const state = {playing:{playingMode:"playAi",curPlaying:{resourceId:"0"}},
        playingList:{curPlayingList:Array.from({length:5},(_,n)=>({resourceId:String(n)}))}};
    let update=()=>{}; const store={getState:()=>state,subscribe:fn=>{update=fn},dispatch:action=>{state.playing.playingMode=action.payload.playingMode;update()}};
    window.setMode = playingMode=>store.dispatch({payload:{playingMode}});
    window.currentMode = () => state.playing.playingMode;
    window.setCurrentTrack = n => {state.playing.curPlaying=state.playingList.curPlayingList[n];};
    document.querySelector("footer button").onclick=()=>{
      const order=["playOrder","playCycle","playOneCycle","playRandom"];
      setMode(order[(order.indexOf(currentMode())+1)%order.length]);
    };
    const req={c:{17:{exports:{setAppContext(){},getAppContext:()=>({_currentValue:{app:{_store:store}}})}}}};
    const S={b:{info(){}}},ie={a:{info(){}}},Qt=()=>({}),yt={a:{next(){}}},Ct={f:()=>false},ee={i:{PlayFm:"playFm"}},
      at={a:(list,r)=>list.find(s=>s.resourceId===r.resourceId)}, pt={a:()=>state.playingList.curPlayingList[3]};
    let St=0,Tt=0;
    window.webpackJsonp.push = chunk=>{
      const m={exports:{}};
      chunk[1][1](m,m.exports,req);
      const model=m.exports.default[0][0]();
      window.jump = (type,flag=1)=>{
        const effect=model.effects.jump2Track({payload:{flag,type}},{select:f=>f(state),call:(fn,...args)=>fn(...args),put:a=>a});
        let r=effect.next();
        while(!r.done) {
          if(r.value?.type==="playing/playOneTrackInPlayingList") return r.value.payload.item.resourceId;
          r=effect.next(r.value);
        }
      };
    };
    window.webpackJsonp.push([[31],{1:function(module){
      module.exports.default=[[()=>({namespace:"playingList",effects:{${effect},refreshRandomPlayingList(){}}}),"playingList"]];
    }}]);
  })()`);
  await page.waitForFunction(()=>window.__ncmDice.phase==="ready",null,{timeout:4000});
  page.setDefaultTimeout(3500);
  const toggle=page.locator("footer [data-testid=tid_playmode_btn] > button");
  const popup=page.locator("#popup"), face=page.locator("#face circle");
  const openMenu=async()=>{await toggle.click({button:"right"});await popup.waitFor({state:"visible"});};
  const check=async (mode,dots)=>{
    assert.equal(await page.evaluate(()=>currentMode()),mode);
    assert.equal(await face.count(),dots);
    assert.equal(await toggle.locator("svg").isVisible(),dots===0);
    if(dots) assert.ok(await face.first().isVisible());
  };
  const settings = page.locator("#ncm-dice-settings");
  const tab = page.getByRole("link",{name:"云音乐骰子"});
  const seedInput = settings.locator('input[type=text]');
  const selectedRule = () => settings.locator('input[type=radio]:checked').inputValue();
  assert.equal(await tab.count(),1);
  assert.equal(await selectedRule(),"avoid");
  assert.equal(await seedInput.inputValue(),"legacy-seed");
  await tab.click();
  assert.equal(await tab.getAttribute("aria-current"),"location");
  assert.equal(await page.locator("#play #ncm-dice-settings").count(),0);
  await page.evaluate(()=>document.querySelector("#page_pc_setting").scrollTop=0);
  await page.waitForFunction(()=>!document.querySelector("#ncm-dice-tab [aria-current]"));
  await tab.press("Enter");
  assert.equal(await tab.getAttribute("aria-current"),"location");
  await page.evaluate(()=>document.querySelector("#page_pc_setting").scrollTop=0);
  await page.waitForFunction(()=>!document.querySelector("#ncm-dice-tab [aria-current]"));
  await tab.press("Space");
  assert.equal(await tab.getAttribute("aria-current"),"location");
  await settings.getByText("真随机",{exact:true}).click();
  assert.equal(await selectedRule(),"true");
  assert.equal(await page.evaluate(()=>localStorage.getItem("TrueShuffle.mode.v1")),"true");
  await check("playAi",0);
  await page.evaluate(()=>document.getElementById("settings-fixture").replaceChildren());
  await page.evaluate(html=>document.getElementById("settings-fixture").innerHTML=html,layout);
  await tab.click();
  assert.equal(await tab.count(),1);
  assert.equal(await settings.count(),1);
  assert.equal(await selectedRule(),"true");
  assert.equal(await seedInput.inputValue(),"legacy-seed");
  await page.evaluate(()=>document.querySelector("#page_pc_setting").scrollTop=0);
  await check("playAi",0);
  assert.equal(await popup.getAttribute("popover"),"manual");
  await openMenu();
  await page.locator("#play h3").click();
  assert.equal(await popup.isVisible(),false);
  await page.evaluate(()=>setMode("playFm"));
  await openMenu();
  await popup.getByRole("menuitemradio").nth(1).click();
  await check("playFm",0);
  await page.evaluate(()=>setMode("playOneCycle"));
  await toggle.click();
  await check("playRandom",0);
  await toggle.click();
  await check("playRandom",5);
  await toggle.click();
  await check("playRandom",2);
  await toggle.click();
  await check("playOrder",0);
  await toggle.click();
  await check("playCycle",0);
  await openMenu();
  await popup.getByRole("menuitemradio").first().click();
  await check("playRandom",5);
  await tab.click();
  await seedInput.fill("2026");
  await settings.locator("button[type=submit]").click();
  const sample=()=>page.evaluate(()=>Array.from({length:50},(_,i)=>jump(i%2?"call":"end")));
  const a=await sample();
  assert.equal(new Set(a).size,5);
  await openMenu();
  assert.equal(await popup.locator("input").inputValue(),"2026");
  await popup.getByText("重置",{exact:true}).click();
  assert.deepEqual(await sample(),a);
  await popup.getByRole("menuitemradio").nth(1).click();
  assert.equal(await selectedRule(),"avoid");
  await check("playRandom",2);
  assert.ok(!(await sample()).includes("0"));
  assert.equal(await page.evaluate(()=>jump("call",-1)),"3");
  await settings.getByText("原版随机",{exact:true}).click();
  assert.deepEqual(await sample(),Array(50).fill("3"));
  await settings.getByText("真随机",{exact:true}).click();
  await page.evaluate(()=>document.querySelector("#ncm-dice").remove());
  await openMenu();
  await check("playRandom",5);
  await page.waitForTimeout(160);
  await page.screenshot({path:"build/Controls.png"});
  await popup.locator("input").fill("");
  await popup.locator("button[type=submit]").click();
  assert.equal(await seedInput.inputValue(),"");
  assert.equal(await popup.locator("button[type=button]").isDisabled(),true);
  await page.keyboard.press("Escape");
  assert.equal(await popup.isVisible(),false);
  await openMenu();
  await popup.getByRole("menuitemradio").nth(2).click();
  await check("playRandom",0);
  await toggle.press("Enter");
  await check("playRandom",5);
  if (process.argv.includes("--demo")) await require("../Tools/Demo.cjs")(page);
  assert.deepEqual(errors,[]);
  console.log("Player, menu, settings tab, scroll, upgrade, seed replay and remount passed");
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
