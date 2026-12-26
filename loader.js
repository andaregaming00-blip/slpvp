// Track real startup work and always release the intro if a resource stalls.
(() => {
  let total=1, done=0, loaded=false, closed=false, started=performance.now(), timer;
  const ui=()=>({
    screen:document.getElementById('loading-screen'),
    fill:document.getElementById('loading-fill'),
    percent:document.getElementById('loading-percent'),
    caption:document.getElementById('loading-caption')
  });
  function update(label) {
    const {fill,percent,caption}=ui(), value=Math.min(100,Math.round(done/total*100));
    if(fill)fill.style.width=value+'%';
    if(percent)percent.textContent=value+'%';
    if(caption && label)caption.textContent=label;
  }
  function close() {
    if(closed)return;
    closed=true;clearTimeout(timer);
    const {screen}=ui();
    if(!screen)return;
    if(document.getElementById('loading-skip')===document.activeElement)document.activeElement.blur();
    screen.classList.add('finished');
    document.body.classList.remove('is-loading');
    setTimeout(()=>screen.remove(),350);
  }
  function check() {
    update();
    if(loaded && done>=total && !closed) {
      update('Ready to play');
      setTimeout(close,Math.max(0,450-(performance.now()-started)));
    }
  }
  window.gladeisLoader={
    track(promise,label) {
      if(closed)return promise;
      total++;update(label);
      Promise.resolve(promise).then(()=>{done++;check();},()=>{done++;check();});
      return promise;
    },
    close
  };
  document.addEventListener('DOMContentLoaded',()=>{
    if(closed)return;
    document.body.classList.add('is-loading');
    document.getElementById('loading-skip')?.addEventListener('click',close);
    update('Loading the network');
    timer=setTimeout(close,6000);
  },{once:true});
  window.addEventListener('load',()=>{loaded=true;done++;check();},{once:true});
})();
