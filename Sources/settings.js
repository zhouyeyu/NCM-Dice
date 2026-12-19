// The popover and settings section share the same committed seed and random stream.
function createSeedForm(parent, apply, compact) {
  const form = document.createElement("form");
  form.className = compact ? "compact" : "full";
  form.innerHTML = `<style>
    form{margin:0;color:inherit;font:13px/1.5 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;text-align:left}
    form.compact{margin:5px 4px 3px;padding:10px 6px 4px;border-top:1px solid #8883}
    .line{display:flex;gap:7px;align-items:center;flex-wrap:wrap}
    form input,form button{box-sizing:border-box;height:30px;font:12px -apple-system,sans-serif;
      background:transparent;color:inherit;padding:0 8px;border-radius:7px;border:1px solid #8885}
    form input{min-width:80px;flex:1;outline-color:#ee4255}
    form button{cursor:pointer}
    form button[type=submit]{background:var(--colorPrimary1,#eb3548);color:white;border:0}
    form button:disabled{opacity:.45;cursor:default}
    form output{display:block;margin-top:6px;font-size:11px;opacity:.72}
    form label{display:block;margin:0 0 7px}
    form.full{margin-top:23px}
    .full label{font-size:14px;font-weight:600;margin-bottom:10px}
    .full input,.full button{height:34px;font-size:13px;padding:0 14px;border-radius:8px}
    .full input{padding:0 11px;min-width:124px}
    .full output{font-size:12px;margin-top:9px}
    .full input::placeholder{color:inherit;opacity:.52}
    .full button:not(:disabled):hover{filter:brightness(.94)}
    .full button[type=button]:not(:disabled):hover{background:#8882}
    </style>
    <label for="seed">随机种子</label>
    <div class="line">
      <input id="seed" type="text" placeholder="留空使用系统随机" maxlength="96" autocomplete="off" spellcheck="false"/>
      <button type="submit">应用</button>
      <button type="button" title="从当前种子的第一个随机数重新开始">重置</button>
    </div>
    <output aria-live="polite"></output>`;
  const input = form.querySelector("input"), reset = form.querySelector("[type=button]");
  const output = form.querySelector("output");
  let committed = "";
  form.onsubmit = e => { e.preventDefault(); apply(input.value.trim()); };
  reset.onclick = () => apply(committed);
  for (const name of ["keydown","keyup","keypress","click"]) {
    form.addEventListener(name, event => {
      if (event.key !== "Escape") event.stopPropagation();
    });
  }
  parent.appendChild(form);
  return (seed, note) => {
    committed = input.value = seed;
    reset.disabled = !seed;
    output.textContent = note || (seed ? "已固定种子，每次启动从头抽取" :
      compact ? "系统随机 · 原版随机不使用种子" : "填写相同种子，可在同一队列中复现抽取顺序。原版随机忽略种子。");
  };
}

