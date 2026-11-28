/* ===== 悬浮咨询留言组件（两个页面共用）===== */
(function(){
  if(document.getElementById('cwRoot')) return; // 防重复注入

  // 客服头像 SVG（程序化绘制的职业客服形象，非真人照片，避免编造具体人物）
  const AVATAR=`<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="cwbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FBE9DC"/><stop offset="1" stop-color="#F3D3BC"/></linearGradient></defs>
    <rect width="64" height="64" fill="url(#cwbg)"/>
    <path d="M14 64c0-13 8-21 18-21s18 8 18 21z" fill="#C4452F"/>
    <circle cx="32" cy="26" r="13" fill="#F6D3B6"/>
    <path d="M19 25c0-9 6-14 13-14s13 5 13 14c0-2-3-4-6-5-4 3-11 4-15 1-3 1-5 3-5 4z" fill="#3A3A3C"/>
    <path d="M19 27v6a4 4 0 0 0 4 4" fill="none" stroke="#3A3A3C" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M45 27v6a4 4 0 0 1-4 4" fill="none" stroke="#3A3A3C" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="21" cy="38" r="3" fill="#3A3A3C"/>
    <rect x="41" y="35" width="3" height="9" rx="1.5" fill="#3A3A3C"/>
    <circle cx="27.5" cy="26" r="1.3" fill="#3A3A3C"/><circle cx="36.5" cy="26" r="1.3" fill="#3A3A3C"/>
    <path d="M29 31q3 2 6 0" fill="none" stroke="#B4705A" stroke-width="1.4" stroke-linecap="round"/>
  </svg>`;

  const root=document.createElement('div');
  root.className='cw';root.id='cwRoot';
  root.innerHTML=`
    <div class="cw-panel" id="cwPanel" role="dialog" aria-label="在线咨询留言">
      <div class="cw-head">
        <div class="h-av">${AVATAR}</div>
        <div class="h-txt"><b>红泥顾问</b><span><i></i>在线 · 通常几分钟内回复</span></div>
        <button class="cw-close" id="cwClose" aria-label="关闭">×</button>
      </div>
      <div class="cw-body">
        <div class="cw-hello"><b>您好，我是红泥顾问。</b><br>产品目录、方案配置、合作事宜，留言后我们会尽快与您联系。</div>
        <form class="cw-form" id="cwForm">
          <div class="cw-field"><label for="cwName">您的称呼</label><input id="cwName" name="name" type="text" placeholder="怎么称呼您" required maxlength="30"></div>
          <div class="cw-field"><label for="cwPhone">联系方式</label><input id="cwPhone" name="phone" type="text" placeholder="手机号 / 微信" required maxlength="40"></div>
          <div class="cw-field"><label for="cwMsg">咨询内容</label><textarea id="cwMsg" name="msg" placeholder="想了解的产品或需求…" maxlength="500"></textarea></div>
          <p class="cw-error" id="cwError" role="alert"></p>
          <button class="cw-submit" type="submit">发送留言</button>
          <p class="cw-privacy">留言仅用于销售回电对接，不会对外公开；接通后端前暂存本地。</p>
        </form>
        <div class="cw-done" id="cwDone">
          <div class="ok"><svg viewBox="0 0 24 24" fill="none" stroke="#2E8B79" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg></div>
          <b>留言已收到</b><p>感谢您的咨询，我们会尽快与您联系。</p>
        </div>
      </div>
    </div>
    <button class="cw-fab" id="cwFab" aria-label="在线咨询留言">
      <span class="cw-avatar">${AVATAR}</span>
      <span class="cw-online"></span>
      <span class="cw-tip">在线咨询</span>
    </button>`;
  document.body.appendChild(root);

  const fab=document.getElementById('cwFab');
  const panel=document.getElementById('cwPanel');
  const close=document.getElementById('cwClose');
  const form=document.getElementById('cwForm');
  const error=document.getElementById('cwError');
  const nameEl=document.getElementById('cwName');
  const contactEl=document.getElementById('cwPhone');
  const submitBtn=form.querySelector('.cw-submit');
  let opener=null;

  function setOpen(open){
    panel.classList.toggle('open',open);
    document.body.style.overflow=open?'hidden':'';
    if(open){opener=document.activeElement;setTimeout(()=>nameEl.focus(),60);}
    else if(opener&&opener.focus){opener.focus();}
  }
  fab.addEventListener('click',()=>setOpen(!panel.classList.contains('open')));
  close.addEventListener('click',()=>setOpen(false));
  document.addEventListener('keydown',e=>{if(e.key==='Escape')setOpen(false)});

  const PHONE=/^1[3-9]\d{9}$/;
  const WECHAT=/^[a-zA-Z][a-zA-Z0-9_-]{5,19}$/;

  form.addEventListener('submit',e=>{
    e.preventDefault();
    const name=nameEl.value.trim();
    const contact=contactEl.value.trim();
    const msg=document.getElementById('cwMsg').value.trim();
    error.textContent='';
    if(name.length<2){error.textContent='请填写您的称呼（至少 2 个字）';nameEl.focus();return;}
    if(!PHONE.test(contact)&&!WECHAT.test(contact)){error.textContent='请填写有效的手机号，或 6–20 位微信号';contactEl.focus();return;}
    const data={name,phone:contact,msg,page:location.pathname+location.search,ts:new Date().toISOString()};
    submitBtn.disabled=true;submitBtn.textContent='提交中…';
    // 演示环境：留言存本地，正式接收需接后端接口（见交付说明）
    try{
      const arr=JSON.parse(localStorage.getItem('cw_messages')||'[]');
      arr.push(data);localStorage.setItem('cw_messages',JSON.stringify(arr));
    }catch(err){}
    setTimeout(()=>{panel.classList.add('sent');submitBtn.disabled=false;submitBtn.textContent='发送留言';},300);
  });
})();
