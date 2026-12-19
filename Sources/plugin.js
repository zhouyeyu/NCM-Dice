// Runs only in the NetEase main player, before its synchronous models register.
if (window !== top || location.protocol !== "orpheus:" || location.hostname !== "orpheus" ||
    location.pathname !== "/app.html" || window.__ncmDice) return;
const status = window.__ncmDice = {phase: "waiting"};
// Keep the existing preference keys so an upgrade preserves both values.
const key = "TrueShuffle.mode.v1";
const rules = [
  ["true", "真随机", "每次重新抽取，可能连续听到同一首"],
  ["avoid", "不连播", "随机抽取其他歌曲"],
  ["native", "原版随机", "按网易云生成的随机顺序播放"]
];
let rule = "native";
try {
  const value = localStorage.getItem(key);
  if (rules.some(([id]) => value === id)) rule = value;
} catch {}
const shuffle = createShuffle();
const seedKey = "TrueShuffle.seed.v1";
let seed = "";
try { seed = localStorage.getItem(seedKey) || ""; } catch {}
shuffle.setSeed(seed);

function attach(model, req) {
  const original = model?.effects?.jump2Track;
  if (model?.namespace !== "playingList" || typeof original !== "function" ||
      !String(original).includes("curPlayingList") || !String(original).includes("playOneTrackInPlayingList")) {
    status.phase = "unsupported";
    return model;
  }
  model.effects.jump2Track = shuffle.wrap(original, () => status.phase === "ready" ? rule : "native");
  status.phase = "model";
  // The context is created by the app entry point before the store starts.
  const dva = Object.values(req.c).find(m => {
    try { return typeof m?.exports?.getAppContext === "function" && typeof m.exports.setAppContext === "function"; }
    catch { return false; }
  });
  const context = dva?.exports.getAppContext();
  const app = context?._currentValue?.app || context?._currentValue2?.app;
  let attempts = 0;
  const timer = setInterval(() => {
    const store = app?._store;
    if (store?.getState()?.playing && document.body) {
      clearInterval(timer);
      mount(store);
    } else if (++attempts > 180) {
      clearInterval(timer);
      status.phase = "noStore";
    }
  }, 150);
  return model;
}

function inspect(chunk) {
  const modules = chunk?.[1];
  if (!modules || status.phase !== "waiting") return;
  for (const index of Object.keys(modules)) {
    const factory = modules[index];
    if (typeof factory !== "function") continue;
    const code = Function.prototype.toString.call(factory);
    if (!code.includes('namespace:"playingList"') || !code.includes("refreshRandomPlayingList")) continue;
    status.phase = "found";
    modules[index] = function(module, exports, req) {
      const result = factory.apply(this, arguments);
      try {
        const models = module.exports?.default;
        const entry = Array.isArray(models) && models.find(pair => pair[1] === "playingList");
        if (!entry || typeof entry[0] !== "function") { status.phase = "unsupported"; return result; }
        const build = entry[0];
        entry[0] = function(...args) {
          const connect = value => {
            try { return attach(value, req); }
            catch { status.phase = "unsupported"; return value; }
          };
          const value = build.apply(this, args);
          return value?.then ? value.then(connect) : connect(value);
        };
      } catch { status.phase = "unsupported"; }
      return result;
    };
    return;
  }
}

const chunks = window.webpackJsonp = window.webpackJsonp || [];
if (chunks.some(chunk => chunk?.[2]?.length && chunk[1]?.length > 1000)) {
  status.phase = "late";
  return;
}
function wrapPush(push) {
  return function(chunk) {
    try { inspect(chunk); } catch { status.phase = "unsupported"; }
    return push.apply(this, arguments);
  };
}
if (chunks.push === Array.prototype.push) {
  // Webpack stores a bound copy of the previous push method for its own queue.
  Object.defineProperty(chunks, "push", {
    configurable: true, get() { return Array.prototype.push; },
    set(push) { Object.defineProperty(this,"push",{configurable:true,writable:true,value:wrapPush(push)}); }
  });
} else chunks.push = wrapPush(chunks.push);

// Use the original button for focus and hit testing. Dice only replace the glyph.
function icon(id) {
  const shape = id === "native"
    ? '<path d="M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2q3 0 5-4m4-4q2-4 4-4h3m-3 3 3-3-3-3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
    : '<rect x="2.8" y="2.8" width="18.4" height="18.4" rx="4.6" fill="none" stroke="currentColor" stroke-width="1.8"/>' +
      (id === "true" ? [[7.6,7.6],[16.4,7.6],[12,12],[7.6,16.4],[16.4,16.4]] : [[7.6,7.6],[16.4,16.4]])
        .map(([x,y]) => `<circle cx="${x}" cy="${y}" r="1.62" fill="currentColor"/>`).join("");
  return `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">${shape}</svg>`;
}

