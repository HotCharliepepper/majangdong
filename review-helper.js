(()=>{
  const dlg=document.getElementById('review-guide')
  const $=s=>dlg.querySelector(s)
  const open=document.querySelector('a[href="#review-guide"]')
  const tabs=[...dlg.querySelectorAll('[data-route]')]
  const area=$('#my-words'),msg=$('#guide-feedback')
  const close=$('#guide-exit')
  function pick(n){
    tabs.forEach((t,i)=>{
      t.setAttribute('aria-pressed',String(i===n))
      $('#steps-'+i).hidden=i!==n
    })
  }
  tabs.forEach((t,i)=>{
    t.onclick=()=>pick(i)
    t.onkeydown=e=>{
      if(!['ArrowRight','ArrowLeft','End','Home'].includes(e.key))return
      e.preventDefault()
      const n=e.key==='Home'?0:e.key==='End'?1:1-i
      pick(n)
      tabs[n].focus()
    }
  })
  const toggle=()=>{
    if(location.hash==='#review-guide'){
      if(!dlg.open){dlg.showModal();dlg.scrollTop=0;close.focus({preventScroll:true})}
    }else if(dlg.open)dlg.close()
  }
  open.onclick=e=>{
    e.preventDefault()
    try{history.pushState({fromReview:true},'','#review-guide');toggle()}
    catch{dlg.showModal()}
  }
  window.addEventListener('hashchange',toggle)
  window.addEventListener('popstate',toggle)
  function wipe(){area.value='';reset();dlg.querySelector('.draft').open=false}
  close.onclick=()=>{ wipe();dlg.close() }
  dlg.addEventListener('cancel',wipe)
  dlg.addEventListener('close',()=>{
    if(location.hash==='#review-guide'){
      if(history.state?.fromReview)history.back()
      else {
        try{history.replaceState(null,'','#review')}catch{}
        open.scrollIntoView({block:'center',behavior:'instant'})
      }
    }
    if(open.getBoundingClientRect().top>0&&open.getBoundingClientRect().top<innerHeight)open.focus({preventScroll:true})
    wipe()
  })
  const reset=()=>{
    $('#clip-words').disabled=!area.value.trim()
    $('#clear-words').disabled=!area.value.length
    msg.textContent=''
    $('#word-count').textContent=area.value.length+' / 800'
  }
  area.addEventListener('input',reset)
  $('#clear-words').onclick=()=>{area.value='';reset();area.focus()}
  $('#clip-words').onclick=async()=>{
    let ok=false
    try{await navigator.clipboard.writeText(area.value);ok=true}
    catch{area.focus();area.select();try{ok=document.execCommand('copy')}catch{}}
    msg.textContent=ok?'복사했습니다. 리뷰 화면에 붙여 넣고 확인해 주세요.':'선택된 글을 직접 복사해 주세요.'
  }
  for(const d of document.querySelectorAll('.question-list details'))d.addEventListener('toggle',()=>{if(d.open)for(const other of document.querySelectorAll('.question-list details[open]'))if(other!==d)other.open=false})
  function deep(){if(location.hash.startsWith('#ask-')){const d=document.getElementById(location.hash.slice(1));if(d?.tagName==='DETAILS'){d.open=true;requestAnimationFrame(()=>d.scrollIntoView({block:'start',behavior:'instant'}))}}}
  window.addEventListener('hashchange',deep)
  window.addEventListener('pagehide',()=>{area.value='';reset()})
  deep();reset();toggle()
})()
