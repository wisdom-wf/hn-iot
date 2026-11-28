/* ===== 联系我们弹窗（顶部"联系咨询"触发，两页共用）===== */
(function(){
  if(document.getElementById('ccMask')) return;

  const PHONE='19891412142';
  const mask=document.createElement('div');
  mask.className='cc-mask';mask.id='ccMask';
  mask.innerHTML=`
    <div class="cc-card" role="dialog" aria-label="联系我们">
      <button class="cc-close" id="ccClose" aria-label="关闭">×</button>
      <div class="cc-icon"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg></div>
      <h3>源头厂家 · 直接联系</h3>
      <p class="cc-sub">产品目录、方案配置、渠道合作<br>一个电话，直接对接销售</p>
      <div class="cc-label">咨询电话</div>
      <a class="cc-phone" href="tel:${PHONE}">${PHONE}</a>
      <span class="cc-role">源头厂家销售</span>
      <div class="cc-actions">
        <a class="cc-btn call" href="tel:${PHONE}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>一键拨打</a>
        <button class="cc-btn copy" id="ccCopy"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg><span id="ccCopyTxt">复制号码</span></button>
      </div>
      <p class="cc-tip">点击号码或「一键拨打」可直接呼叫</p>
    </div>`;
  document.body.appendChild(mask);

  let opener=null;
  const close=()=>{
    mask.classList.remove('open');
    document.body.style.overflow='';
    if(opener&&opener.focus)opener.focus();
    opener=null;
  };
  const open=()=>{
    opener=document.activeElement;
    mask.classList.add('open');
    document.body.style.overflow='hidden';
    document.getElementById('mobileMenu')?.classList.remove('open');
    setTimeout(()=>document.getElementById('ccClose').focus(),60);
  };
  document.getElementById('ccClose').addEventListener('click',close);
  mask.addEventListener('click',e=>{if(e.target===mask)close();});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){close();return;}
    if(e.key!=='Tab'||!mask.classList.contains('open'))return;
    const f=[...mask.querySelectorAll('button,a[href]')].filter(el=>!el.disabled);
    if(!f.length)return;
    const first=f[0],last=f[f.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  });

  // 触发点：顶部按钮 / 移动菜单 / 页脚或正文任意 .cc-trigger
  const binds=['navContact','mobileContact'];
  binds.forEach(id=>{const el=document.getElementById(id);if(el)el.addEventListener('click',e=>{e.preventDefault();open();});});
  document.querySelectorAll('.cc-trigger').forEach(el=>el.addEventListener('click',e=>{e.preventDefault();open();}));

  document.getElementById('ccCopy').addEventListener('click',async()=>{
    const t=document.getElementById('ccCopyTxt');
    try{await navigator.clipboard.writeText(PHONE);t.textContent='已复制';}
    catch(err){
      const inp=document.createElement('input');inp.value=PHONE;document.body.appendChild(inp);inp.select();
      try{document.execCommand('copy');t.textContent='已复制';}catch(e2){t.textContent=PHONE;}
      inp.remove();
    }
    setTimeout(()=>t.textContent='复制号码',1800);
  });
})();
