// Client of @cc/dsh-phone. The settings launcher and the footer are separate DSH slots.
window.__ModuleLoader__.load({
  id: '@cc/dsh-phone',
  factory(require) {
    const { createElement: h, useEffect, useRef, useState } = require('react')
    const { createPortal } = require('react-dom')
    const css = `
.dshPhoneIcon{flex:none;display:inline-flex;align-items:center;justify-content:center;background:none;border:0;border-radius:var(--dsw-radius-sm,7px);color:var(--dsw-alias-label-secondary,#61666b);width:28px;height:28px;margin:0 2px;padding:0;cursor:pointer}
.dshPhoneIcon:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg-hover,#8882)}
.dshPhoneDialog{--fg:var(--dsw-alias-label-primary,#0f1115);--muted:var(--dsw-alias-label-secondary,#61666b);--bg:var(--dsw-alias-bg-base,#fff);--line:color-mix(in srgb,var(--fg) 14%,transparent);box-sizing:border-box;position:fixed;inset:0;width:min(388px,calc(100vw - 24px));max-height:calc(100dvh - 32px);overflow:auto;margin:auto;padding:20px 22px 22px;border:1px solid var(--line);border-radius:16px;background:var(--bg);color:var(--fg);font:inherit;font-size:14px;line-height:1.45;box-shadow:0 16px 54px #0002}
.dshPhoneDialog::backdrop{background:#080b124d}.dshPhoneDialog *{box-sizing:border-box}.dshPhoneDialog header,.dshPhoneDialog footer,.dshPhoneRow{display:flex;align-items:center;gap:8px}.dshPhoneDialog header{margin-bottom:13px}.dshPhoneDialog h2{flex:1;font-size:18px;font-weight:600;line-height:1.4;margin:0}.dshPhoneDialog p{margin:12px 0;color:var(--muted);overflow-wrap:anywhere}.dshPhoneRow{font-size:13px;color:var(--muted);flex-wrap:wrap}.dshPhoneRow b{font-weight:550;color:var(--fg);overflow-wrap:anywhere}.dshPhoneDialog footer{justify-content:flex-end;margin-top:18px;flex-wrap:wrap}
.dshPhoneDialog button,.dshPhoneDialog input{font:inherit;color:inherit;background:transparent;border:1px solid var(--line);border-radius:9px;padding:8px 14px;cursor:pointer}.dshPhoneDialog button:hover{background:#8882}.dshPhoneDialog button.primary{background:var(--fg);color:var(--bg);font-weight:550}.dshPhoneDialog button:disabled{opacity:.45;cursor:default}.dshPhoneDialog button.dismiss{margin-left:auto;line-height:1;border:0;padding:7px;display:grid;place-items:center}.dshPhoneDialog button.danger,.dshPhoneDialog [role=alert]{color:var(--dsw-alias-label-danger,#c6373b)}
.dshPhoneDialog input{cursor:text;display:block;width:100%;margin-top:7px;letter-spacing:.2em;text-transform:uppercase;font:500 19px/1.5 monospace;background:var(--bg)}.dshPhoneDialog :focus-visible,.dshPhoneIcon:focus-visible{outline:2px solid currentColor;outline-offset:2px}.dshPhoneDialog img{display:block;width:min(244px,100%);height:auto;margin:12px auto;border-radius:10px;image-rendering:pixelated}.dshPhoneDialog small{display:block;text-align:center;color:var(--muted);font-size:12px;font-variant-numeric:tabular-nums}.dshPhoneDialog form{margin-top:16px}
`
    const icon = close => h('svg', { viewBox:'0 0 24 24', width:18, height:18, fill:'none', stroke:'currentColor',
      strokeWidth:1.75, strokeLinecap:'round', strokeLinejoin:'round', 'aria-hidden':true },
      close ? h('path',{d:'M6 6l12 12M6 18L18 6'}) : [h('rect',{key:0,x:5,y:2,width:14,height:20,rx:3}),h('path',{key:1,d:'M11 18.5h2'})])
    async function request(action, more = {}) {
      const res = await fetch('/api/phone-control', { method:'POST', cache:'no-store', credentials:'same-origin', redirect:'error',
        headers:{'content-type':'application/json','x-dsh-phone':'desktop'}, body:JSON.stringify({action,...more}),
        signal: AbortSignal.timeout(12000) })
      const state = await res.json()
      if (!res.ok) throw Error(state.error || 'Откройте харнесс на этом ПК. Управление телефоном доступно только здесь.')
      return state
    }
    function Panel({ close }) {
      const dialog=useRef(null), pending=useRef(false), alive=useRef(true), ticket=useRef(), pin=useRef(null)
      const [state,setState]=useState(null), [busy,setBusy]=useState(false), [error,setError]=useState('')
      const [qr,setQr]=useState(''), [code,setCode]=useState(''), [ask,setAsk]=useState(false)
      async function act(action) {
        if (pending.current && (action==='status' || pending.current!=='status')) return
        pending.current=action
        if (action !== 'status') {setBusy(true);setError('')}
        try {
          const result=await request(action,{ id:ticket.current, ...(action==='confirm' ? { code } : {}) })
          if (!alive.current) {
            if (action==='invite' && result.id) request('cancel',{id:result.id}).catch(()=>{})
            return
          }
          if (pending.current!==action) return
          if (action==='invite') { ticket.current=result.id; setQr(result.image);setCode('') }
          if (!result.id || result.id!==ticket.current || result.paired) {
            ticket.current=undefined;setQr('');setCode('')
          }
          setState(result)
          if (action!=='status') setAsk(false)
        } catch(e) {
          if (!alive.current || pending.current!==action) return
          if (action==='confirm') {setQr('');setCode('')}
          setError(e.name==='Error' ? e.message : 'Нет связи с харнессом. Повторите попытку.')
        } finally {if(pending.current===action){pending.current=false; if (alive.current) setBusy(false)}}
      }
      useEffect(()=>{
        alive.current=true
        const node=dialog.current
        node.showModal()
        act('status')
        const timer=setInterval(()=>{if (!document.hidden) act('status')},1000)
        return ()=>{
          alive.current=false; clearInterval(timer); node.close()
          if (ticket.current) request('cancel',{id:ticket.current}).catch(()=>{})
        }
      },[])
      useEffect(()=>{ if (state?.claimed) pin.current?.focus() },[state?.claimed])
      const btn=(title,fn,style='',disabled=false)=>h('button',{type:'button',onClick:fn,className:style,disabled:busy||disabled},title)
      const paired=state?.paired, active=qr && state?.id===ticket.current && !paired
      const status=paired && state?.chat?'Чат открыт':paired?'Телефон привязан':active?(state.claimed?'Телефон найден':'Ждём телефон'):'Нет привязки'
      return h('dialog',{className:'dshPhoneDialog',ref:dialog,'aria-labelledby':'dshPhoneTitle',onCancel:e=>{e.preventDefault();close()},onClick:e=>{if(e.target===dialog.current) {
        const r=e.target.getBoundingClientRect(); if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) close()
      }}},
        h('header',null,icon(false),h('h2',{id:'dshPhoneTitle'},'Телефон'),h('button',{className:'dismiss',type:'button','aria-label':'Закрыть',onClick:close},icon(true))),
        state && h('div',{className:'dshPhoneRow'},h('b',null,state.name||'Этот ПК'),h('span',{'aria-live':'polite'},status)),
        state?.problem && h('p',null,state.problem),
        !state && !error && h('p',null,'Проверяем подключение…'),
        state && !paired && !active && h('p',null,'Включите Tailscale на телефоне и ПК. В приложении DeepSeek Harness выберите «Добавить ПК» и откройте камеру.'),
        active && !state.claimed && h('img',{src:qr,alt:'QR-код для привязки этого ПК'}),
        active && h('small',null,'Срок действия: '+state.remaining+' с'),
        active && h('form',{onSubmit:e=>{e.preventDefault();if(!busy&&state.claimed&&code.length===8)act('confirm')}},
          h('label',null,'Код с телефона',h('input',{ref:pin,value:code,placeholder:'8 символов',autoComplete:'off',spellCheck:false,maxLength:8,
            onChange:e=>setCode(e.target.value.toUpperCase().replace(/[^A-F0-9]/g,''))})),
          state.claimed && h('p',null,'Телефон получит полный доступ к харнессу на этом ПК.'),
          h('footer',null,btn('Новый QR-код',()=>act('invite')),h('button',{type:'submit',className:'primary',disabled:busy||!state.claimed||code.length!==8},'Подключить'))),
        paired && h('p',null,ask?'Соединение прервётся. Для нового входа понадобится QR-код.':state.chat?'Телефон подключён через Tailscale.':'Выберите этот ПК в приложении на телефоне.'),
        error && h('p',{role:'alert'},error),
        !active && h('footer',null,paired ? ask ? [h('button',{key:0,onClick:()=>setAsk(false)},'Отмена'),h('button',{key:1,className:'danger',disabled:busy,onClick:()=>act('revoke')},'Отозвать доступ')] : btn('Отозвать доступ',()=>setAsk(true),'danger') :
          state ? btn(busy?'Готовим код…':'Показать QR-код',()=>act('invite'),'primary') : error ? btn('Повторить',()=>act('status')) : null))
    }
    function Phone({wide}) {
      const [target,setTarget]=useState(null),[open,setOpen]=useState(false)
      useEffect(()=>{
        if (wide === false) {setTarget(null);return}
        const mount=document.createElement('span')
        mount.style.display='contents'
        mount.dataset.dshPhoneSeat=''
        const find=()=>{
          const launcher=document.querySelector('[data-slot="sidebar.settings"] [data-slot="settings.launcher"]')
          if (!launcher) {mount.remove();setTarget(null);return}
          if (launcher.nextSibling!==mount) launcher.after(mount)
          setTarget(mount)
        }
        find()
        const observer=new MutationObserver(find)
        const seat=document.querySelector('[data-slot="sidebar"]')
        observer.observe(seat||document.body,{childList:true,subtree:true})
        return ()=>{observer.disconnect();mount.remove()}
      },[wide])
      if (location.hostname!=='127.0.0.1' || /;? *wv[);]/.test(navigator.userAgent)) return null
      const button = h(require('react').Fragment,null,
        h('button',{className:'dshPhoneIcon',type:'button','aria-label':'Телефон',title:'Телефон',onClick:()=>setOpen(true)},icon(false)),
        open && createPortal(h(Panel,{close:()=>setOpen(false)}),document.body))
      return wide !== false && target ? createPortal(button,target) : button
    }
    return { inject:['slots'], apply(ctx) {
      ctx.effect(()=>{
        const sheet=document.createElement('style'); sheet.textContent=css; document.head.append(sheet)
        return ()=>sheet.remove()
      })
      ctx.slots.inject('sidebar.footer.action',()=>ctx.slots.register({name:'sidebar.footer.action',id:'cc-phone',order:10,label:()=>'Телефон'},Phone))
    }}
  }
})