function createDiceSettings(rules, icon, choose, apply) {
  const section = document.createElement("section");
  section.id = "ncm-dice-settings";
  section.setAttribute("aria-labelledby","ncm-dice-title");
  section.innerHTML = `<h3 id="ncm-dice-title">云音乐骰子</h3><div style="flex:1;min-width:0"></div>`;
  const root = section.lastElementChild.attachShadow({mode:"open"});
  root.innerHTML = `<style>
    *{box-sizing:border-box}
    .preferences{max-width:540px;padding:0 0 26px;font:14px/1.5 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif}
    .title{display:flex;align-items:center;justify-content:space-between;font-weight:600}
    .version{font-size:11px;font-weight:450;letter-spacing:.2px;opacity:.56}
    .choices{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:11px 0 0}
    .choice{position:relative;cursor:pointer}
    .choice input{position:absolute;opacity:0;width:1px;height:1px}
    .choice span{display:flex;align-items:center;justify-content:center;gap:8px;
      font-weight:500;height:48px;border:1px solid var(--colorBlack10,#8884);border-radius:10px}
    .choice span:hover{background:var(--colorBlack10,#8881)}
    .choice input:checked+span{color:var(--colorPrimary1,#ee3848);border-color:currentColor;background:#ff394a0d}
    .choice input:focus-visible+span{outline:2px solid currentColor;outline-offset:2px}
    .choice svg{width:21px;height:21px}
    .explain{margin-top:9px;font-size:12px;opacity:.72}
    .tip{display:flex;align-items:center;gap:8px;font-size:12px;opacity:.72;margin-top:23px;border-top:1px solid var(--colorBlack10,#8883);padding-top:15px}
    .tip svg{flex:none;width:16px;height:16px}
    @media(max-width:880px){.choices{gap:6px}.choice span{font-size:13px;gap:4px}.choice svg{width:17px}}
  </style>
  <div class="preferences">
    <div class="title"><span id="choice-title">随机播放规则</span><span class="version">NCM Dice · 0.3.0</span></div>
    <div class="choices" role="radiogroup" aria-labelledby="choice-title"></div>
    <div class="explain" aria-live="polite"></div>
    <div class="seed"></div>
    <div class="tip">${icon("true")}左键点击播放模式依次切换，右键直接选择。此处更改规则不会切换播放模式。</div>
  </div>`;
  const radios = rules.map(([id,label]) => {
    const row = document.createElement("label");
    row.className = "choice";
    row.innerHTML = `<input type="radio" name="rule" value="${id}" aria-label="${label}"><span>${icon(id)}${label}</span>`;
    const radio = row.querySelector("input");
    radio.onchange = () => { if (radio.checked) choose(id); };
    root.querySelector(".choices").appendChild(row);
    return radio;
  });
  root.addEventListener("keydown", e=>e.stopPropagation());
  const updateSeed = createSeedForm(root.querySelector(".seed"),apply,false);
  const updateRule = id => {
    for (const radio of radios) radio.checked = radio.value === id;
    root.querySelector(".explain").textContent = {
      true:"五点骰子每次从整个队列抽取，可能连续听到同一首歌。",
      avoid:"两点骰子跳过当前歌曲，从队列中的其他歌曲里抽取。",
      native:"交叉箭头使用网易云音乐原有的随机顺序。"
    }[id];
  };

  // Match NetEase's anchor navigation. The header and scroll container are siblings.
  const tab = document.createElement("div");
  tab.id = "ncm-dice-tab";
  tab.className = "cmd-anchor-link";
  tab.setAttribute("role","listitem");
  tab.innerHTML = `<div class="cmd-anchor-link-title" role="link" tabindex="0"
    aria-controls="ncm-dice-settings" title="云音乐骰子">云音乐骰子</div>`;
  const link = tab.firstElementChild;
  const style = document.createElement("style");
  style.textContent = `
    [data-ncm-nav] {overflow-x:auto;scrollbar-width:none}
    [data-ncm-nav]::-webkit-scrollbar {display:none}
    [data-ncm-nav] > * {flex-shrink:0}
    [data-ncm-active] > :not(#ncm-dice-tab) .cmd-anchor-link-title-active:not(:hover) {color:var(--colorBlack5,#888)!important}
    [data-ncm-active] > :not(#ncm-dice-tab) .cmd-anchor-link-title-active::after {display:none!important}
    #ncm-dice-tab [role=link]{cursor:pointer;white-space:nowrap}
    @media(max-width:1040px){[data-ncm-nav] .cmd-anchor-link-title{margin-right:12px!important}}
  `;
  document.head.appendChild(style);
  let scroller, nav;
  function highlight() {
    if (!scroller || !section.isConnected || !nav) return;
    const top = scroller.getBoundingClientRect().top;
    const r = section.getBoundingClientRect();
    const active = r.height > 0 && r.top <= top + 2 && r.bottom > top + 2;
    nav.toggleAttribute("data-ncm-active",active);
    link.classList.toggle("cmd-anchor-link-title-active",active);
    if (active) link.setAttribute("aria-current","location");
    else link.removeAttribute("aria-current");
  }
  link.onclick = e => {
    e.preventDefault();
    e.stopPropagation();
    if (!scroller) return;
    const y = section.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    scroller.scrollTop += y;
    highlight();
  };
  link.onkeydown = e => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.stopPropagation();
      link.click();
    }
  };
  function sync() {
    const container = document.getElementById("page_pc_setting");
    const play = container?.querySelector("#play");
    const playTab = container?.parentElement?.querySelector('[data-testid="tid_setting_play_link"]');
    const nextNav = playTab?.parentElement;
    if (scroller !== container || nav !== nextNav || !play || !playTab) {
      scroller?.removeEventListener("scroll",highlight);
      nav?.removeAttribute("data-ncm-active");
      nav?.removeAttribute("data-ncm-nav");
      scroller = nav = null;
      if (!play || !playTab) {
        section.remove();
        tab.remove();
        return;
      }
      scroller = container;
      nav = nextNav;
      scroller.addEventListener("scroll",highlight,{passive:true});
      nav.setAttribute("data-ncm-nav","");
    }
    if (playTab.nextElementSibling !== tab) playTab.after(tab);
    if (play.nextElementSibling !== section) {
      section.className = play.className;
      play.after(section);
    }
    highlight();
  }
  sync();
  const anchors = '#page_pc_setting,#play,[data-testid="tid_setting_play_link"],#ncm-dice-tab,#ncm-dice-settings';
  new MutationObserver(records => {
    if (records.some(r => [...r.addedNodes,...r.removedNodes].some(n =>
      n.nodeType === 1 && (n.matches(anchors) || n.querySelector(anchors))))) sync();
  }).observe(document.body,{childList:true,subtree:true});
  window.addEventListener("resize",highlight);
  return {updateRule,updateSeed};
}
