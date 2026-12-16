/* MASHCORE · Optional reflection questions. No review text leaves the browser. */
(() => {
  'use strict';
  const promptBox = document.querySelector('[data-reflection]');
  if (!promptBox) return;
  const modal = promptBox.closest('dialog');
  const {store, endpoint} = promptBox.dataset;
  const pairs = JSON.parse(document.getElementById('reflection-topics').textContent);
  const result = promptBox.querySelector('[data-question]');
  const page = promptBox.querySelector('[data-position]');
  const next = promptBox.querySelector('[data-next]');
  const hide = promptBox.querySelector('[data-hide]');
  const show = document.getElementById('reflection-open');
  let fallback = 0, generation = 0, slot = 0;
  const cycle = pairs.length * 2;
  const key = 'mashcore.reflection.v1.' + store;
  // Assign a turn on each guide opening. Manual browsing does not consume turns.
  function localTurn() {
    try {
      const saved = Number(localStorage.getItem(key));
      if (Number.isSafeInteger(saved) && saved >= 0) fallback = saved % cycle;
    } catch {}
    const current = fallback;
    fallback = (current+1)%cycle;
    try { localStorage.setItem(key,String(fallback)); } catch {}
    return current;
  }
  async function turn() {
    if (endpoint && location.protocol !== 'file:') {
      try {
        const url = new URL(endpoint,location.href);
        if (url.origin !== location.origin) throw new Error('Same origin required');
        const response = await fetch(url, {
          method:'POST',headers:{'X-Reflection-Store':store},
          cache:'no-store',credentials:'omit',referrerPolicy:'strict-origin',
          redirect:'error',signal:AbortSignal.timeout(1800)
        });
        if (response.ok) {
          const {position} = await response.json();
          if (Number.isInteger(position) && position>=0 && position<cycle) return position;
        }
      } catch { /* The guide and personal notes also work without the service. */ }
    }
    return localTurn();
  }
  function paint() {
    const index = slot % pairs.length;
    const text = pairs[index][Math.floor(slot / pairs.length)];
    const [before, emphasis, after] = text.split('**');
    const mark = document.createElement('strong');
    mark.textContent = emphasis;
    result.replaceChildren(before,mark,after);
    page.textContent = String(index+1).padStart(2,'0') + ' / ' + pairs.length;
  }
  function visible(on) { promptBox.hidden=!on;show.hidden=on; }
  async function entered() {
    const opening = ++generation;
    next.disabled=true;
    page.textContent='';
    result.textContent='어떤 장면이 떠오르세요?';
    visible(true);
    const position=endpoint ? await turn() : localTurn();
    if (generation!==opening || !modal.open) return;
    slot=position;
    paint();
    next.disabled=false;
  }
  next.addEventListener('click',()=>{slot=(slot+1)%cycle;paint()});
  hide.addEventListener('click',()=>{visible(false);show.focus({preventScroll:true})});
  show.addEventListener('click',()=>{visible(true);result.focus({preventScroll:true})});
  new MutationObserver(()=>{
    if(modal.open) entered();
    else generation++;
  }).observe(modal,{attributes:true,attributeFilter:['open']});
  if(modal.open) entered();
})();
