(()=>{
  const section=document.querySelector('#scene');
  if(!section) return;
  let started=false;
  const start=()=>{
    if(started) return;
    started=true;
    import('./scene.js?v=20261126a').catch(()=>{
      const fallback=document.querySelector('#sceneFallback');
      if(fallback) fallback.hidden=false;
    });
  };
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){
        observer.disconnect();
        start();
      }
    },{rootMargin:'320px 0px'});
    observer.observe(section);
  }else{
    start();
  }
})();