function mount(store) {
  if (typeof HTMLElement.prototype.showPopover !== "function") {
    status.phase = "unsupported";
    return;
  }
  const host = document.createElement("span");
  host.id = "ncm-dice";
  host.style.cssText = "position:absolute;inset:0;pointer-events:none;display:grid;place-items:center;z-index:1;line-height:normal;-webkit-app-region:no-drag";
  const style = document.createElement("style");
  style.textContent = `
    [data-ts-die] > button > * { visibility:hidden !important; }
    [data-ts-die] > svg { visibility:hidden !important; }
    [data-ts-die]:hover > #ncm-dice { color:var(--colorTheme,#ef394e); }
  `;
  document.head.appendChild(style);
  const root = host.attachShadow({mode:"open"});
  root.innerHTML = `<style>
    *{box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif}
    button{display:block;cursor:pointer;border:0;background:none;color:inherit;outline-offset:2px}
    #face{display:grid;place-items:center}
    #popup{pointer-events:auto;-webkit-app-region:no-drag;line-height:normal}
    #popup > button > svg{position:absolute;left:9px;top:13px;width:21px;height:21px}
    #popup{margin:0;position:fixed;inset:auto;background:#fff;color:#202124;padding:7px;
      border-radius:15px;width:292px;max-width:96vw;box-shadow:0 8px 40px #12141a26;
      text-align:left;border:1px solid #80808024}
    #popup:not(:popover-open){display:none}
    #heading{margin:7px 10px 5px;font:600 11px -apple-system,sans-serif;color:#888}
    #popup > button{width:100%;position:relative;border-radius:9px;padding:9px 10px 9px 37px;text-align:left;font-size:14px;font-weight:520}
    #popup > button:hover,#popup > button:focus-visible{background:#8881}
    small{display:block;margin-top:4px;font-size:11px;color:#797b82;font-weight:400}
    [aria-checked=true]{color:#e52d42}
    [aria-checked=true]:after{content:"✓";position:absolute;right:12px;top:10px;font-weight:600}
    @media(prefers-color-scheme:dark){#popup{background:#25262a;color:#f5f5f7}small,#heading{color:#aaabb0}
      [aria-checked=true]{color:#ff6071}}
  </style><span id="face" aria-hidden="true"></span>
    <div id="popup" popover="manual" role="menu" aria-label="随机播放规则"><div id="heading">随机播放</div></div>`;
  const face = root.querySelector("#face"), menu = root.querySelector("#popup");
  let anchor, toggle, previousLabel, previousTitle;
  function focusButton() { toggle?.focus({preventScroll:true}); }
  const mode = () => store.getState().playing.playingMode;
  const active = () => mode() === "playRandom";
  function choose(id, activate) {
    rule = id;
    try { localStorage.setItem(key, rule); } catch {}
    if (activate && !active() && mode() !== "playFm")
      store.dispatch({type:"playing/switchPlayingMode",payload:{playingMode:"playRandom",triggerScene:"miniBar"}});
    render();
  }
  const buttons = rules.map(([id,label,detail]) => {
    const item = document.createElement("button");
    item.setAttribute("role","menuitemradio");
    item.innerHTML = icon(id) + label + "<small>" + detail + "</small>";
    item.onclick = () => {
      menu.hidePopover();
      choose(id, true);
      focusButton();
    };
    menu.appendChild(item);
    return item;
  });
  const popupSeed = createSeedForm(menu, applySeed, true);
  const settings = createDiceSettings(rules, icon, id => choose(id, false), applySeed);
  function updateSeed(note) {
    popupSeed(seed, note);
    settings.updateSeed(seed, note);
  }
  function applySeed(value) {
    seed = value;
    shuffle.setSeed(seed);
    let note = seed ? "已从头开始，下次随机抽取时生效" : "已恢复系统随机";
    try { localStorage.setItem(seedKey, seed); } catch { note = "仅本次启动有效"; }
    updateSeed(note);
  }
  updateSeed();
  const render = () => {
    settings.updateRule(rule);
    const fm = mode() === "playFm";
    root.querySelector("#heading").textContent = fm ? "私人 FM 中仅保存偏好"
      : mode() === "playAi" ? "选择后将从心动模式切换到随机播放" : "随机播放";
    const dice = active() && rule !== "native";
    const label = rules.find(row => row[0] === rule)[1];
    if (anchor) {
      anchor.toggleAttribute("data-ts-die", dice);
      if (dice) {
        const hint = label + (rule === "true" ? " · 五点骰子" : " · 两点骰子") + " · 左键切换，右键选择";
        toggle.title = hint;
        toggle.setAttribute("aria-label",hint);
        face.innerHTML = icon(rule);
      } else {
        restoreLabel();
        face.replaceChildren();
      }
    }
    buttons.forEach((btn,i)=>btn.setAttribute("aria-checked",String((active() || fm) && rules[i][0] === rule)));
  };
  function restoreLabel() {
    for (const [attr,value] of [["title",previousTitle],["aria-label",previousLabel]]) {
      if (value == null) toggle.removeAttribute(attr);
      else toggle.setAttribute(attr,value);
    }
  }
  const place = () => {
    const rect = host.parentElement.getBoundingClientRect();
    menu.style.left = Math.max(5,Math.min(innerWidth-menu.offsetWidth-5,rect.left+(rect.width-menu.offsetWidth)/2))+"px";
    menu.style.top = Math.max(5,rect.top-menu.offsetHeight-10)+"px";
  };
  // macOS CEF sends contextmenu on mouse-down. An auto popover would
  // immediately light-dismiss on the matching right-button release.
  const dismissOutside = e => {
    if (menu.matches(":popover-open") && !e.composedPath().includes(host))
      menu.hidePopover();
  };
  document.addEventListener("pointerdown",dismissOutside,true);
  document.addEventListener("focusin",dismissOutside,true);
  window.addEventListener("blur",()=>{
    if (menu.matches(":popover-open")) menu.hidePopover();
  });
  function openMenu(e) {
    if (e.composedPath().includes(host)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!menu.matches(":popover-open")) menu.showPopover();
    place();
    buttons[rules.findIndex(([id])=>id===rule)].focus({preventScroll:true});
  }
  function cycle(e) {
    if (e.composedPath().includes(host) || e.button !== 0) return;
    if (e.ctrlKey) return openMenu(e);
    // Let the original button handle every native transition, including
    // leaving the last die. Only insert two steps into its random slot.
    if (active() && rule !== "avoid") {
      e.preventDefault();
      e.stopImmediatePropagation();
      choose(rule === "native" ? "true" : "avoid", false);
    } else if (mode() === "playOneCycle") {
      choose("native", false);
    }
  }
  function menuKey(e) {
    if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) openMenu(e);
  }
  function bind(next,button) {
    if (anchor) {
      anchor.removeEventListener("click",cycle,true);
      anchor.removeEventListener("contextmenu",openMenu,true);
      anchor.removeEventListener("keydown",menuKey,true);
      anchor.removeAttribute("data-ts-die");
      restoreLabel();
      if (menu.matches(":popover-open")) menu.hidePopover();
    }
    anchor = next;
    toggle = button;
    previousLabel = toggle.getAttribute("aria-label");
    previousTitle = toggle.getAttribute("title");
    if (getComputedStyle(anchor).position === "static") anchor.style.position = "relative";
    anchor.appendChild(host);
    anchor.addEventListener("click",cycle,true);
    anchor.addEventListener("contextmenu",openMenu,true);
    anchor.addEventListener("keydown",menuKey,true);
    lastMode = undefined;
  }
  root.addEventListener("keydown", e => {
    if (["ArrowUp","ArrowDown"].includes(e.key) && menu.matches(":popover-open")) {
      const i = buttons.indexOf(root.activeElement);
      buttons[(i+(e.key==="ArrowUp"?2:1))%3].focus();
      e.preventDefault();
    }
    if (e.key === "Escape") { menu.hidePopover(); focusButton(); }
    e.stopPropagation();
  });
  for(const event of ["click","mousedown","pointerdown","keyup"]) host.addEventListener(event,e=>e.stopPropagation());
  window.addEventListener("resize",()=>{ if(menu.matches(":popover-open")) place(); });
  let lastMode;
  // The desktop client mounts a hidden player alongside the active play bar.
  const selector = '[data-testid="tid_playmode_btn"]';
  const observed = new Set();
  const sizeObserver = new ResizeObserver(() => sync());
  const sync = () => {
    const candidates = Array.from(document.querySelectorAll(selector));
    for (const el of observed) if (!candidates.includes(el)) {
      sizeObserver.unobserve(el);
      observed.delete(el);
    }
    for (const el of candidates) if (!observed.has(el)) {
      sizeObserver.observe(el);
      observed.add(el);
    }
    const next = candidates.find(el => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight &&
        getComputedStyle(el).visibility === "visible";
    });
    if (!next) { status.phase = "model"; return; }
    const button = next.querySelector("button") || next;
    if (host.parentNode !== next || button !== toggle) bind(next,button);
    if (mode() !== lastMode) { lastMode = mode(); render(); }
    const rect = toggle.getBoundingClientRect();
    status.phase = rect.width && rect.height && rect.bottom <= innerHeight ? "ready" : "model";
  };
  sync();
  // Watch only for control replacement. Redux dispatches frequent progress ticks.
  const observer = new MutationObserver(records => {
    if (records.some(record => [...record.addedNodes, ...record.removedNodes].some(node =>
        node.nodeType === 1 && (node === host || node.matches(anchors) || node.querySelector(anchors)))))
      sync();
  });
  const anchors = selector;
  observer.observe(document.body, {childList:true, subtree:true});
  store.subscribe(() => { if (mode() !== lastMode && host.isConnected) { lastMode = mode(); render(); } });
}
