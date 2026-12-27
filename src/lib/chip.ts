/**
 * WHICH GRAPHICS CHIP TO ASK FOR. Some laptops have two, and the fast one sleeps. Waking it stops
 * everything the browser draws for about a second, wherever it's asked from (a worker too, measured
 * 27 Dec 2026), so the only choice is when.
 *   - Phones have one chip: never ask.
 *   - Laptops need the fast one for the bench and the two stages (a stage frame takes 39 ms on the
 *     slow one), so
 *     `wakeScript` (layout.tsx) asks right after the first paint, while the page is still loading
 *     its code, and not seconds later in the middle of someone's scroll.
 * Say the preference out loud on every canvas: left unset, R3F asks for the fast chip by itself.
 */
const LAPTOP = "(min-width: 768px) and (pointer: fine)";
export const chip = (): WebGLPowerPreference => (window.matchMedia(LAPTOP).matches ? "high-performance" : "default");

/**
 * For every <Canvas resize>. By default R3F measures its canvas through a timer that each scroll
 * event restarts, so a visitor who scrolled straight away never got the 3D until they stopped, and
 * every pause re-measured every canvas. Nothing here needs its place on the page, only its size.
 */
export const STEADY = { scroll: false };

/**
 * Plain inline script. A worker wakes the fast chip, then touches it every 2.5 s: left idle it falls
 * asleep again within seconds, and each new wake is another second frozen (measured: 937 ms after
 * 12 quiet seconds, 6 ms with the touch). Only where there really are two chips, only on the pages
 * whose scenes need it, and only while the tab is showing, so it costs no battery elsewhere.
 */
export const wakeScript = `(function(){try{
if(!matchMedia("${LAPTOP}").matches||(navigator.connection||{}).saveData||!window.OffscreenCanvas)return;
var w,off;function beat(){
if(off||document.hidden||!/^\\/(projects\\/(esp32-home-automation|simplein-school)\\/?)?$/.test(location.pathname))return;
if(!w){w=new Worker(URL.createObjectURL(new Blob([
'var n=function(p){return new OffscreenCanvas(1,1).getContext("webgl2",{powerPreference:p})},'+
'id=function(g){var e=g.getExtension("WEBGL_debug_renderer_info");return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):""},'+
'a=n("low-power"),g=n("high-performance");'+
'if(!a||!g||id(a)===id(g)){postMessage(0);close()}else{a=null;onmessage=function(){g.clear(16384);g.flush()}}'])));
w.onmessage=w.onerror=function(){off=1;w.terminate()}}
w.postMessage(0)}
requestAnimationFrame(function(){requestAnimationFrame(function(){beat();setInterval(beat,2500)})})
}catch(e){}})();`;
