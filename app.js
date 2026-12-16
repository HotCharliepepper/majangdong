(() => {
  'use strict'
  const $ = selector => document.querySelector(selector)
  const $$ = selector => Array.from(document.querySelectorAll(selector))
  const header = $('#header'), nav = $('.menu-toggle'), quick = $('.quick')
  const hero = $('.hero')
  const num = n => String(n).padStart(2,'0')
  const move = (i, size) => ((i % size) + size) % size
  function toggleMenu(on) {
    header.classList.toggle('menu-open',on)
    nav.setAttribute('aria-expanded',String(on))
    nav.setAttribute('aria-label',on?'메뉴 닫기':'메뉴 열기')
    nav.querySelector('use').setAttribute('href',on?'#close':'#fold')
  }
  function syncHeader(){
    const pastHero = hero.getBoundingClientRect().bottom <= 74
    header.classList.toggle('pinned',window.scrollY>12)
    quick.classList.toggle('shown',pastHero)
  }
  nav.addEventListener('click',()=>{toggleMenu(!header.classList.contains('menu-open'))})
  document.addEventListener('click',e=>{
    if(header.classList.contains('menu-open') && (!header.contains(e.target)||e.target.closest('a'))) toggleMenu(false)
  })
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && header.classList.contains('menu-open')){toggleMenu(false); nav.focus()}
  })
  header.addEventListener('focusout',e=>{if(e.relatedTarget && !header.contains(e.relatedTarget))toggleMenu(false)})
  window.addEventListener('scroll',syncHeader,{passive:true})
  window.addEventListener('resize',()=>{if(innerWidth>720)toggleMenu(false);syncHeader()})
  syncHeader()
  const gallery=$$('img[data-image]')
  const viewer=$('#viewer'), surface=$('.view-wrap'), img=$('#viewer-image')
  const more=$('#bigger'), less=$('#smaller'), actual=$('#actual')
  const pointers=new Map()
  // Show the mounted print immediately. Use the larger file only in the viewer.
  let enlargement=0
  let galleryIndex=0,zoom=1,x=0,y=0,origin=null,opener=null
  const clamp=(n,limit)=>Math.max(-limit,Math.min(limit,n))
  function render(){
    const w=surface.clientWidth,h=surface.clientHeight
    const iw=img.naturalWidth||1,ih=img.naturalHeight||1
    const fit=Math.min(w/iw,h/ih)
    x=clamp(x,Math.max(0,(iw*fit*zoom-w)/2))
    y=clamp(y,Math.max(0,(ih*fit*zoom-h)/2))
    img.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+zoom+')'
    surface.classList.toggle('zoomed',zoom>1)
    actual.textContent=Math.round(zoom*100)+'%'
    less.disabled=zoom<=1
    more.disabled=zoom>=3
  }
  function scaleTo(n,fx=0,fy=0){
    const target=Math.max(1,Math.min(3,n))
    x=fx-(fx-x)*target/zoom
    y=fy-(fy-y)*target/zoom
    zoom=target
    render()
  }
  function fit(){x=0;y=0;zoom=1;render()}
  function showPhoto(i){
    galleryIndex=move(i,gallery.length)
    const photo=gallery[galleryIndex]
    const request=++enlargement
    img.src=photo.src
    if(photo.dataset.full&&!photo.classList.contains('trial')){
      // Only upgrade the image still on screen at the next paint.
      requestAnimationFrame(()=>{
        if(request!==enlargement||!viewer.open)return
        const large=new Image()
        large.fetchPriority='high'
        large.src=photo.dataset.full
        large.decode().then(()=>{
          if(request===enlargement&&viewer.open)img.src=large.src
        }).catch(()=>{}) // Keep the smaller image if the network is interrupted.
      })
    }
    img.alt=photo.alt
    $('#viewerTitle').textContent=photo.closest('.enlarge').getAttribute('aria-label').replace(' 사진 크게 보기','')
    $('#viewerAlt').textContent=photo.alt
    $('#viewer-no').textContent=num(galleryIndex+1)+' / '+num(gallery.length)
    pointers.clear()
    origin=null
    fit()
  }
  gallery.forEach((photo,i)=>{
    const button=photo.closest('.enlarge')
    button.addEventListener('click',()=>{
      opener=button
      showPhoto(i)
      viewer.showModal()
      render()
    })
  })
  viewer.addEventListener('close',()=>{
    if(viewer.open)return
    enlargement++
    pointers.clear()
    origin=null
    if(opener&&!viewer.open)opener.focus({preventScroll:true})
  })
  img.addEventListener('load',render)
  window.addEventListener('resize',()=>{if(viewer.open)render()})
  $('#viewer-prev').addEventListener('click',()=>showPhoto(galleryIndex-1))
  $('#viewer-next').addEventListener('click',()=>showPhoto(galleryIndex+1))
  actual.addEventListener('click',fit)
  less.addEventListener('click',()=>scaleTo(zoom-.5))
  more.addEventListener('click',()=>scaleTo(zoom+.5))
  viewer.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return
    const actions={
      ArrowLeft:()=>showPhoto(galleryIndex-1),ArrowRight:()=>showPhoto(galleryIndex+1),
      '+':()=>scaleTo(zoom+.5),'=':()=>scaleTo(zoom+.5),'-':()=>scaleTo(zoom-.5),'0':fit,
      Home:()=>showPhoto(0),End:()=>showPhoto(gallery.length-1)
    }
    if(Object.hasOwn(actions,e.key)){e.preventDefault();actions[e.key]()}
  })
  // All gesture tracking is confined to the open photo.
  function point(e){
    const r=surface.getBoundingClientRect()
    return {x:e.clientX-r.left-r.width/2,y:e.clientY-r.top-r.height/2}
  }
  function pose(){
    const [a,b]=pointers.values()
    if(!b)return {mx:a.x,my:a.y,d:0}
    return {mx:(a.x+b.x)/2,my:(a.y+b.y)/2,d:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y))}
  }
  function start(drag=false){
    origin={...pose(),sx:x,sy:y,z:zoom,drag,multi:drag}
  }
  surface.addEventListener('pointerdown',e=>{
    if(e.button!==0||pointers.size>=2)return
    surface.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,point(e))
    start(pointers.size>1)
  })
  surface.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId)||!origin)return
    pointers.set(e.pointerId,point(e))
    const {mx,my,d}=pose()
    if(Math.hypot(mx-origin.mx,my-origin.my)>7)origin.drag=true
    if(d&&origin.d)zoom=Math.max(1,Math.min(3,origin.z*d/origin.d))
    if(zoom>1||d){
      x=mx-(origin.mx-origin.sx)*zoom/origin.z
      y=my-(origin.my-origin.sy)*zoom/origin.z
      render()
    }
  })
  function end(e){
    if(!pointers.delete(e.pointerId)||!origin)return
    if(pointers.size){start(true);return}
    const a=origin
    origin=null
    if(e.type!=='pointerup')return
    const p=point(e), dx=p.x-a.mx, dy=p.y-a.my
    if(!a.drag&&Math.hypot(dx,dy)<9)scaleTo(zoom>1?1:2,p.x,p.y)
    else if(!a.multi&&zoom===1&&a.z===1&&Math.abs(dx)>52&&Math.abs(dx)>Math.abs(dy)*1.55)showPhoto(galleryIndex+(dx<0?1:-1))
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(name,end)
  surface.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey)return
    e.preventDefault()
    const p=point(e)
    scaleTo(zoom*(e.deltaY<0?1.13:1/1.13),p.x,p.y)
  },{passive:false})


  $$('[data-open]').forEach(b=>b.addEventListener('click',()=>document.getElementById(b.dataset.open).showModal()))
  $$('[data-close]').forEach(b=>b.addEventListener('click',()=>document.getElementById(b.dataset.close).close()))
  $$('dialog').forEach(dialog=>{
    dialog.addEventListener('click',event=>{
      if(event.target!==dialog)return
      const rect=dialog.getBoundingClientRect()
      if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close()
    })
  })
  const map=$('#google-map'), frame=map.querySelector('iframe'),openMap=$('#load-map'), closeMap=$('#close-map')
  function toggleMap(open){
    if(open && !frame.hasAttribute('src'))frame.src=frame.dataset.src
    $('.map-cover').hidden=open
    map.hidden=!open
    openMap.setAttribute('aria-expanded',String(open))
    if(open)closeMap.focus({preventScroll:true})
    else openMap.focus({preventScroll:true})
  }
  openMap.addEventListener('click',()=>toggleMap(true))
  closeMap.addEventListener('click',()=>toggleMap(false))
  async function copyText(button,source,status,address,ok,fail){
    let copied=false
    try{await navigator.clipboard.writeText(address);copied=true}
    catch {
      const field=document.createElement('textarea')
      field.value=address
      field.style.cssText='position:fixed;left:-9999px;top:0'
      document.body.append(field)
      field.select()
      try{copied=document.execCommand('copy')}catch{}
      field.remove()
      button.focus({preventScroll:true})
    }
    if(!copied){
      const r=document.createRange();r.selectNodeContents(source)
      const sel=window.getSelection();sel.removeAllRanges();sel.addRange(r)
    }
    status.textContent=copied?ok:fail
  }
  $('#copy-address').addEventListener('click',e=>copyText(e.currentTarget,$('address'),$('#copy-status'),
    '경상남도 사천시 사천읍 진삼로 1477-47, 2층','주소를 복사했습니다.','선택된 주소를 직접 복사해 주세요.'))
  const example=$('#request-example'), inquiry=$('.inquiry')
  inquiry.addEventListener('click',()=>{
    example.hidden=!example.hidden
    inquiry.setAttribute('aria-expanded',String(!example.hidden))
    inquiry.firstChild.textContent=example.hidden?'문의 예시':'예시 닫기'
    inquiry.querySelector('span').textContent=example.hidden?'+':'−'
    if(!example.hidden&&example.getBoundingClientRect().bottom>innerHeight-70){
      inquiry.closest('.group').scrollIntoView({block:'start'})
    }
  })
  $('#copy-request').addEventListener('click',e=>copyText(e.currentTarget,$('#inquiry-text'),$('#request-status'),
    $('#inquiry-text').textContent,'문장을 복사했습니다. 예약은 매장과 직접 확정해 주세요.','선택된 문장을 복사해 매장에 직접 문의해 주세요.'))
  const mobile=matchMedia('(max-width:720px)')
  const still=matchMedia('(prefers-reduced-motion: reduce)')
  const choices=$$('.room-choice button')
  const strip=$('.seating')
  let frameDue=false
  function select(index){
    choices.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===index)))
  }
  function chooseSeat(btn){
    const i=choices.indexOf(btn)
    if(i<0)return
    const target=strip.children[i]
    const dest=i===0 ? 0 : i===choices.length-1 ? strip.scrollWidth-strip.clientWidth :
      target.offsetLeft+(target.clientWidth-strip.clientWidth)/2
    select(i)
    // Direct picks must settle before the next press. Touch scrolling still snaps.
    strip.scrollTo({left:dest,behavior:'instant'})
  }
  strip.addEventListener('scroll',()=>{
    if(!mobile.matches||frameDue)return
    frameDue=true
    requestAnimationFrame(()=>{
      const middle=strip.scrollLeft+strip.clientWidth/2
      const dif=Array.from(strip.children).map(el=>Math.abs(el.offsetLeft+el.clientWidth/2-middle))
      select(dif.indexOf(Math.min(...dif)))
      frameDue=false
    })
  },{passive:true})
  choices.forEach((btn,i)=>{
    btn.addEventListener('click',()=>chooseSeat(btn))
    btn.addEventListener('keydown',e=>{
      const idx={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:choices.length-1}[e.key]
      if(idx===undefined)return
      e.preventDefault()
      const node=choices[move(idx,choices.length)]
      chooseSeat(node)
      node.focus({preventScroll:true})
    })
  })
  window.addEventListener('resize',()=>{
    if(mobile.matches)chooseSeat(choices.find(b=>b.getAttribute('aria-pressed')==='true'))
    else strip.scrollLeft=0
  })
  const wall=$('.wall')
  let motion=false
  function light(){
    if(motion)return
    motion=true
    requestAnimationFrame(()=>{
      motion=false
      const top=hero.getBoundingClientRect().top
      if(!still.matches&&top>-hero.offsetHeight)wall.style.setProperty('--drift',(top*-.072).toFixed(1)+'px')
      if(still.matches)wall.style.removeProperty('--drift')
    })
  }
  window.addEventListener('scroll',light,{passive:true})
  still.addEventListener('change',light)
  light()


  document.addEventListener('view-spot',event=>{
    const key=event.detail
    if((key==='detail'||key==='outside')&&!map.hidden)toggleMap(false)
    const choice=choices.find(b=>b.dataset.pick===key)
    if(choice && mobile.matches)chooseSeat(choice)
    const spot=gallery.find(n=>n.dataset.image===key)?.closest('.print')
    spot?.scrollIntoView({block:'center'})
    spot?.querySelector('.enlarge')?.focus({preventScroll:true})
  })
})()
