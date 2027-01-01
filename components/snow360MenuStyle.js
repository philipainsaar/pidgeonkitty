/**
 * How the small round button, its card and the thumbs' controls look: one style for the snow meadow (".s360-m", the whole page) and for the slope,
 * whose own buttons look different (".s360-m-on" gives the colours of the glass, ".s360-m-own" stands around the menu there).
 */
export const MENU_STYLE = `
  :is(.s360-m,.s360-m-on){--glass:linear-gradient(135deg,#ffffff8c,#ffffff4d);--edge:#ffffffcc;--drop:0 6px 20px #6a6fa833,inset 0 1px 0 #ffffffd9}
  :is(.s360-m,.s360-m-own) button,.s360-m-pill{font:inherit;font-size:15px;color:inherit;text-decoration:none;border:1.5px solid var(--edge);background:var(--glass);box-shadow:var(--drop);-webkit-backdrop-filter:blur(9px) saturate(1.25);backdrop-filter:blur(9px) saturate(1.25);border-radius:999px;cursor:pointer;touch-action:none;text-shadow:0 1px 0 #ffffffa6}
  ${"" /* on phones and tablets every blurred button would have to be blurred anew in each picture: milk glass looks the same and costs nothing */}
  :is(.s360-m,.s360-m-on)[data-touch]{--glass:linear-gradient(135deg,#ffffffc2,#fbf8ff94)}:is(.s360-m,.s360-m-own)[data-touch] :is(button,.s360-m-pill){-webkit-backdrop-filter:none;backdrop-filter:none}
  :is(.s360-m,.s360-m-own) button:hover,.s360-m-pill:hover{background:#ffffffb3}:is(.s360-m,.s360-m-own) button:active{transform:scale(.95)}
  :is(.s360-m,.s360-m-own) button:focus-visible,.s360-m-pill:focus-visible{outline:3px solid #ff9cc4;outline-offset:2px}
  .s360-m-pill{display:inline-block;padding:10px 16px;line-height:1.2;white-space:nowrap}
  .s360-m-menu{-webkit-tap-highlight-color:transparent;position:absolute;top:max(14px,env(safe-area-inset-top));right:max(14px,env(safe-area-inset-right));display:grid;justify-items:end;gap:10px;pointer-events:none}.s360-m-menu :is(button,a){pointer-events:auto}
  .s360-m-bar{display:flex;gap:8px;align-items:center}:is(.s360-m,.s360-m-own) .s360-m-open{position:relative;width:46px;height:46px;padding:0}
  .s360-m-open i{position:absolute;left:13px;top:21px;width:17px;height:3.4px;border-radius:9px;background:#7a62b8;transition:transform .22s cubic-bezier(.2,1.5,.4,1),opacity .15s}.s360-m-open i:nth-child(1){transform:translateY(-6px)}.s360-m-open i:nth-child(3){transform:translateY(6px)}
  .s360-m-open[aria-expanded=true] i:nth-child(1){transform:rotate(45deg)}.s360-m-open[aria-expanded=true] i:nth-child(2){opacity:0}.s360-m-open[aria-expanded=true] i:nth-child(3){transform:rotate(-45deg)}
  .s360-m-open[data-new]:not([aria-expanded=true])::after{content:"";position:absolute;right:0;top:0;width:11px;height:11px;border-radius:50%;background:#ff7fb2;border:2px solid #fff}
  .s360-m-card{pointer-events:auto;display:grid;gap:9px;padding:12px;border-radius:26px;border:1.5px solid var(--edge);background:linear-gradient(150deg,#fffaffeb,#f3ecffd9);box-shadow:0 10px 30px #6a6fa84d,inset 0 1px 0 #fff;transform-origin:calc(100% - 23px) -20px;width:262px;box-sizing:border-box}
  .s360-m-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.s360-m-row :is(button,a){width:42px;height:42px;padding:0;font-size:20px;line-height:1;display:grid;place-items:center;border-radius:50%;text-decoration:none;color:inherit}
  .s360-m-row :is(button,a):not(.s360-m-both,.s360-m-day,.s360-m-all){background:#ffffffc7;border:1.5px solid #fff;box-shadow:0 3px 9px #6a6fa82b}.s360-m-row a:hover{background:#fff}.s360-m-row a:focus-visible{outline:3px solid #ff9cc4;outline-offset:2px}
  .s360-m-faces{gap:4px;padding:8px 0;border-block:1.5px dashed #cdbdf07a}.s360-m-faces button{width:35.8px;height:35.8px;font-size:18px}:is(.s360-m,.s360-m-own) .s360-m-faces button[aria-pressed=true]{background:#ffd3e6;box-shadow:0 0 0 2px #ff9cc4}
  .s360-m-row .s360-m-wide{width:auto;flex:1;height:42px;font-size:14px;display:flex;align-items:center;justify-content:center;gap:5px;border-radius:999px;white-space:nowrap}:is(.s360-m,.s360-m-own) .s360-m-all{background:#ffe0ee}.s360-m-count{flex:1;text-align:center;font-size:15px;white-space:nowrap}
  :is(.s360-m,.s360-m-own) .s360-m-day{background:linear-gradient(135deg,#d9d2ff,#f4f0ff)}.s360-m-news{cursor:default;padding:8px 13px;opacity:0;animation:s360-m-news 3.4s ease-out}@keyframes s360-m-news{0%{opacity:0;transform:translateX(14px) scale(.8)}9%,82%{opacity:1;transform:none}100%{opacity:0}}
  @media (prefers-reduced-motion:no-preference){.s360-m-card{animation:s360-m-card .24s cubic-bezier(.2,1.35,.4,1)}@keyframes s360-m-card{0%{opacity:0;transform:scale(.7)}}}
  .s360-m-two{display:flex;gap:8px}
  :is(.s360-m,.s360-m-own) .s360-m-two button{width:54px;height:54px;padding:0;font-size:25px;line-height:1;display:grid;place-items:center}
  :is(.s360-m,.s360-m-own) .s360-m-both,:is(.s360-m,.s360-m-own) [data-near] .s360-m-open:not([aria-expanded=true]){background:linear-gradient(135deg,#ffe3efe0,#ffffffd0);box-shadow:0 0 0 2px #ff9cc4cc,0 4px 14px #ff8fbd66}
  @media (prefers-reduced-motion:no-preference){.s360-m-both,[data-near] .s360-m-open:not([aria-expanded=true]){animation:s360-m-glow 1.8s ease-in-out infinite}@keyframes s360-m-glow{50%{box-shadow:0 0 0 3px #ffb7d4,0 4px 18px #ff8fbd99}}}
  ${"" /* what the thumbs need fades away; then it is not drawn at all, and touches go through to the game */}
  .s360-m-thumbs{position:absolute;inset:0;pointer-events:none}.s360-m-stick,.s360-m-hands{opacity:0;transition:opacity .35s}.s360-m-stick[data-on],[data-hint] .s360-m-stick,[data-awake] .s360-m-hands{opacity:1;transition-duration:.12s}
  .s360-m-stick{position:absolute;left:calc(max(22px,env(safe-area-inset-left)) + 62px);top:calc(100% - max(26px,env(safe-area-inset-bottom)) - 62px);width:124px;height:124px;margin:-62px 0 0 -62px;border-radius:50%;border:1.5px solid var(--edge);background:var(--glass);box-shadow:var(--drop);display:grid;place-items:center}
  .s360-m-stick i{width:56px;height:56px;border-radius:50%;background:radial-gradient(circle at 34% 26%,#fffffff2,#ffffff8c 42%,#f1e6ff66);border:1.5px solid #ffffffd9;box-sizing:border-box;box-shadow:0 4px 12px #6a6fa84d}
  .s360-m-hands{position:absolute;right:max(22px,env(safe-area-inset-right));bottom:max(26px,env(safe-area-inset-bottom));display:flex;flex-direction:column;align-items:flex-end;gap:12px}[data-awake] .s360-m-hands button{pointer-events:auto}
  ${"" /* clear glass with a picture in it, no words: a light edge, a shine at the top and a thin lilac line, so that it shows on white snow too. Nothing behind it is blurred, that would cost a phone too much */}
  :is(.s360-m,.s360-m-own,.s360-m-ride) .s360-m-glass,.s360-m-stick{background:radial-gradient(115% 90% at 30% 10%,#ffffffb3,#ffffff3d 38%,#ffffff14 62%,#f3e8ff4d);border:1.5px solid #ffffffd1;box-shadow:0 0 0 1px #a897d633,0 7px 20px #6a6fa833,inset 0 2px 4px #ffffffe6,inset 0 -7px 14px #ffffff59;-webkit-backdrop-filter:none;backdrop-filter:none}
  :is(.s360-m,.s360-m-own) .s360-m-glass{padding:0;display:grid;place-items:center;border-radius:50%;line-height:1;width:64px;height:64px;font-size:30px}.s360-m-glass>*{filter:drop-shadow(0 2px 3px #4b376b47)}:is(.s360-m,.s360-m-own) .s360-m-glass:hover{background:radial-gradient(115% 90% at 30% 10%,#ffffffd9,#ffffff70 38%,#ffffff47 62%,#f3e8ff80)}
  :is(.s360-m,.s360-m-own,.s360-m-ride) .s360-m-jump{width:92px;height:92px;font-size:42px}:is(.s360-m,.s360-m-own) .s360-m-glass[aria-pressed=true]{background:radial-gradient(115% 90% at 30% 10%,#fff0f7d9,#ffc9e27a 45%,#ffb9d966)}:is(.s360-m,.s360-m-own) .s360-m-glass:disabled{opacity:.45}
  ${"" /* the "i", and how one plays */}
  :is(.s360-m,.s360-m-own) .s360-m-info{width:38px;height:38px;padding:0;display:grid;place-items:center;font-size:20px;line-height:1;color:#7a62b8;pointer-events:auto}.s360-m-card{position:relative}:is(.s360-m,.s360-m-own) .s360-m-card .s360-m-info{position:absolute;right:56px;top:-54px}:is(.s360-m,.s360-m-own) .s360-m-info[aria-pressed=true]{background:#ffd3e6;box-shadow:0 0 0 2px #ff9cc4}
  .s360-m-how{list-style:none;margin:0;padding:0;display:grid;gap:7px;font-size:13.5px;line-height:1.2;max-height:calc(100dvh - 130px);overflow-y:auto;touch-action:pan-y;text-align:left}.s360-m-how li{display:grid;grid-template-columns:auto 1fr;gap:9px;align-items:center}.s360-m-how-what{display:flex;gap:3px;align-items:center;min-width:42px;font-size:17px;line-height:1}
  .s360-m-how kbd{font:inherit;font-size:11.5px;padding:4px 6px;border-radius:7px;background:#fff;box-shadow:0 1.5px 0 #b9add6}.s360-m-how i{font-style:normal;font-size:12px}
  ${"" /* the slope */}
  .s360-m-own{position:fixed;inset:0;z-index:12;pointer-events:none;font-family:Fredoka,var(--snow360-fredoka),system-ui,sans-serif;font-weight:700;color:#5b4676;user-select:none;-webkit-user-select:none}.s360-m-own[hidden]{display:none}
  .s360-m-own[data-place=ride] .s360-m-menu{top:104px;right:max(22px,env(safe-area-inset-right))}.s360-m-own[data-place=ride][data-touch] .s360-m-menu{top:calc(max(8px,env(safe-area-inset-top)) + 58px);right:max(10px,env(safe-area-inset-right))}
  .s360-m-turns{padding:9px 0}.s360-m-turns:only-child{padding:0;border:0}.s360-m-own .s360-m-turns button[aria-pressed=false]{background:#ffffff7a;box-shadow:none}.s360-m-turns [aria-pressed=false]>*{filter:grayscale(1);opacity:.45}html[data-snow360-mode="token"] .s360-m-tricks{display:none!important}
  .s360-m-ride{z-index:6}.s360-m-ride .s360-m-jump{display:grid;place-items:center;border-radius:50%;line-height:1}
  .s360-m-own.s360-m-alone{position:relative;inset:auto;z-index:1;display:grid;justify-items:center;gap:10px;margin-top:16px;pointer-events:auto}.s360-m-alone .s360-m-card .s360-m-info{position:static}
  .s360-m-ride .snow64-button-pad{pointer-events:auto;transition:opacity .35s}.s360-m-ride[data-rests]{display:none}.s360-m-ride:not([data-awake]) .snow64-button-pad{opacity:.3}
`;
