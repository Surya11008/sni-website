import{r as e}from"./rolldown-runtime-XKyaHtl9.js";import{En as t,G as n,Jn as r,Vt as i,Zt as a,in as o,ln as s,mt as c,nn as l,on as u,ut as d,vn as f}from"./icons-vendor-C8Hc1JCu.js";import"./NotionCover-VR36vZ8U.js";import"./WATVSubNav-BnMuaBeA.js";import{t as p}from"./react-vendor-B08Omko7.js";import"./googleDriveUpload-BujtDa-C.js";import{_ as m,p as h}from"./index-xxX62YYe.js";import{n as g}from"./RichTextEditor-DF14lTn9.js";var _=e(r(),1);function v(e){return typeof e==`string`?e.replace(/[\uFFFC\uFFFD\uFFF0-\uFFFF]/g,``).replace(/<p>\s*(?:&nbsp;|<br\s*\/?>)?\s*<\/p>/gi,``).replace(/(?:<p>\s*<\/p>){2,}/gi,`<p></p>`):e||``}function y(e){if(!e||typeof e!=`string`)return;let t=e.replace(/&quot;|&#34;|&#x22;|&apos;|&#39;/gi,``).trim().replace(/['"]/g,``);if(!t||!/^[a-zA-Z0-9\s-]+$/.test(t)||t===`Inter`||t===`sans-serif`||t===`inherit`)return;let n=`google-font-${t.toLowerCase().replace(/[^a-z0-9]+/g,`-`)}`;if(!document.getElementById(n))try{let e=document.createElement(`link`);e.id=n,e.rel=`stylesheet`,e.href=`https://fonts.googleapis.com/css2?family=${encodeURIComponent(t)}:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,400;1,700&display=swap`,document.head.appendChild(e)}catch(e){console.warn(`Failed to dynamically inject Google Font "${t}":`,e)}}var b=p();function x(e=``){if(!e)return{type:`unknown`,url:``};let t=e.trim(),n=t.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);if(n)return{type:`youtube`,embedUrl:`https://www.youtube-nocookie.com/embed/${n[1]}`,id:n[1],isShort:/youtube\.com\/shorts\//.test(t),rawUrl:t,thumbnail:`https://img.youtube.com/vi/${n[1]}/hqdefault.jpg`};let r=t.match(/vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/([^/]*)\/videos\/|album\/(\d+)\/video\/|video\/|)(\d+)/);if(r)return{type:`vimeo`,embedUrl:`https://player.vimeo.com/video/${r[3]}`,id:r[3],rawUrl:t};if(t.startsWith(`data:image/`)||/\.(png|jpe?g|gif|webp|svg|bmp|avif)(\?.*)?$/i.test(t))return{type:`image`,embedUrl:t,rawUrl:t};if(t.startsWith(`data:video/`)||/[?&]sni_type=video\b/i.test(t)||/\.(mp4|webm|ogg|mov|m4v|mkv|avi)(\?.*)?$/i.test(t)){let e=t.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);return e?{type:`pdf`,embedUrl:`https://drive.google.com/file/d/${e[1]}/preview`,rawUrl:t}:{type:`video-file`,embedUrl:t,rawUrl:t}}if(t.includes(`open.spotify.com/`))return{type:`spotify`,embedUrl:`https://open.spotify.com/embed/${t.split(`open.spotify.com/`)[1]}`};if(t.includes(`drive.google.com/file/d/`)){let e=t.match(/file\/d\/([a-zA-Z0-9_-]+)/)?.[1];if(e)return/[?&]sni_type=audio\b/i.test(t)?{type:`audio`,embedUrl:`https://drive.google.com/uc?export=download&id=${e}`,rawUrl:t}:{type:`pdf`,embedUrl:`https://drive.google.com/file/d/${e}/preview`,rawUrl:t}}return t.includes(`docs.google.com/`)?{type:`google-doc`,embedUrl:t.replace(/\/edit.*$/,`/preview`),rawUrl:t}:t.startsWith(`data:audio/`)||/\.(mp3|wav|ogg|m4a|aac|flac|opus|wma)(\?.*)?$/i.test(t)?{type:`audio`,embedUrl:t}:t.startsWith(`data:application/pdf`)||/\.pdf(\?.*)?$/i.test(t)?{type:`pdf`,embedUrl:t,rawUrl:t}:{type:`webpage`,embedUrl:t.startsWith(`http`)?t:`https://${t}`,rawUrl:t}}function S({url:e=``,title:t=`Embedded Content`,height:r=450,aspectRatio:s=``,customWidth:f=``,align:p=`center`,allowFullscreen:m=!0,className:h=``}){let[g,v]=(0,_.useState)(!1),[y,S]=(0,_.useState)(0),[C,w]=(0,_.useState)({url:``,ratio:``}),T=(0,_.useRef)(null),E=e?`sni_embed_h_${e.slice(0,120)}`:``,D=e?`sni_embed_w_${e.slice(0,120)}`:``,[O,k]=(0,_.useState)(()=>{try{if(!E||typeof window>`u`)return null;let e=Number(window.localStorage.getItem(E));return Number.isFinite(e)&&e>=200?e:null}catch{return null}}),[A,j]=(0,_.useState)(()=>{try{if(!D||typeof window>`u`)return null;let e=Number(window.localStorage.getItem(D));return Number.isFinite(e)&&e>=240?e:null}catch{return null}}),[M,N]=(0,_.useState)(null),P=M!==null,F=O||r,I=e=>t=>{t.preventDefault(),t.stopPropagation();let n=t.clientX,r=t.clientY,i=T.current?.getBoundingClientRect(),a=A||Math.round(i?.width||720),o=F;N(e);let s=t=>{if(e===`v`||e===`both`){let e=t.clientY-r,n=Math.max(200,Math.round(o+e));k(n);try{E&&window.localStorage.setItem(E,String(n))}catch{}}if(e===`h`||e===`both`){let e=t.clientX-n,r=Math.max(240,Math.round(a+e*2));j(r);try{D&&window.localStorage.setItem(D,String(r))}catch{}}},c=()=>{N(null),window.removeEventListener(`pointermove`,s),window.removeEventListener(`pointerup`,c),window.removeEventListener(`pointercancel`,c)};window.addEventListener(`pointermove`,s),window.addEventListener(`pointerup`,c),window.addEventListener(`pointercancel`,c)},L=()=>{k(null),j(null);try{E&&window.localStorage.removeItem(E),D&&window.localStorage.removeItem(D)}catch{}},R=f?{width:f,maxWidth:`100%`}:void 0,z=g?void 0:A?{width:`${A}px`,maxWidth:`none`,position:`relative`,left:`50%`,transform:`translateX(-50%)`}:R,B=()=>(0,b.jsxs)(b.Fragment,{children:[(0,b.jsx)(`div`,{onPointerDown:I(`h`),role:`separator`,"aria-orientation":`vertical`,title:`Drag right/left to resize width (unlimited)`,className:`group absolute top-0 right-0 bottom-4 w-3.5 bg-transparent hover:bg-amber-400/20 flex items-center justify-center cursor-ew-resize select-none touch-none transition z-20`,children:(0,b.jsx)(`span`,{className:`h-14 w-1 rounded-full bg-slate-300/80 group-hover:bg-[#C59B27] transition`})}),(0,b.jsxs)(`div`,{className:`relative flex items-center w-full h-5 bg-slate-100 border-t border-slate-200 select-none`,children:[(0,b.jsxs)(`div`,{onPointerDown:I(`v`),role:`separator`,"aria-orientation":`horizontal`,title:`Drag down/up to resize height (unlimited)`,className:`group flex-1 h-full hover:bg-amber-50 flex items-center justify-center cursor-ns-resize touch-none transition`,children:[(0,b.jsx)(`span`,{className:`w-14 h-1 rounded-full bg-slate-300 group-hover:bg-[#C59B27] transition`}),(P||O||A)&&(0,b.jsxs)(`button`,{type:`button`,onPointerDown:e=>e.stopPropagation(),onClick:L,title:`Click to reset embed size`,className:`ml-2 px-1.5 py-0.5 rounded bg-white/90 border border-slate-200 text-[10px] font-bold text-[#0F294A] tabular-nums hover:border-[#C59B27] cursor-pointer`,children:[A?`${A}w`:`100%`,` × `,F,`h`,!P&&` · reset`]})]}),(0,b.jsx)(`div`,{onPointerDown:I(`both`),role:`separator`,"aria-label":`Drag corner to resize width and height`,title:`Drag corner to resize both width & height`,className:`group w-7 h-full flex items-center justify-center cursor-nwse-resize touch-none hover:bg-amber-100 border-l border-slate-200 transition shrink-0`,children:(0,b.jsx)(`span`,{className:`w-2.5 h-2.5 border-r-2 border-b-2 border-slate-400 group-hover:border-[#C59B27] rounded-br-[2px]`})})]})]}),V=C.url===e?C.ratio:``,H=p===`left`?`mr-auto ml-0`:p===`right`?`ml-auto mr-0`:`mx-auto`,U=e?x(e):{type:`unknown`,url:``};if((0,_.useEffect)(()=>{if(!e||s||U.type!==`youtube`&&U.type!==`vimeo`)return;let t=new AbortController;return fetch(`https://noembed.com/embed?url=${encodeURIComponent(U.rawUrl||e)}`,{signal:t.signal}).then(e=>e.ok?e.json():null).then(t=>{t?.width&&t?.height&&Number(t.width)>0&&Number(t.height)>0&&w({url:e,ratio:`${Number(t.width)} / ${Number(t.height)}`})}).catch(()=>{}),()=>t.abort()},[e,s,U.type,U.rawUrl]),!e)return null;if(U.type===`image`)return(0,b.jsx)(`figure`,{style:R,className:`my-5 ${f?`max-w-full`:`w-fit max-w-full`} ${H} rounded-xl overflow-hidden border border-slate-200/80 ${h}`,children:(0,b.jsx)(`img`,{src:U.embedUrl,alt:t||`Embedded Image`,className:`${f?`w-full`:`w-auto`} max-w-full h-auto block mx-auto`,loading:`lazy`})});if(U.type===`video-file`)return(0,b.jsx)(`div`,{style:R,className:`my-5 ${f?`max-w-full`:`w-fit max-w-full`} ${H} rounded-2xl overflow-hidden border border-slate-200/90 bg-black shadow-md ${h}`,children:(0,b.jsx)(`video`,{src:U.embedUrl,controls:!0,playsInline:!0,className:`${f?`w-full`:`w-auto`} max-w-full max-h-[85vh] h-auto block mx-auto`})});if(U.type===`youtube`||U.type===`vimeo`){let e=s||V||(U.isShort?`9 / 16`:`16 / 9`),n=(()=>{let t=e.split(`/`).map(e=>parseFloat(e.trim()));return t.length===2&&t[0]>0&&t[1]>t[0]})();return(0,b.jsx)(`div`,{style:R,className:`my-5 rounded-2xl overflow-hidden border border-slate-200/90 bg-black shadow-md ${H} ${f?`max-w-full`:n?`max-w-[400px] w-full`:`w-full`} ${h}`,children:(0,b.jsx)(`div`,{className:`w-full`,style:{aspectRatio:e},children:(0,b.jsx)(`iframe`,{src:U.embedUrl,title:t,allow:`accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture`,allowFullScreen:!0,className:`w-full h-full block border-0`},y)})})}return U.type===`audio`?(0,b.jsxs)(`div`,{style:R,className:`my-4 p-4 rounded-2xl bg-gradient-to-r from-[#071B3B] to-[#0F294A] text-white border border-[#1A3860] shadow-md space-y-2.5 ${H} ${h}`,children:[(0,b.jsxs)(`div`,{className:`flex items-center justify-between`,children:[(0,b.jsxs)(`div`,{className:`flex items-center gap-2`,children:[(0,b.jsx)(`div`,{className:`w-7 h-7 rounded-lg bg-amber-400/20 text-[#F4B942] flex items-center justify-center`,children:(0,b.jsx)(o,{className:`w-3.5 h-3.5`})}),(0,b.jsxs)(`div`,{children:[(0,b.jsx)(`h4`,{className:`text-xs font-bold`,children:t||`Audio Player`}),(0,b.jsx)(`p`,{className:`text-[10px] text-slate-300`,children:`Attached audio playback`})]})]}),(0,b.jsx)(`a`,{href:e,download:!0,className:`p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition`,title:`Download Audio`,children:(0,b.jsx)(u,{className:`w-3.5 h-3.5`})})]}),(0,b.jsx)(`audio`,{controls:!0,className:`w-full h-9 rounded-lg outline-none`,src:U.embedUrl,preload:`metadata`,children:`Your browser does not support the audio element.`})]}):U.type===`spotify`?(0,b.jsx)(`div`,{style:R,className:`my-4 rounded-2xl overflow-hidden shadow-md border border-slate-200 ${H} ${h}`,children:(0,b.jsx)(`iframe`,{src:U.embedUrl,width:`100%`,height:`152`,frameBorder:`0`,allow:`autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture`,loading:`lazy`,className:`w-full`})}):U.type===`pdf`||U.type===`google-doc`?(0,b.jsxs)(`div`,{ref:T,style:z,className:`relative my-4 rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-md ${A?``:H} ${g?`fixed inset-4 z-50 flex flex-col`:``} ${h}`,children:[(0,b.jsxs)(`div`,{className:`px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between text-xs`,children:[(0,b.jsxs)(`div`,{className:`flex items-center gap-2 text-slate-700 font-bold`,children:[(0,b.jsx)(a,{className:`w-4 h-4 text-rose-500`}),(0,b.jsx)(`span`,{className:`truncate max-w-xs sm:max-w-md`,children:t||`Document Preview`})]}),(0,b.jsxs)(`div`,{className:`flex items-center gap-1.5`,children:[(0,b.jsx)(`button`,{type:`button`,onClick:()=>S(e=>e+1),className:`p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 transition`,title:`Reload frame`,children:(0,b.jsx)(n,{className:`w-3.5 h-3.5`})}),m&&(0,b.jsx)(`button`,{type:`button`,onClick:()=>v(!g),className:`p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 transition`,title:g?`Exit Fullscreen`:`Fullscreen`,children:g?(0,b.jsx)(d,{className:`w-3.5 h-3.5`}):(0,b.jsx)(c,{className:`w-3.5 h-3.5`})}),(0,b.jsx)(`a`,{href:U.rawUrl||e,target:`_blank`,rel:`noopener noreferrer`,className:`p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-slate-200/60 transition`,title:`Open document in new tab`,children:(0,b.jsx)(l,{className:`w-3.5 h-3.5`})})]})]}),(0,b.jsx)(`div`,{className:`w-full ${g?`flex-1`:``}`,style:{height:g?`100%`:`${F}px`},children:(0,b.jsx)(`iframe`,{src:U.embedUrl,title:t,className:`w-full h-full border-0`,style:P?{pointerEvents:`none`}:void 0,allowFullScreen:!0},y)}),!g&&B()]}):(0,b.jsxs)(`div`,{ref:T,style:z,className:`relative my-4 rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-md ${A?``:H} ${g?`fixed inset-4 z-50 flex flex-col`:``} ${h}`,children:[(0,b.jsxs)(`div`,{className:`px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between text-xs`,children:[(0,b.jsxs)(`div`,{className:`flex items-center gap-2 text-slate-700 font-bold truncate`,children:[(0,b.jsx)(i,{className:`w-4 h-4 text-blue-600 shrink-0`}),(0,b.jsx)(`span`,{className:`truncate max-w-xs sm:max-w-md`,children:t||e}),(0,b.jsx)(`span`,{className:`text-[10px] font-black px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200 hidden sm:inline`,children:`Interactive Embed`})]}),(0,b.jsxs)(`div`,{className:`flex items-center gap-1.5 shrink-0`,children:[(0,b.jsx)(`button`,{type:`button`,onClick:()=>S(e=>e+1),className:`p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 transition`,title:`Reload frame`,children:(0,b.jsx)(n,{className:`w-3.5 h-3.5`})}),m&&(0,b.jsx)(`button`,{type:`button`,onClick:()=>v(!g),className:`p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 transition`,title:g?`Exit Fullscreen`:`Fullscreen`,children:g?(0,b.jsx)(d,{className:`w-3.5 h-3.5`}):(0,b.jsx)(c,{className:`w-3.5 h-3.5`})}),(0,b.jsx)(`a`,{href:e,target:`_blank`,rel:`noopener noreferrer`,className:`p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-slate-200/60 transition`,title:`Open in new tab`,children:(0,b.jsx)(l,{className:`w-3.5 h-3.5`})})]})]}),(0,b.jsx)(`div`,{className:`w-full ${g?`flex-1`:``}`,style:g?{height:`100%`}:O?{height:`${O}px`}:s?{aspectRatio:s}:{height:`${F}px`},children:(0,b.jsx)(`iframe`,{src:U.embedUrl,title:t,className:`w-full h-full border-0`,style:P?{pointerEvents:`none`}:void 0,sandbox:`allow-scripts allow-same-origin allow-forms allow-popups allow-presentation`,allowFullScreen:!0},y)}),!g&&B()]})}function C({url:e=``,title:n=``,description:r=``,imageUrl:a=``,className:o=``}){let[c,u]=(0,_.useState)(!1);if(!e)return null;let d=``;try{d=new URL(e.startsWith(`http`)?e:`https://${e}`).hostname.replace(/^www\./,``)}catch{d=e}let f=`https://www.google.com/s2/favicons?domain=${d}&sz=32`,p=n||d,m=r||e;return(0,b.jsx)(`a`,{href:e.startsWith(`http`)?e:`https://${e}`,target:`_blank`,rel:`noopener noreferrer`,className:`group my-3 block rounded-xl border border-slate-200/90 bg-white hover:bg-slate-50/80 transition-all shadow-xs hover:shadow-md overflow-hidden text-left no-underline ${o}`,onClick:e=>e.stopPropagation(),children:(0,b.jsxs)(`div`,{className:`flex flex-col sm:flex-row items-stretch justify-between`,children:[(0,b.jsxs)(`div`,{className:`p-4 sm:p-5 flex-1 flex flex-col justify-between min-w-0`,children:[(0,b.jsxs)(`div`,{className:`space-y-1.5`,children:[(0,b.jsxs)(`div`,{className:`flex items-center gap-2`,children:[(0,b.jsx)(`img`,{src:f,alt:``,className:`w-4 h-4 rounded-xs shrink-0 object-contain`,onError:e=>{e.target.style.display=`none`}}),(0,b.jsx)(`span`,{className:`text-xs font-bold text-slate-500 uppercase tracking-wider truncate`,children:d})]}),(0,b.jsx)(`h4`,{className:`text-sm sm:text-base font-bold text-slate-900 group-hover:text-amber-600 transition-colors line-clamp-1`,children:p}),(0,b.jsx)(`p`,{className:`text-xs text-slate-500 line-clamp-2 leading-relaxed`,children:m})]}),(0,b.jsxs)(`div`,{className:`flex items-center justify-between gap-2 pt-3 mt-2 border-t border-slate-100 text-[11px] text-slate-400`,children:[(0,b.jsxs)(`div`,{className:`flex items-center gap-1.5 truncate min-w-0`,children:[(0,b.jsx)(i,{className:`w-3 h-3 text-slate-400 shrink-0`}),(0,b.jsx)(`span`,{className:`truncate max-w-xs`,children:e})]}),(0,b.jsxs)(`div`,{className:`flex items-center gap-1 shrink-0`,children:[(0,b.jsx)(`button`,{type:`button`,onClick:t=>{t.preventDefault(),t.stopPropagation(),navigator.clipboard.writeText(e),u(!0),setTimeout(()=>u(!1),2e3)},className:`p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition`,title:`Copy link`,children:c?(0,b.jsx)(t,{className:`w-3.5 h-3.5 text-emerald-600`}):(0,b.jsx)(s,{className:`w-3.5 h-3.5`})}),(0,b.jsx)(`span`,{className:`p-1 text-slate-400 group-hover:text-amber-600 transition`,children:(0,b.jsx)(l,{className:`w-3.5 h-3.5`})})]})]})]}),a&&(0,b.jsx)(`div`,{className:`sm:w-48 md:w-56 bg-slate-100 shrink-0 border-t sm:border-t-0 sm:border-l border-slate-100 overflow-hidden relative`,children:(0,b.jsx)(`img`,{src:a,alt:``,className:`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 min-h-[100px]`,onError:e=>{e.target.parentElement.style.display=`none`}})})]})})}function w({pageTitle:e=`Notes`,onCreate:t}){return(0,b.jsxs)(`div`,{className:`flex h-full min-h-[380px] flex-col items-center justify-center space-y-4 py-16 px-4 text-center bg-white rounded-3xl border border-slate-200/80 shadow-xs`,children:[(0,b.jsx)(`div`,{className:`w-28 h-28 rounded-3xl bg-amber-50/80 border-2 border-amber-200/60 flex items-center justify-center text-5xl shadow-sm animate-in zoom-in-95 duration-200`,children:`📝`}),(0,b.jsxs)(`div`,{className:`space-y-1`,children:[(0,b.jsxs)(`h2`,{className:`text-xl font-extrabold text-slate-800`,children:[`Welcome to `,e]}),(0,b.jsx)(`p`,{className:`text-xs text-slate-500 max-w-sm mx-auto`,children:t?`No notes or articles in this section yet. Click below to start writing your sacred message or note.`:`No notes or articles in this section yet. Please check back later for updates.`})]}),t&&(0,b.jsxs)(`button`,{type:`button`,onClick:t,className:`inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#071B3B] hover:bg-[#0F294A] text-[#F4B942] font-bold text-xs uppercase tracking-wider transition shadow-md cursor-pointer hover:scale-105 active:scale-95 duration-150`,children:[(0,b.jsx)(f,{className:`h-4 w-4 text-[#F4B942]`}),(0,b.jsx)(`span`,{children:`Create a note`})]})]})}function T({content:e=``,isTelugu:t=!1,className:n=``,fontFamily:r=``,contentFontFamily:i=``}){let a=i||r||``,o=`rich-renderer-${(0,_.useId)().replace(/[^a-zA-Z0-9_-]/g,``)}`;if((0,_.useEffect)(()=>{a&&y(a)},[a]),(0,_.useEffect)(()=>{if(!e||typeof document>`u`)return;let t=new Set,n=/data-sni-font=["']([^"']+)["']/gi,r;for(;(r=n.exec(e))!==null;)r[1]&&t.add(r[1].trim());let i=/font-family\s*:\s*([^;}"']+)/gi;for(;(r=i.exec(e))!==null;){let e=(r[1]||``).replace(/&quot;|&#34;|&#x22;|&apos;|&#39;/gi,``).split(`,`)[0].replace(/['"]/g,``).trim();e&&/^[a-zA-Z0-9\s-]+$/.test(e)&&t.add(e)}t.forEach(e=>{let t=e.toLowerCase(),n=h.find(e=>e.cssFamily.toLowerCase()===t||e.name.toLowerCase()===t);n&&n.google?m(n):y(e)})},[e]),!e)return null;let s=v(e);if(!s)return null;let c=a?{fontFamily:`'${a}', sans-serif`}:void 0;if(/<[a-z][\s\S]*>/i.test(s)){let e=[];try{let t=new DOMParser().parseFromString(s,`text/html`),n=[],r=e=>{e.childNodes.forEach(e=>{e.nodeType===3?n.push(e):e.nodeType===1&&![`A`,`SCRIPT`,`STYLE`,`CODE`,`PRE`].includes(e.tagName)&&r(e)})};r(t.body),n.forEach(e=>{let n=e.data||``,r=/(https?:\/\/[^\s<>"']+)/gi;if(!r.test(n))return;r.lastIndex=0;let i=t.createDocumentFragment(),a=0,o;for(;(o=r.exec(n))!==null;){o.index>a&&i.appendChild(t.createTextNode(n.slice(a,o.index)));let e=o[0].replace(/[.,!?;:)]+$/,``),r=o[0].slice(e.length),s=t.createElement(`a`);s.setAttribute(`href`,e),s.setAttribute(`target`,`_blank`),s.setAttribute(`rel`,`noopener noreferrer`),s.textContent=e,i.appendChild(s),r&&i.appendChild(t.createTextNode(r)),a=o.index+o[0].length}a<n.length&&i.appendChild(t.createTextNode(n.slice(a))),e.parentNode?.replaceChild(i,e)});let i=(e,t=`n`)=>{let n=[],r=``,a=e=>{r.trim()&&(n.push({type:`html`,html:r,key:e}),r=``)};return Array.from(e).forEach((e,o)=>{let s=`${t}-${o}`;if(e.nodeType===1){let t=e,o=t.tagName?.toLowerCase(),c=(t.textContent||``).trim();if(t.classList?.contains(`bn-block-column-list`)||t.getAttribute(`data-content-type`)===`columnList`){let e=Array.from(t.children).filter(e=>e.classList?.contains(`bn-block-column`)||e.getAttribute(`data-content-type`)===`column`),r=e.length>0?e:Array.from(t.children);if(r.length>0){a(`html-${s}`),n.push({type:`columns`,key:`cols-${s}`,columns:r.map((e,t)=>{let n=parseFloat(e.style?.flexGrow||``),r=parseFloat(e.getAttribute(`data-width`)||``),a=Number.isFinite(n)&&n>0?n:Number.isFinite(r)&&r>0?r:1;return{key:`col-${s}-${t}`,weight:a,segments:i(e.childNodes,`${s}-c${t}`)}})});return}}let l=t.querySelector?.(`:scope > .bn-block-column-list`);if(l){a(`html-${s}`),n.push(...i([l],`${s}-wrap`));return}let u=t.getAttribute(`data-sni-embed`)||t.querySelector?.(`[data-sni-embed]`)?.getAttribute(`data-sni-embed`);if(u){let e=t.hasAttribute(`data-sni-embed`)?[t]:Array.from(t.querySelectorAll(`[data-sni-embed]`));if(e.length===1){let t=e[0],r=t?.getAttribute(`data-url`)||t?.querySelector(`a`)?.getAttribute(`href`)||``,i=t?.getAttribute(`data-width`)||``,o=t?.getAttribute(`data-align`)||`center`;if(r){a(`html-${s}`),n.push({type:u===`bookmark`?`bookmark`:`embed`,url:r,customWidth:i,align:o,key:`sni-${s}`});return}}else if(e.length>1){a(`html-${s}`),e.forEach((e,t)=>{let r=e.getAttribute(`data-sni-embed`)||`embed`,i=e.getAttribute(`data-url`)||e.querySelector(`a`)?.getAttribute(`href`)||``;i&&n.push({type:r===`bookmark`?`bookmark`:`embed`,url:i,customWidth:e.getAttribute(`data-width`)||``,align:e.getAttribute(`data-align`)||`center`,key:`sni-${s}-${t}`})});return}}if(t.hasAttribute(`data-sni-callout`)){let e=t.getAttribute(`data-icon`)||`💡`,r=t.getAttribute(`data-tone`)||`slate`,i=t.innerHTML||``;a(`html-${s}`),n.push({type:`callout`,icon:e,tone:r,html:i,key:`callout-${s}`});return}let d=t.hasAttribute(`data-sni-file`)?t:t.querySelector?.(`[data-sni-file]`);if(d){let e=d.getAttribute(`data-url`)||``;if(e){a(`html-${s}`),n.push({type:`file`,url:e,downloadUrl:d.getAttribute(`data-download-url`)||e,name:d.getAttribute(`data-name`)||`Attached File`,sizeLabel:d.getAttribute(`data-size`)||``,typeLabel:d.getAttribute(`data-type`)||`FILE`,mimeType:d.getAttribute(`data-mime`)||``,key:`file-${s}`});return}}let f=o===`video`?t:t.querySelector?.(`video`);if(f){let e=f.getAttribute(`src`)||f.querySelector?.(`source`)?.getAttribute(`src`)||``;if(e){a(`html-${s}`),n.push({type:`embed`,url:e,key:`vid-${s}`});return}}let p=o===`iframe`?t:t.querySelector?.(`iframe`);if(p){let e=p.getAttribute(`src`)||``;if(e){let t=parseFloat(p.getAttribute(`width`)||``),r=parseFloat(p.getAttribute(`height`)||``),i=t>0&&r>0?`${t} / ${r}`:``;a(`html-${s}`),n.push({type:`embed`,url:e,aspectRatio:i,key:`ifr-${s}`});return}}let m=c.match(/^\[(?:embed|video)\]\((https?:\/\/[^\s)]+)\)$/i);if(m){a(`html-${s}`),n.push({type:`embed`,url:m[1],key:`emb-${s}`});return}let h=c.match(/^\[(?:bookmark|link)\]\((https?:\/\/[^\s)]+)\)$/i);if(h){a(`html-${s}`),n.push({type:`bookmark`,url:h[1],key:`bmk-${s}`});return}if(o===`p`&&/^https?:\/\/[^\s]+$/i.test(c)&&(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?v=))/i.test(c)||/vimeo\.com\/\d+/i.test(c))){a(`html-${s}`),n.push({type:`embed`,url:c,key:`yt-${s}`});return}r+=t.outerHTML}else e.nodeType===3&&(e.textContent||``).trim()&&(r+=`<p>${e.textContent}</p>`)}),a(`html-${t}-end`),n};e.push(...i(t.body.childNodes,`root`))}catch{e.push({type:`html`,html:s,key:`fallback`})}return(0,b.jsxs)(`div`,{id:o,className:`rich-html-content text-[#1f1b16] ${n}`,style:c,children:[(0,b.jsx)(`style`,{children:`
          #${o} .rich-html-chunk {
            color: #1f1b16;
            font-size: 0.95rem;
            line-height: 1.65;
            font-weight: 400;
            word-break: break-word;
            overflow-wrap: anywhere;
            -webkit-font-smoothing: antialiased;
            -moz-osx-font-smoothing: grayscale;
            text-rendering: optimizeLegibility;
          }
          #${o} .rich-html-chunk div,
          #${o} .rich-html-chunk p {
            margin: 0;
          }
          #${o} .rich-html-chunk p:empty,
          #${o} .rich-html-chunk .bn-inline-content:empty {
            min-height: 1.45em;
          }
          #${o} .rich-html-chunk .bn-block-outer {
            margin: 0.15em 0;
          }
          #${o} .rich-html-chunk .bn-block-content {
            padding: 2px 0;
          }
          /* Preserve exact BlockNote text alignments */
          #${o} .rich-html-chunk [data-text-alignment="left"] { text-align: left; }
          #${o} .rich-html-chunk [data-text-alignment="center"] { text-align: center; }
          #${o} .rich-html-chunk [data-text-alignment="right"] { text-align: right; }
          #${o} .rich-html-chunk [data-text-alignment="justify"] { text-align: justify; }
          /* Preserve exact BlockNote background highlight colors (full-width bars) */
          #${o} .rich-html-chunk [data-background-color] {
            border-radius: 4px;
            padding: 3px 8px;
          }
          #${o} .rich-html-chunk [data-background-color="gray"] { background-color: #ebeced; }
          #${o} .rich-html-chunk [data-background-color="brown"] { background-color: #e9e5e3; }
          #${o} .rich-html-chunk [data-background-color="red"] { background-color: #fbe4e4; }
          #${o} .rich-html-chunk [data-background-color="orange"] { background-color: #faebdd; }
          #${o} .rich-html-chunk [data-background-color="yellow"] { background-color: #fbf3db; }
          #${o} .rich-html-chunk [data-background-color="green"] { background-color: #ddedea; }
          #${o} .rich-html-chunk [data-background-color="blue"] { background-color: #ddebf1; }
          #${o} .rich-html-chunk [data-background-color="purple"] { background-color: #eae4f2; }
          #${o} .rich-html-chunk [data-background-color="pink"] { background-color: #f4dfeb; }
          /* Preserve exact BlockNote text colors */
          #${o} .rich-html-chunk [data-text-color="gray"] { color: #787774; }
          #${o} .rich-html-chunk [data-text-color="brown"] { color: #9f6b53; }
          #${o} .rich-html-chunk [data-text-color="red"] { color: #d44c47; }
          #${o} .rich-html-chunk [data-text-color="orange"] { color: #d9730d; }
          #${o} .rich-html-chunk [data-text-color="yellow"] { color: #cb912f; }
          #${o} .rich-html-chunk [data-text-color="green"] { color: #448361; }
          #${o} .rich-html-chunk [data-text-color="blue"] { color: #337ea9; }
          #${o} .rich-html-chunk [data-text-color="purple"] { color: #9065b0; }
          #${o} .rich-html-chunk [data-text-color="pink"] { color: #c14c8a; }
          /* Ensure inline fonts & colors from editor always win via their inline style attributes */
          /* Checkbox / To-do list items saved from BlockNote */
          #${o} .rich-html-chunk [data-content-type="checkListItem"] {
            display: flex;
            align-items: flex-start;
            gap: 0.5rem;
          }
          #${o} .rich-html-chunk [data-content-type="checkListItem"] input[type="checkbox"] {
            margin-top: 0.3rem;
            accent-color: #0F294A;
          }
          /* Preserve BlockNote horizontal rules */
          #${o} .rich-html-chunk hr {
            border: 0;
            border-top: 1px solid #cbd5e1;
            margin: 1rem 0;
          }
          /* Preserve multi-column layout spacing when nested */
          #${o} .rich-html-chunk .bn-block-group {
            margin: 0;
          }
          #${o} .rich-html-chunk .bn-block-group .bn-block-group {
            padding-left: 1.5rem;
          }
          #${o} .rich-html-chunk u {
            text-decoration: underline;
          }
          #${o} .rich-html-chunk s,
          #${o} .rich-html-chunk strike,
          #${o} .rich-html-chunk del {
            text-decoration: line-through;
          }
          #${o} .rich-html-chunk em,
          #${o} .rich-html-chunk i {
            font-style: italic;
          }
          #${o} .rich-html-chunk ul {
            list-style: disc;
            padding-left: 1.6em;
            margin: 0.35em 0;
          }
          #${o} .rich-html-chunk ol {
            list-style: decimal;
            padding-left: 1.6em;
            margin: 0.35em 0;
          }
          #${o} .rich-html-chunk li {
            margin: 0.2em 0;
          }
          #${o} .rich-html-chunk h1,
          #${o} .rich-html-chunk h2,
          #${o} .rich-html-chunk h3 {
            color: #1f1b16;
            font-weight: 700;
            margin: 0.65em 0 0.3em;
            line-height: 1.3;
          }
          #${o} .rich-html-chunk h1 { font-size: 1.65rem; }
          #${o} .rich-html-chunk h2 { font-size: 1.3rem; }
          #${o} .rich-html-chunk h3 { font-size: 1.12rem; }
          #${o} .rich-html-chunk blockquote {
            border-left: 3px solid #7a4b25;
            padding-left: 12px;
            margin: 0.5em 0;
            color: #5d554b;
          }
          #${o} .rich-html-chunk img {
            border-radius: 0.75rem;
            max-width: 100%;
            height: auto;
            margin: 1.25rem auto;
            display: block;
          }
          #${o} .rich-html-chunk img:not([width]):not([style*="width"]) {
            width: auto;
          }
          #${o} .rich-html-chunk video {
            border-radius: 0.75rem;
            width: auto;
            max-width: 100%;
            max-height: 85vh;
            height: auto;
            margin: 1.25rem auto;
            display: block;
          }
          #${o} .rich-html-chunk a[data-sni-mention="true"] {
            display: inline-flex;
            align-items: center;
            gap: 0.3rem;
            padding: 0.1rem 0.5rem;
            border-radius: 0.45rem;
            background: #f1f5f9 !important;
            border: 1px solid #e2e8f0;
            color: #0f172a;
            text-decoration: none;
            font-size: 0.92em;
            font-weight: 600;
            vertical-align: baseline;
          }
          #${o} .rich-html-chunk a[data-sni-mention="true"]:hover {
            background: #e2e8f0 !important;
          }
          #${o} .rich-html-chunk a:not([data-sni-mention="true"]) {
            color: #7a4b25;
            text-decoration: underline;
            font-weight: 600;
          }
          #${o} .rich-html-chunk strong,
          #${o} .rich-html-chunk b {
            font-weight: 700;
          }
          #${o} .rich-html-chunk ul.wd-arrow-list,
          #${o} .rich-html-chunk ul.arrow-list {
            list-style: none;
            padding-left: 0.3em;
          }
          #${o} .rich-html-chunk ul.wd-arrow-list > li::before,
          #${o} .rich-html-chunk ul.arrow-list > li::before {
            content: '\\27A4';
            color: #7a4b25;
            margin-right: 0.55em;
            font-size: 0.85em;
          }
          ${a?`
            #${o} .rich-html-chunk {
              font-family: '${a}', sans-serif;
            }
          `:``}
        `}),(()=>{let t=e=>e.map(e=>{if(e.type===`columns`)return(0,b.jsx)(`div`,{className:`my-5 flex flex-col md:flex-row items-stretch gap-4 w-full`,style:{width:`100%`},children:e.columns.map(e=>(0,b.jsx)(`div`,{className:`min-w-0 w-full`,style:{flex:`${e.weight} 1 0%`,minWidth:0},children:t(e.segments)},e.key))},e.key);if(e.type===`embed`)return(0,b.jsx)(`div`,{className:`my-5`,children:(0,b.jsx)(S,{url:e.url,aspectRatio:e.aspectRatio||``,customWidth:e.customWidth||``,align:e.align||`center`})},e.key);if(e.type===`bookmark`)return(0,b.jsx)(`div`,{className:`my-5 ${e.align===`right`?`ml-auto mr-0`:e.align===`center`?`mx-auto`:`mr-auto ml-0`}`,style:e.customWidth?{width:e.customWidth,maxWidth:`100%`}:void 0,children:(0,b.jsx)(C,{url:e.url})},e.key);if(e.type===`file`){let t=g({name:e.name,mimeType:e.mimeType});return(0,b.jsxs)(`div`,{className:`my-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 rounded-xl border border-slate-200 bg-slate-50 shadow-2xs`,children:[(0,b.jsxs)(`div`,{className:`flex items-center gap-3 min-w-0`,children:[(0,b.jsx)(`span`,{className:`w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-xl shrink-0`,children:t.icon}),(0,b.jsxs)(`div`,{className:`min-w-0`,children:[(0,b.jsx)(`div`,{className:`text-sm font-bold text-[#0F294A] break-words`,children:e.name}),(0,b.jsxs)(`div`,{className:`flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 mt-0.5`,children:[(0,b.jsx)(`span`,{className:`px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[#0F294A] text-[10px] font-bold`,children:e.typeLabel||t.label}),e.sizeLabel&&(0,b.jsx)(`span`,{children:e.sizeLabel})]})]})]}),(0,b.jsxs)(`div`,{className:`flex items-center gap-2 shrink-0`,children:[(0,b.jsxs)(`a`,{href:e.url,target:`_blank`,rel:`noopener noreferrer`,className:`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-[#0F294A] text-xs font-bold no-underline transition`,children:[(0,b.jsx)(l,{className:`w-3.5 h-3.5`}),(0,b.jsx)(`span`,{children:`Open`})]}),(0,b.jsxs)(`a`,{href:e.downloadUrl||e.url,target:`_blank`,rel:`noopener noreferrer`,download:e.name||`file`,className:`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0F294A] hover:bg-[#173B6B] text-white text-xs font-bold no-underline transition`,children:[(0,b.jsx)(u,{className:`w-3.5 h-3.5`}),(0,b.jsx)(`span`,{children:`Download`})]})]})]},e.key)}if(e.type===`callout`){let t={blue:`bg-sky-50/90 border-sky-200 text-slate-800`,amber:`bg-amber-50/90 border-amber-200 text-slate-900`,emerald:`bg-emerald-50/90 border-emerald-200 text-slate-800`,rose:`bg-rose-50/90 border-rose-200 text-slate-800`,slate:`bg-slate-50 border-slate-200 text-slate-800`};return(0,b.jsxs)(`div`,{className:`my-5 flex items-start gap-3.5 px-4 py-3.5 rounded-xl border ${t[e.tone]||t.slate}`,children:[(0,b.jsx)(`span`,{className:`text-xl leading-none select-none shrink-0 mt-0.5`,children:e.icon}),(0,b.jsx)(`div`,{className:`rich-html-chunk flex-1 min-w-0`,dangerouslySetInnerHTML:{__html:e.html}})]},e.key)}return(0,b.jsx)(`div`,{className:`rich-html-chunk`,dangerouslySetInnerHTML:{__html:e.html}},e.key)});return t(e)})()]})}let d=e=>{if(!e)return null;let t=e.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);return t?t[1]:null},f=e=>{if(!e)return null;let t=e.match(/vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/([^/]*)\/videos\/|album\/(\d+)\/video\/|video\/|)(\d+)(?:$|\/|\?)/);return t?t[3]:null},p=e.split(`
`),w=e=>{if(!e)return null;let t=/\[(.*?)\]\((.*?)\)/g,n=[],r=0,i;for(;(i=t.exec(e))!==null;)i.index>r&&n.push({type:`text`,val:e.substring(r,i.index)}),n.push({type:`link`,label:i[1],url:i[2]}),r=i.index+i[0].length;return r<e.length&&n.push({type:`text`,val:e.substring(r)}),n.map((e,t)=>{if(e.type===`link`){let n=e.url.startsWith(`http`);return(0,b.jsxs)(`a`,{href:e.url,target:n?`_blank`:`_self`,rel:n?`noreferrer`:``,className:`text-[#C59B27] hover:underline font-bold inline-flex items-center gap-1 mx-0.5 break-words`,children:[(0,b.jsx)(`span`,{children:e.label}),n&&(0,b.jsx)(l,{className:`w-3.5 h-3.5 inline shrink-0`})]},t)}let n=e.val.split(/(\*\*.*?\*\*|\*.*?\*|==.*?==)/g);return(0,b.jsx)(`span`,{children:n.map((e,t)=>e?e.startsWith(`**`)&&e.endsWith(`**`)?(0,b.jsx)(`strong`,{className:`font-extrabold text-[#0F294A]`,children:e.slice(2,-2)},t):e.startsWith(`==`)&&e.endsWith(`==`)?(0,b.jsx)(`span`,{className:`font-bold text-[#0F294A]`,children:e.slice(2,-2)},t):e.startsWith(`*`)&&e.endsWith(`*`)?(0,b.jsx)(`em`,{className:`italic text-slate-700`,children:e.slice(1,-1)},t):e:null)},t)})},T=[],E=null;return p.forEach(e=>{let t=e.trim();if(!t)E&&=(T.push(E),null);else if(t.startsWith(`http://`)||t.startsWith(`https://`)){E&&=(T.push(E),null);let e=d(t);if(e){T.push({type:`video`,provider:`youtube`,url:t,embedUrl:`https://www.youtube-nocookie.com/embed/${e}`});return}let n=f(t);if(n){T.push({type:`video`,provider:`vimeo`,url:t,embedUrl:`https://player.vimeo.com/video/${n}`});return}let r=x(t);if(r.type===`audio`||r.type===`spotify`||r.type===`pdf`||r.type===`image`||r.type===`video-file`){T.push({type:`embed`,url:t,info:r});return}T.push({type:`bookmark`,url:t})}else if((t.toLowerCase().startsWith(`[embed](`)||t.toLowerCase().startsWith(`[video](`))&&t.endsWith(`)`)){E&&=(T.push(E),null);let e=t.slice(8,-1).trim();T.push({type:`embed`,url:e})}else if(t.toLowerCase().startsWith(`[bookmark](`)&&t.endsWith(`)`)){E&&=(T.push(E),null);let e=t.slice(11,-1).trim();T.push({type:`bookmark`,url:e})}else if(t.startsWith(`# `))E&&=(T.push(E),null),T.push({type:`h1`,content:t.slice(2)});else if(t.startsWith(`## `))E&&=(T.push(E),null),T.push({type:`h2`,content:t.slice(3)});else if(t.startsWith(`### `))E&&=(T.push(E),null),T.push({type:`h3`,content:t.slice(4)});else if(t.startsWith(`> `))E&&=(T.push(E),null),T.push({type:`quote`,content:t.slice(2)});else if(t===`---`||t===`***`)E&&=(T.push(E),null),T.push({type:`hr`});else if(t.startsWith(`![`)&&t.includes(`](`)){E&&=(T.push(E),null);let e=t.match(/!\[(.*?)\]\((.*?)\)/);e&&T.push({type:`image`,alt:e[1],url:e[2]})}else t.startsWith(`- `)||t.startsWith(`* `)?(E&&E.type===`ul`||(E&&T.push(E),E={type:`ul`,items:[]}),E.items.push(t.slice(2))):/^\d+\.\s/.test(t)?(E&&E.type===`ol`||(E&&T.push(E),E={type:`ol`,items:[]}),E.items.push(t.replace(/^\d+\.\s/,``))):(E&&=(T.push(E),null),T.push({type:`p`,content:t}))}),E&&T.push(E),(0,b.jsxs)(`div`,{id:o,className:`rich-content-container space-y-5 text-[#050b14] font-medium text-base sm:text-lg lg:text-xl leading-relaxed sm:leading-loose ${t&&!a?`font-telugu`:``} ${n}`,style:c,children:[(0,b.jsx)(`style`,{children:`
        #${o} {
          color: #050b14 !important;
          font-weight: 550;
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
          text-rendering: optimizeLegibility;
        }
        #${o} p,
        #${o} li,
        #${o} td,
        #${o} blockquote {
          color: #050b14 !important;
          font-weight: 550 !important;
          line-height: 1.9 !important;
        }
        ${a?`
          #${o},
          #${o} *,
          #${o} p,
          #${o} span,
          #${o} div,
          #${o} h1,
          #${o} h2,
          #${o} h3,
          #${o} h4,
          #${o} h5,
          #${o} h6,
          #${o} li,
          #${o} blockquote {
            font-family: '${a}', sans-serif !important;
          }
        `:``}
      `}),T.map((e,n)=>{switch(e.type){case`video`:return(0,b.jsx)(S,{url:e.url||e.embedUrl},n);case`bookmark`:return(0,b.jsx)(C,{url:e.url},n);case`embed`:return(0,b.jsx)(S,{url:e.url},n);case`h1`:return(0,b.jsx)(`h2`,{className:`text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-extrabold text-[#0F294A] pt-4 pb-2 border-b border-slate-200 leading-tight ${t?`font-krishna`:`font-serif`}`,children:w(e.content)},n);case`h2`:return(0,b.jsx)(`h3`,{className:`text-xl sm:text-2xl md:text-3xl lg:text-4xl font-bold text-[#C59B27] pt-3 pb-2 leading-tight ${t?`font-krishna`:`font-serif`}`,children:w(e.content)},n);case`h3`:return(0,b.jsx)(`h4`,{className:`text-lg sm:text-xl md:text-2xl font-bold text-slate-900 pt-2 pb-1`,children:w(e.content)},n);case`quote`:return(0,b.jsx)(`blockquote`,{className:`my-4 p-5 sm:p-7 rounded-2xl sm:rounded-3xl bg-amber-50/70 border-l-4 sm:border-l-6 border-[#C59B27] text-slate-800 font-medium italic shadow-xs text-base sm:text-lg lg:text-xl`,children:(0,b.jsxs)(`div`,{className:`flex items-start gap-3`,children:[(0,b.jsx)(`span`,{className:`text-[#C59B27] text-3xl sm:text-4xl font-serif leading-none select-none`,children:`“`}),(0,b.jsx)(`div`,{className:`flex-1 not-italic font-normal`,children:w(e.content)})]})},n);case`ul`:return(0,b.jsx)(`ul`,{className:`list-disc list-outside pl-6 space-y-2 my-3 text-base sm:text-lg`,children:e.items.map((e,t)=>(0,b.jsx)(`li`,{className:`pl-1`,children:w(e)},t))},n);case`ol`:return(0,b.jsx)(`ol`,{className:`list-decimal list-outside pl-6 space-y-2 my-3 font-medium text-base sm:text-lg`,children:e.items.map((e,t)=>(0,b.jsx)(`li`,{className:`pl-1 font-normal`,children:w(e)},t))},n);case`image`:return(0,b.jsxs)(`figure`,{className:`my-6 w-fit max-w-full mx-auto rounded-2xl overflow-hidden border border-slate-200 shadow-xs`,children:[(0,b.jsx)(`img`,{src:e.url,alt:e.alt,className:`w-auto max-w-full h-auto block mx-auto`}),e.alt&&(0,b.jsx)(`figcaption`,{className:`text-center text-xs sm:text-sm text-slate-500 py-2.5 px-3 bg-slate-50 border-t border-slate-100`,children:e.alt})]},n);case`hr`:return(0,b.jsx)(`hr`,{className:`my-8 border-slate-200`},n);default:return(0,b.jsx)(`p`,{className:`leading-relaxed sm:leading-loose`,children:w(e.content)},n)}})]})}export{x as a,S as i,w as n,v as o,C as r,y as s,T as t};