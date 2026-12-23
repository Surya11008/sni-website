import{r as e}from"./rolldown-runtime-XKyaHtl9.js";import{$t as t,Jt as n,Rt as r,Sn as i,Un as a,W as o,an as s,dt as c,mn as l,nn as u,st as d,tn as f}from"./icons-vendor-C30Nzjfw.js";import"./NotionCover-qCdCoM6J.js";import"./WATVSubNav-DBC63XHp.js";import{t as p}from"./react-vendor-CMNi4Oi7.js";import"./googleDriveUpload-BN3TmXDO.js";var m=e(a(),1);function h(e){return typeof e==`string`?e.replace(/[\uFFFC\uFFFD\uFFF0-\uFFFF]/g,``).replace(/<p>\s*(?:&nbsp;|<br\s*\/?>)?\s*<\/p>/gi,``).replace(/(?:<p>\s*<\/p>){2,}/gi,`<p></p>`):e||``}function g(e){if(!e||typeof e!=`string`)return;let t=e.trim().replace(/['"]/g,``);if(!t||t===`Inter`||t===`sans-serif`||t===`inherit`)return;let n=`google-font-${t.toLowerCase().replace(/[^a-z0-9]+/g,`-`)}`;if(!document.getElementById(n))try{let e=document.createElement(`link`);e.id=n,e.rel=`stylesheet`,e.href=`https://fonts.googleapis.com/css2?family=${encodeURIComponent(t)}:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,400;1,700&display=swap`,document.head.appendChild(e)}catch(e){console.warn(`Failed to dynamically inject Google Font "${t}":`,e)}}var _=p();function v(e=``){if(!e)return{type:`unknown`,url:``};let t=e.trim(),n=t.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);if(n)return{type:`youtube`,embedUrl:`https://www.youtube-nocookie.com/embed/${n[1]}`,id:n[1],isShort:/youtube\.com\/shorts\//.test(t),rawUrl:t,thumbnail:`https://img.youtube.com/vi/${n[1]}/hqdefault.jpg`};let r=t.match(/vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/([^/]*)\/videos\/|album\/(\d+)\/video\/|video\/|)(\d+)/);if(r)return{type:`vimeo`,embedUrl:`https://player.vimeo.com/video/${r[3]}`,id:r[3],rawUrl:t};if(t.startsWith(`data:image/`)||/\.(png|jpe?g|gif|webp|svg|bmp|avif)(\?.*)?$/i.test(t))return{type:`image`,embedUrl:t,rawUrl:t};if(t.startsWith(`data:video/`)||/\.(mp4|webm|ogg|mov|m4v|mkv|avi)(\?.*)?$/i.test(t))return{type:`video-file`,embedUrl:t,rawUrl:t};if(t.includes(`open.spotify.com/`))return{type:`spotify`,embedUrl:`https://open.spotify.com/embed/${t.split(`open.spotify.com/`)[1]}`};if(t.includes(`drive.google.com/file/d/`)){let e=t.match(/file\/d\/([a-zA-Z0-9_-]+)/)?.[1];if(e)return{type:`pdf`,embedUrl:`https://drive.google.com/file/d/${e}/preview`,rawUrl:t}}return t.includes(`docs.google.com/`)?{type:`google-doc`,embedUrl:t.replace(/\/edit.*$/,`/preview`),rawUrl:t}:/\.(mp3|wav|ogg|m4a|aac)(\?.*)?$/i.test(t)?{type:`audio`,embedUrl:t}:/\.pdf(\?.*)?$/i.test(t)?{type:`pdf`,embedUrl:t,rawUrl:t}:{type:`webpage`,embedUrl:t.startsWith(`http`)?t:`https://${t}`,rawUrl:t}}function y({url:e=``,title:i=`Embedded Content`,height:a=450,aspectRatio:s=``,customWidth:l=``,align:p=`center`,allowFullscreen:h=!0,className:g=``}){let[y,b]=(0,m.useState)(!1),[x,S]=(0,m.useState)(0),[C,w]=(0,m.useState)({url:``,ratio:``}),T=C.url===e?C.ratio:``,E=l?{width:l,maxWidth:`100%`}:void 0,D=p===`left`?`mr-auto ml-0`:p===`right`?`ml-auto mr-0`:`mx-auto`,O=e?v(e):{type:`unknown`,url:``};if((0,m.useEffect)(()=>{if(!e||s||O.type!==`youtube`&&O.type!==`vimeo`)return;let t=new AbortController;return fetch(`https://noembed.com/embed?url=${encodeURIComponent(O.rawUrl||e)}`,{signal:t.signal}).then(e=>e.ok?e.json():null).then(t=>{t?.width&&t?.height&&Number(t.width)>0&&Number(t.height)>0&&w({url:e,ratio:`${Number(t.width)} / ${Number(t.height)}`})}).catch(()=>{}),()=>t.abort()},[e,s,O.type,O.rawUrl]),!e)return null;if(O.type===`image`)return(0,_.jsx)(`figure`,{style:E,className:`my-5 ${l?`max-w-full`:`w-fit max-w-full`} ${D} rounded-xl overflow-hidden border border-slate-200/80 ${g}`,children:(0,_.jsx)(`img`,{src:O.embedUrl,alt:i||`Embedded Image`,className:`${l?`w-full`:`w-auto`} max-w-full h-auto block mx-auto`,loading:`lazy`})});if(O.type===`video-file`)return(0,_.jsx)(`div`,{style:E,className:`my-5 ${l?`max-w-full`:`w-fit max-w-full`} ${D} rounded-2xl overflow-hidden border border-slate-200/90 bg-black shadow-md ${g}`,children:(0,_.jsx)(`video`,{src:O.embedUrl,controls:!0,playsInline:!0,className:`${l?`w-full`:`w-auto`} max-w-full max-h-[85vh] h-auto block mx-auto`})});if(O.type===`youtube`||O.type===`vimeo`){let e=s||T||(O.isShort?`9 / 16`:`16 / 9`),t=(()=>{let t=e.split(`/`).map(e=>parseFloat(e.trim()));return t.length===2&&t[0]>0&&t[1]>t[0]})();return(0,_.jsx)(`div`,{style:E,className:`my-5 rounded-2xl overflow-hidden border border-slate-200/90 bg-black shadow-md ${D} ${l?`max-w-full`:t?`max-w-[400px] w-full`:`w-full`} ${g}`,children:(0,_.jsx)(`div`,{className:`w-full`,style:{aspectRatio:e},children:(0,_.jsx)(`iframe`,{src:O.embedUrl,title:i,allow:`accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture`,allowFullScreen:!0,className:`w-full h-full block border-0`},x)})})}return O.type===`audio`?(0,_.jsxs)(`div`,{style:E,className:`my-4 p-4 rounded-2xl bg-gradient-to-r from-[#071B3B] to-[#0F294A] text-white border border-[#1A3860] shadow-md space-y-2.5 ${D} ${g}`,children:[(0,_.jsxs)(`div`,{className:`flex items-center justify-between`,children:[(0,_.jsxs)(`div`,{className:`flex items-center gap-2`,children:[(0,_.jsx)(`div`,{className:`w-7 h-7 rounded-lg bg-amber-400/20 text-[#F4B942] flex items-center justify-center`,children:(0,_.jsx)(f,{className:`w-3.5 h-3.5`})}),(0,_.jsxs)(`div`,{children:[(0,_.jsx)(`h4`,{className:`text-xs font-bold`,children:i||`Audio Player`}),(0,_.jsx)(`p`,{className:`text-[10px] text-slate-300`,children:`Attached audio playback`})]})]}),(0,_.jsx)(`a`,{href:e,download:!0,className:`p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition`,title:`Download Audio`,children:(0,_.jsx)(u,{className:`w-3.5 h-3.5`})})]}),(0,_.jsx)(`audio`,{controls:!0,className:`w-full h-9 rounded-lg outline-none`,src:O.embedUrl,preload:`metadata`,children:`Your browser does not support the audio element.`})]}):O.type===`spotify`?(0,_.jsx)(`div`,{style:E,className:`my-4 rounded-2xl overflow-hidden shadow-md border border-slate-200 ${D} ${g}`,children:(0,_.jsx)(`iframe`,{src:O.embedUrl,width:`100%`,height:`152`,frameBorder:`0`,allow:`autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture`,loading:`lazy`,className:`w-full`})}):O.type===`pdf`||O.type===`google-doc`?(0,_.jsxs)(`div`,{style:y?void 0:E,className:`my-4 rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-md ${D} ${y?`fixed inset-4 z-50 flex flex-col`:``} ${g}`,children:[(0,_.jsxs)(`div`,{className:`px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between text-xs`,children:[(0,_.jsxs)(`div`,{className:`flex items-center gap-2 text-slate-700 font-bold`,children:[(0,_.jsx)(n,{className:`w-4 h-4 text-rose-500`}),(0,_.jsx)(`span`,{className:`truncate max-w-xs sm:max-w-md`,children:i||`Document Preview`})]}),(0,_.jsxs)(`div`,{className:`flex items-center gap-1.5`,children:[(0,_.jsx)(`button`,{type:`button`,onClick:()=>S(e=>e+1),className:`p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 transition`,title:`Reload frame`,children:(0,_.jsx)(o,{className:`w-3.5 h-3.5`})}),h&&(0,_.jsx)(`button`,{type:`button`,onClick:()=>b(!y),className:`p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 transition`,title:y?`Exit Fullscreen`:`Fullscreen`,children:y?(0,_.jsx)(d,{className:`w-3.5 h-3.5`}):(0,_.jsx)(c,{className:`w-3.5 h-3.5`})}),(0,_.jsx)(`a`,{href:O.rawUrl||e,target:`_blank`,rel:`noopener noreferrer`,className:`p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-slate-200/60 transition`,title:`Open document in new tab`,children:(0,_.jsx)(t,{className:`w-3.5 h-3.5`})})]})]}),(0,_.jsx)(`div`,{className:`w-full ${y?`flex-1`:``}`,style:{height:y?`100%`:`${a}px`},children:(0,_.jsx)(`iframe`,{src:O.embedUrl,title:i,className:`w-full h-full border-0`,allowFullScreen:!0},x)})]}):(0,_.jsxs)(`div`,{style:y?void 0:E,className:`my-4 rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-md ${D} ${y?`fixed inset-4 z-50 flex flex-col`:``} ${g}`,children:[(0,_.jsxs)(`div`,{className:`px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between text-xs`,children:[(0,_.jsxs)(`div`,{className:`flex items-center gap-2 text-slate-700 font-bold truncate`,children:[(0,_.jsx)(r,{className:`w-4 h-4 text-blue-600 shrink-0`}),(0,_.jsx)(`span`,{className:`truncate max-w-xs sm:max-w-md`,children:i||e}),(0,_.jsx)(`span`,{className:`text-[10px] font-black px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200 hidden sm:inline`,children:`Interactive Embed`})]}),(0,_.jsxs)(`div`,{className:`flex items-center gap-1.5 shrink-0`,children:[(0,_.jsx)(`button`,{type:`button`,onClick:()=>S(e=>e+1),className:`p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 transition`,title:`Reload frame`,children:(0,_.jsx)(o,{className:`w-3.5 h-3.5`})}),h&&(0,_.jsx)(`button`,{type:`button`,onClick:()=>b(!y),className:`p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 transition`,title:y?`Exit Fullscreen`:`Fullscreen`,children:y?(0,_.jsx)(d,{className:`w-3.5 h-3.5`}):(0,_.jsx)(c,{className:`w-3.5 h-3.5`})}),(0,_.jsx)(`a`,{href:e,target:`_blank`,rel:`noopener noreferrer`,className:`p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-slate-200/60 transition`,title:`Open in new tab`,children:(0,_.jsx)(t,{className:`w-3.5 h-3.5`})})]})]}),(0,_.jsx)(`div`,{className:`w-full ${y?`flex-1`:``}`,style:y?{height:`100%`}:s?{aspectRatio:s}:{height:`${a}px`},children:(0,_.jsx)(`iframe`,{src:O.embedUrl,title:i,className:`w-full h-full border-0`,sandbox:`allow-scripts allow-same-origin allow-forms allow-popups allow-presentation`,allowFullScreen:!0},x)})]})}function b({url:e=``,title:n=``,description:a=``,imageUrl:o=``,className:c=``}){let[l,u]=(0,m.useState)(!1);if(!e)return null;let d=``;try{d=new URL(e.startsWith(`http`)?e:`https://${e}`).hostname.replace(/^www\./,``)}catch{d=e}let f=`https://www.google.com/s2/favicons?domain=${d}&sz=32`,p=n||d,h=a||e;return(0,_.jsx)(`a`,{href:e.startsWith(`http`)?e:`https://${e}`,target:`_blank`,rel:`noopener noreferrer`,className:`group my-3 block rounded-xl border border-slate-200/90 bg-white hover:bg-slate-50/80 transition-all shadow-xs hover:shadow-md overflow-hidden text-left no-underline ${c}`,onClick:e=>e.stopPropagation(),children:(0,_.jsxs)(`div`,{className:`flex flex-col sm:flex-row items-stretch justify-between`,children:[(0,_.jsxs)(`div`,{className:`p-4 sm:p-5 flex-1 flex flex-col justify-between min-w-0`,children:[(0,_.jsxs)(`div`,{className:`space-y-1.5`,children:[(0,_.jsxs)(`div`,{className:`flex items-center gap-2`,children:[(0,_.jsx)(`img`,{src:f,alt:``,className:`w-4 h-4 rounded-xs shrink-0 object-contain`,onError:e=>{e.target.style.display=`none`}}),(0,_.jsx)(`span`,{className:`text-xs font-bold text-slate-500 uppercase tracking-wider truncate`,children:d})]}),(0,_.jsx)(`h4`,{className:`text-sm sm:text-base font-bold text-slate-900 group-hover:text-amber-600 transition-colors line-clamp-1`,children:p}),(0,_.jsx)(`p`,{className:`text-xs text-slate-500 line-clamp-2 leading-relaxed`,children:h})]}),(0,_.jsxs)(`div`,{className:`flex items-center justify-between gap-2 pt-3 mt-2 border-t border-slate-100 text-[11px] text-slate-400`,children:[(0,_.jsxs)(`div`,{className:`flex items-center gap-1.5 truncate min-w-0`,children:[(0,_.jsx)(r,{className:`w-3 h-3 text-slate-400 shrink-0`}),(0,_.jsx)(`span`,{className:`truncate max-w-xs`,children:e})]}),(0,_.jsxs)(`div`,{className:`flex items-center gap-1 shrink-0`,children:[(0,_.jsx)(`button`,{type:`button`,onClick:t=>{t.preventDefault(),t.stopPropagation(),navigator.clipboard.writeText(e),u(!0),setTimeout(()=>u(!1),2e3)},className:`p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition`,title:`Copy link`,children:l?(0,_.jsx)(i,{className:`w-3.5 h-3.5 text-emerald-600`}):(0,_.jsx)(s,{className:`w-3.5 h-3.5`})}),(0,_.jsx)(`span`,{className:`p-1 text-slate-400 group-hover:text-amber-600 transition`,children:(0,_.jsx)(t,{className:`w-3.5 h-3.5`})})]})]})]}),o&&(0,_.jsx)(`div`,{className:`sm:w-48 md:w-56 bg-slate-100 shrink-0 border-t sm:border-t-0 sm:border-l border-slate-100 overflow-hidden relative`,children:(0,_.jsx)(`img`,{src:o,alt:``,className:`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 min-h-[100px]`,onError:e=>{e.target.parentElement.style.display=`none`}})})]})})}function x({pageTitle:e=`Notes`,onCreate:t}){return(0,_.jsxs)(`div`,{className:`flex h-full min-h-[380px] flex-col items-center justify-center space-y-4 py-16 px-4 text-center bg-white rounded-3xl border border-slate-200/80 shadow-xs`,children:[(0,_.jsx)(`div`,{className:`w-28 h-28 rounded-3xl bg-amber-50/80 border-2 border-amber-200/60 flex items-center justify-center text-5xl shadow-sm animate-in zoom-in-95 duration-200`,children:`📝`}),(0,_.jsxs)(`div`,{className:`space-y-1`,children:[(0,_.jsxs)(`h2`,{className:`text-xl font-extrabold text-slate-800`,children:[`Welcome to `,e]}),(0,_.jsx)(`p`,{className:`text-xs text-slate-500 max-w-sm mx-auto`,children:t?`No notes or articles in this section yet. Click below to start writing your sacred message or note.`:`No notes or articles in this section yet. Please check back later for updates.`})]}),t&&(0,_.jsxs)(`button`,{type:`button`,onClick:t,className:`inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#071B3B] hover:bg-[#0F294A] text-[#F4B942] font-bold text-xs uppercase tracking-wider transition shadow-md cursor-pointer hover:scale-105 active:scale-95 duration-150`,children:[(0,_.jsx)(l,{className:`h-4 w-4 text-[#F4B942]`}),(0,_.jsx)(`span`,{children:`Create a note`})]})]})}function S({content:e=``,isTelugu:n=!1,className:r=``,fontFamily:i=``,contentFontFamily:a=``}){let o=a||i||``,s=`rich-renderer-${(0,m.useId)().replace(/[^a-zA-Z0-9_-]/g,``)}`;if((0,m.useEffect)(()=>{o&&g(o)},[o]),!e)return null;let c=h(e);if(!c)return null;let l=o?{fontFamily:`'${o}', sans-serif`}:void 0;if(/<[a-z][\s\S]*>/i.test(c)){let e=[];try{let t=new DOMParser().parseFromString(c,`text/html`),n=[],r=e=>{e.childNodes.forEach(e=>{e.nodeType===3?n.push(e):e.nodeType===1&&![`A`,`SCRIPT`,`STYLE`,`CODE`,`PRE`].includes(e.tagName)&&r(e)})};r(t.body),n.forEach(e=>{let n=e.data||``,r=/(https?:\/\/[^\s<>"']+)/gi;if(!r.test(n))return;r.lastIndex=0;let i=t.createDocumentFragment(),a=0,o;for(;(o=r.exec(n))!==null;){o.index>a&&i.appendChild(t.createTextNode(n.slice(a,o.index)));let e=o[0].replace(/[.,!?;:)]+$/,``),r=o[0].slice(e.length),s=t.createElement(`a`);s.setAttribute(`href`,e),s.setAttribute(`target`,`_blank`),s.setAttribute(`rel`,`noopener noreferrer`),s.textContent=e,i.appendChild(s),r&&i.appendChild(t.createTextNode(r)),a=o.index+o[0].length}a<n.length&&i.appendChild(t.createTextNode(n.slice(a))),e.parentNode?.replaceChild(i,e)});let i=(e,t=`n`)=>{let n=[],r=``,a=e=>{r.trim()&&(n.push({type:`html`,html:r,key:e}),r=``)};return Array.from(e).forEach((e,o)=>{let s=`${t}-${o}`;if(e.nodeType===1){let t=e,o=t.tagName?.toLowerCase(),c=(t.textContent||``).trim();if(t.classList?.contains(`bn-block-column-list`)||t.getAttribute(`data-content-type`)===`columnList`){let e=Array.from(t.children).filter(e=>e.classList?.contains(`bn-block-column`)||e.getAttribute(`data-content-type`)===`column`),r=e.length>0?e:Array.from(t.children);if(r.length>0){a(`html-${s}`),n.push({type:`columns`,key:`cols-${s}`,columns:r.map((e,t)=>{let n=parseFloat(e.style?.flexGrow||``),r=parseFloat(e.getAttribute(`data-width`)||``),a=Number.isFinite(n)&&n>0?n:Number.isFinite(r)&&r>0?r:1;return{key:`col-${s}-${t}`,weight:a,segments:i(e.childNodes,`${s}-c${t}`)}})});return}}let l=t.querySelector?.(`:scope > .bn-block-column-list`);if(l){a(`html-${s}`),n.push(...i([l],`${s}-wrap`));return}let u=t.getAttribute(`data-sni-embed`)||t.querySelector?.(`[data-sni-embed]`)?.getAttribute(`data-sni-embed`);if(u){let e=t.hasAttribute(`data-sni-embed`)?[t]:Array.from(t.querySelectorAll(`[data-sni-embed]`));if(e.length===1){let t=e[0],r=t?.getAttribute(`data-url`)||t?.querySelector(`a`)?.getAttribute(`href`)||``,i=t?.getAttribute(`data-width`)||``,o=t?.getAttribute(`data-align`)||`center`;if(r){a(`html-${s}`),n.push({type:u===`bookmark`?`bookmark`:`embed`,url:r,customWidth:i,align:o,key:`sni-${s}`});return}}else if(e.length>1){a(`html-${s}`),e.forEach((e,t)=>{let r=e.getAttribute(`data-sni-embed`)||`embed`,i=e.getAttribute(`data-url`)||e.querySelector(`a`)?.getAttribute(`href`)||``;i&&n.push({type:r===`bookmark`?`bookmark`:`embed`,url:i,customWidth:e.getAttribute(`data-width`)||``,align:e.getAttribute(`data-align`)||`center`,key:`sni-${s}-${t}`})});return}}if(t.hasAttribute(`data-sni-callout`)){let e=t.getAttribute(`data-icon`)||`💡`,r=t.getAttribute(`data-tone`)||`slate`,i=t.innerHTML||``;a(`html-${s}`),n.push({type:`callout`,icon:e,tone:r,html:i,key:`callout-${s}`});return}let d=o===`video`?t:t.querySelector?.(`video`);if(d){let e=d.getAttribute(`src`)||d.querySelector?.(`source`)?.getAttribute(`src`)||``;if(e){a(`html-${s}`),n.push({type:`embed`,url:e,key:`vid-${s}`});return}}let f=o===`iframe`?t:t.querySelector?.(`iframe`);if(f){let e=f.getAttribute(`src`)||``;if(e){let t=parseFloat(f.getAttribute(`width`)||``),r=parseFloat(f.getAttribute(`height`)||``),i=t>0&&r>0?`${t} / ${r}`:``;a(`html-${s}`),n.push({type:`embed`,url:e,aspectRatio:i,key:`ifr-${s}`});return}}let p=c.match(/^\[(?:embed|video)\]\((https?:\/\/[^\s)]+)\)$/i);if(p){a(`html-${s}`),n.push({type:`embed`,url:p[1],key:`emb-${s}`});return}let m=c.match(/^\[(?:bookmark|link)\]\((https?:\/\/[^\s)]+)\)$/i);if(m){a(`html-${s}`),n.push({type:`bookmark`,url:m[1],key:`bmk-${s}`});return}if(o===`p`&&/^https?:\/\/[^\s]+$/i.test(c)&&(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?v=))/i.test(c)||/vimeo\.com\/\d+/i.test(c))){a(`html-${s}`),n.push({type:`embed`,url:c,key:`yt-${s}`});return}r+=t.outerHTML}else e.nodeType===3&&(e.textContent||``).trim()&&(r+=`<p>${e.textContent}</p>`)}),a(`html-${t}-end`),n};e.push(...i(t.body.childNodes,`root`))}catch{e.push({type:`html`,html:c,key:`fallback`})}return(0,_.jsxs)(`div`,{id:s,className:`rich-html-content text-[#1f1b16] ${r}`,style:l,children:[(0,_.jsx)(`style`,{children:`
          #${s} .rich-html-chunk {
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
          #${s} .rich-html-chunk div,
          #${s} .rich-html-chunk p {
            margin: 0;
          }
          #${s} .rich-html-chunk u {
            text-decoration: underline;
          }
          #${s} .rich-html-chunk s,
          #${s} .rich-html-chunk strike,
          #${s} .rich-html-chunk del {
            text-decoration: line-through;
          }
          #${s} .rich-html-chunk em,
          #${s} .rich-html-chunk i {
            font-style: italic;
          }
          #${s} .rich-html-chunk ul {
            list-style: disc;
            padding-left: 1.6em;
            margin: 0.35em 0;
          }
          #${s} .rich-html-chunk ol {
            list-style: decimal;
            padding-left: 1.6em;
            margin: 0.35em 0;
          }
          #${s} .rich-html-chunk li {
            margin: 0.2em 0;
          }
          #${s} .rich-html-chunk h1,
          #${s} .rich-html-chunk h2,
          #${s} .rich-html-chunk h3 {
            color: #1f1b16;
            font-weight: 700;
            margin: 0.65em 0 0.3em;
            line-height: 1.3;
          }
          #${s} .rich-html-chunk h1 { font-size: 1.65rem; }
          #${s} .rich-html-chunk h2 { font-size: 1.3rem; }
          #${s} .rich-html-chunk h3 { font-size: 1.12rem; }
          #${s} .rich-html-chunk blockquote {
            border-left: 3px solid #7a4b25;
            padding-left: 12px;
            margin: 0.5em 0;
            color: #5d554b;
          }
          #${s} .rich-html-chunk img {
            border-radius: 0.75rem;
            max-width: 100%;
            height: auto;
            margin: 1.25rem auto;
            display: block;
          }
          #${s} .rich-html-chunk img:not([width]):not([style*="width"]) {
            width: auto;
          }
          #${s} .rich-html-chunk video {
            border-radius: 0.75rem;
            width: auto;
            max-width: 100%;
            max-height: 85vh;
            height: auto;
            margin: 1.25rem auto;
            display: block;
          }
          #${s} .rich-html-chunk a[data-sni-mention="true"] {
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
          #${s} .rich-html-chunk a[data-sni-mention="true"]:hover {
            background: #e2e8f0 !important;
          }
          #${s} .rich-html-chunk a:not([data-sni-mention="true"]) {
            color: #7a4b25;
            text-decoration: underline;
            font-weight: 600;
          }
          #${s} .rich-html-chunk strong,
          #${s} .rich-html-chunk b {
            font-weight: 700;
          }
          #${s} .rich-html-chunk ul.wd-arrow-list,
          #${s} .rich-html-chunk ul.arrow-list {
            list-style: none;
            padding-left: 0.3em;
          }
          #${s} .rich-html-chunk ul.wd-arrow-list > li::before,
          #${s} .rich-html-chunk ul.arrow-list > li::before {
            content: '\\27A4';
            color: #7a4b25;
            margin-right: 0.55em;
            font-size: 0.85em;
          }
          ${o?`
            #${s} .rich-html-chunk {
              font-family: '${o}', sans-serif;
            }
          `:``}
        `}),(()=>{let t=e=>e.map(e=>{if(e.type===`columns`)return(0,_.jsx)(`div`,{className:`my-5 flex flex-col md:flex-row items-stretch gap-4 w-full`,style:{width:`100%`},children:e.columns.map(e=>(0,_.jsx)(`div`,{className:`min-w-0 w-full`,style:{flex:`${e.weight} 1 0%`,minWidth:0},children:t(e.segments)},e.key))},e.key);if(e.type===`embed`)return(0,_.jsx)(`div`,{className:`my-5`,children:(0,_.jsx)(y,{url:e.url,aspectRatio:e.aspectRatio||``,customWidth:e.customWidth||``,align:e.align||`center`})},e.key);if(e.type===`bookmark`)return(0,_.jsx)(`div`,{className:`my-5 ${e.align===`right`?`ml-auto mr-0`:e.align===`center`?`mx-auto`:`mr-auto ml-0`}`,style:e.customWidth?{width:e.customWidth,maxWidth:`100%`}:void 0,children:(0,_.jsx)(b,{url:e.url})},e.key);if(e.type===`callout`){let t={blue:`bg-sky-50/90 border-sky-200 text-slate-800`,amber:`bg-amber-50/90 border-amber-200 text-slate-900`,emerald:`bg-emerald-50/90 border-emerald-200 text-slate-800`,rose:`bg-rose-50/90 border-rose-200 text-slate-800`,slate:`bg-slate-50 border-slate-200 text-slate-800`};return(0,_.jsxs)(`div`,{className:`my-5 flex items-start gap-3.5 px-4 py-3.5 rounded-xl border ${t[e.tone]||t.slate}`,children:[(0,_.jsx)(`span`,{className:`text-xl leading-none select-none shrink-0 mt-0.5`,children:e.icon}),(0,_.jsx)(`div`,{className:`rich-html-chunk flex-1 min-w-0`,dangerouslySetInnerHTML:{__html:e.html}})]},e.key)}return(0,_.jsx)(`div`,{className:`rich-html-chunk`,dangerouslySetInnerHTML:{__html:e.html}},e.key)});return t(e)})()]})}let u=e=>{if(!e)return null;let t=e.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);return t?t[1]:null},d=e=>{if(!e)return null;let t=e.match(/vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/([^/]*)\/videos\/|album\/(\d+)\/video\/|video\/|)(\d+)(?:$|\/|\?)/);return t?t[3]:null},f=e.split(`
`),p=e=>{if(!e)return null;let n=/\[(.*?)\]\((.*?)\)/g,r=[],i=0,a;for(;(a=n.exec(e))!==null;)a.index>i&&r.push({type:`text`,val:e.substring(i,a.index)}),r.push({type:`link`,label:a[1],url:a[2]}),i=a.index+a[0].length;return i<e.length&&r.push({type:`text`,val:e.substring(i)}),r.map((e,n)=>{if(e.type===`link`){let r=e.url.startsWith(`http`);return(0,_.jsxs)(`a`,{href:e.url,target:r?`_blank`:`_self`,rel:r?`noreferrer`:``,className:`text-[#C59B27] hover:underline font-bold inline-flex items-center gap-1 mx-0.5 break-words`,children:[(0,_.jsx)(`span`,{children:e.label}),r&&(0,_.jsx)(t,{className:`w-3.5 h-3.5 inline shrink-0`})]},n)}let r=e.val.split(/(\*\*.*?\*\*|\*.*?\*|==.*?==)/g);return(0,_.jsx)(`span`,{children:r.map((e,t)=>e?e.startsWith(`**`)&&e.endsWith(`**`)?(0,_.jsx)(`strong`,{className:`font-extrabold text-[#0F294A]`,children:e.slice(2,-2)},t):e.startsWith(`==`)&&e.endsWith(`==`)?(0,_.jsx)(`span`,{className:`font-bold text-[#0F294A]`,children:e.slice(2,-2)},t):e.startsWith(`*`)&&e.endsWith(`*`)?(0,_.jsx)(`em`,{className:`italic text-slate-700`,children:e.slice(1,-1)},t):e:null)},n)})},x=[],S=null;return f.forEach(e=>{let t=e.trim();if(!t)S&&=(x.push(S),null);else if(t.startsWith(`http://`)||t.startsWith(`https://`)){S&&=(x.push(S),null);let e=u(t);if(e){x.push({type:`video`,provider:`youtube`,url:t,embedUrl:`https://www.youtube-nocookie.com/embed/${e}`});return}let n=d(t);if(n){x.push({type:`video`,provider:`vimeo`,url:t,embedUrl:`https://player.vimeo.com/video/${n}`});return}let r=v(t);if(r.type===`audio`||r.type===`spotify`||r.type===`pdf`||r.type===`image`||r.type===`video-file`){x.push({type:`embed`,url:t,info:r});return}x.push({type:`bookmark`,url:t})}else if((t.toLowerCase().startsWith(`[embed](`)||t.toLowerCase().startsWith(`[video](`))&&t.endsWith(`)`)){S&&=(x.push(S),null);let e=t.slice(8,-1).trim();x.push({type:`embed`,url:e})}else if(t.toLowerCase().startsWith(`[bookmark](`)&&t.endsWith(`)`)){S&&=(x.push(S),null);let e=t.slice(11,-1).trim();x.push({type:`bookmark`,url:e})}else if(t.startsWith(`# `))S&&=(x.push(S),null),x.push({type:`h1`,content:t.slice(2)});else if(t.startsWith(`## `))S&&=(x.push(S),null),x.push({type:`h2`,content:t.slice(3)});else if(t.startsWith(`### `))S&&=(x.push(S),null),x.push({type:`h3`,content:t.slice(4)});else if(t.startsWith(`> `))S&&=(x.push(S),null),x.push({type:`quote`,content:t.slice(2)});else if(t===`---`||t===`***`)S&&=(x.push(S),null),x.push({type:`hr`});else if(t.startsWith(`![`)&&t.includes(`](`)){S&&=(x.push(S),null);let e=t.match(/!\[(.*?)\]\((.*?)\)/);e&&x.push({type:`image`,alt:e[1],url:e[2]})}else t.startsWith(`- `)||t.startsWith(`* `)?(S&&S.type===`ul`||(S&&x.push(S),S={type:`ul`,items:[]}),S.items.push(t.slice(2))):/^\d+\.\s/.test(t)?(S&&S.type===`ol`||(S&&x.push(S),S={type:`ol`,items:[]}),S.items.push(t.replace(/^\d+\.\s/,``))):(S&&=(x.push(S),null),x.push({type:`p`,content:t}))}),S&&x.push(S),(0,_.jsxs)(`div`,{id:s,className:`rich-content-container space-y-5 text-[#050b14] font-medium text-base sm:text-lg lg:text-xl leading-relaxed sm:leading-loose ${n&&!o?`font-telugu`:``} ${r}`,style:l,children:[(0,_.jsx)(`style`,{children:`
        #${s} {
          color: #050b14 !important;
          font-weight: 550;
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
          text-rendering: optimizeLegibility;
        }
        #${s} p,
        #${s} li,
        #${s} td,
        #${s} blockquote {
          color: #050b14 !important;
          font-weight: 550 !important;
          line-height: 1.9 !important;
        }
        ${o?`
          #${s},
          #${s} *,
          #${s} p,
          #${s} span,
          #${s} div,
          #${s} h1,
          #${s} h2,
          #${s} h3,
          #${s} h4,
          #${s} h5,
          #${s} h6,
          #${s} li,
          #${s} blockquote {
            font-family: '${o}', sans-serif !important;
          }
        `:``}
      `}),x.map((e,t)=>{switch(e.type){case`video`:return(0,_.jsx)(y,{url:e.url||e.embedUrl},t);case`bookmark`:return(0,_.jsx)(b,{url:e.url},t);case`embed`:return(0,_.jsx)(y,{url:e.url},t);case`h1`:return(0,_.jsx)(`h2`,{className:`text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-extrabold text-[#0F294A] pt-4 pb-2 border-b border-slate-200 leading-tight ${n?`font-krishna`:`font-serif`}`,children:p(e.content)},t);case`h2`:return(0,_.jsx)(`h3`,{className:`text-xl sm:text-2xl md:text-3xl lg:text-4xl font-bold text-[#C59B27] pt-3 pb-2 leading-tight ${n?`font-krishna`:`font-serif`}`,children:p(e.content)},t);case`h3`:return(0,_.jsx)(`h4`,{className:`text-lg sm:text-xl md:text-2xl font-bold text-slate-900 pt-2 pb-1`,children:p(e.content)},t);case`quote`:return(0,_.jsx)(`blockquote`,{className:`my-4 p-5 sm:p-7 rounded-2xl sm:rounded-3xl bg-amber-50/70 border-l-4 sm:border-l-6 border-[#C59B27] text-slate-800 font-medium italic shadow-xs text-base sm:text-lg lg:text-xl`,children:(0,_.jsxs)(`div`,{className:`flex items-start gap-3`,children:[(0,_.jsx)(`span`,{className:`text-[#C59B27] text-3xl sm:text-4xl font-serif leading-none select-none`,children:`“`}),(0,_.jsx)(`div`,{className:`flex-1 not-italic font-normal`,children:p(e.content)})]})},t);case`ul`:return(0,_.jsx)(`ul`,{className:`list-disc list-outside pl-6 space-y-2 my-3 text-base sm:text-lg`,children:e.items.map((e,t)=>(0,_.jsx)(`li`,{className:`pl-1`,children:p(e)},t))},t);case`ol`:return(0,_.jsx)(`ol`,{className:`list-decimal list-outside pl-6 space-y-2 my-3 font-medium text-base sm:text-lg`,children:e.items.map((e,t)=>(0,_.jsx)(`li`,{className:`pl-1 font-normal`,children:p(e)},t))},t);case`image`:return(0,_.jsxs)(`figure`,{className:`my-6 w-fit max-w-full mx-auto rounded-2xl overflow-hidden border border-slate-200 shadow-xs`,children:[(0,_.jsx)(`img`,{src:e.url,alt:e.alt,className:`w-auto max-w-full h-auto block mx-auto`}),e.alt&&(0,_.jsx)(`figcaption`,{className:`text-center text-xs sm:text-sm text-slate-500 py-2.5 px-3 bg-slate-50 border-t border-slate-100`,children:e.alt})]},t);case`hr`:return(0,_.jsx)(`hr`,{className:`my-8 border-slate-200`},t);default:return(0,_.jsx)(`p`,{className:`leading-relaxed sm:leading-loose`,children:p(e.content)},t)}})]})}export{v as a,y as i,x as n,h as o,b as r,g as s,S as t};