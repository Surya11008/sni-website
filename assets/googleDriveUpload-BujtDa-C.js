import{S as e,_ as t,f as n,n as r,s as i,v as a}from"./firebase-vendor-FO3C5H9B.js";import{r as o}from"./config-Dpluydl9.js";var s=`admin11008@gmail.com`,c=`site_settings`,l=`google_drive`,u=`sni_admin_drive_token`,d=`sni_admin_drive_token_exp`,f={targetEmail:s,folderName:`SNI`,folderId:``,appsScriptUrl:``,clientId:``,enabled:!0},p=!1,m=new Set;function h(){if(!p){p=!0;try{i(a(o,c,l),e=>{e.exists()&&(f={targetEmail:s,folderName:`SNI`,...e.data()},m.forEach(e=>{try{e(f)}catch{}}))},e=>{console.warn(`Google Drive config listener warning:`,e?.message||e)})}catch(e){console.warn(`Failed to init Google Drive config listener:`,e)}}}h();function g(e){return h(),m.add(e),e(f),()=>m.delete(e)}async function _(t){let r={targetEmail:s,folderName:`SNI`,...t,updatedAt:e()};return await n(a(o,c,l),r,{merge:!0}),f={...f,...r},f}function v(){if(typeof window>`u`)return``;let e=sessionStorage.getItem(u)||``,t=Number(sessionStorage.getItem(d)||`0`);return!e||t&&Date.now()>t?``:e}async function y(e,t={}){if(typeof e==`string`&&e.startsWith(`data:`)){let n=e.match(/^data:([^;]+);base64,(.+)$/);if(!n)throw Error(`Invalid base64 data URL.`);let r=t.mimeType||n[1]||`application/octet-stream`,i=n[2],a=r.split(`/`)[1]?.replace(/[^a-z0-9]/gi,``)||`bin`,o=t.fileName||`sni_upload_${Date.now()}.${a}`,s=atob(i),c=new Uint8Array(s.length);for(let e=0;e<s.length;e++)c[e]=s.charCodeAt(e);let l=new Blob([c],{type:r});return{base64Data:i,mimeType:r,fileName:o,blob:l,size:l.size}}if(e instanceof Blob){let n=t.fileName||typeof e.name==`string`&&e.name||`sni_upload_${Date.now()}`,r=t.mimeType||e.type||`application/octet-stream`,i=await new Promise((t,n)=>{let r=new FileReader;r.onload=e=>t(e.target?.result||``),r.onerror=()=>n(Error(`Failed to read file for Drive upload.`)),r.readAsDataURL(e)}),a=String(i).indexOf(`base64,`);return{base64Data:a>=0?String(i).slice(a+7):``,mimeType:r,fileName:n,blob:e,size:e.size}}throw Error(`Unsupported file input for Google Drive upload.`)}function b(e,t=``,n=``){let r=String(t).startsWith(`image/`)||/\.(jpg|jpeg|png|gif|webp|svg|bmp|heic|heif|avif)$/i.test(n),i=String(t).startsWith(`video/`)||/\.(mp4|webm|ogg|mov|m4v|mkv|avi|flv|wmv|3gp)$/i.test(n),a=String(t).startsWith(`audio/`)||/\.(mp3|wav|m4a|aac|ogg|flac|wma|opus|amr)$/i.test(n),o=`https://drive.google.com/file/d/${e}/view`,s=`https://drive.google.com/file/d/${e}/preview`,c=`https://drive.google.com/uc?export=download&id=${e}`,l=`https://lh3.googleusercontent.com/d/${e}=s2400`,u=o;return r?u=l:i?u=`${o}?sni_type=video`:a&&(u=`${o}?sni_type=audio`),{fileId:e,url:u,webViewLink:o,previewUrl:s,directUrl:c,thumbnailUrl:l,isImage:r,isVideo:i,isAudio:a}}async function x(e,t,n=``){let r=[`mimeType='application/vnd.google-apps.folder'`,`name='${String(t).replace(/'/g,`\\'`)}'`,`trashed=false`];n?r.push(`'${n}' in parents`):r.push(`'root' in parents`);let i=await fetch(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(r.join(` and `))}&fields=files(id,name)&pageSize=1`,{headers:{Authorization:`Bearer ${e}`}});if(i.ok){let e=await i.json();if(e.files&&e.files.length>0)return e.files[0].id}let a={name:t,mimeType:`application/vnd.google-apps.folder`,...n?{parents:[n]}:{}},o=await fetch(`https://www.googleapis.com/drive/v3/files?fields=id,name`,{method:`POST`,headers:{Authorization:`Bearer ${e}`,"Content-Type":`application/json`},body:JSON.stringify(a)});if(!o.ok)throw Error(`Failed to create SNI folder in Google Drive.`);return(await o.json()).id}async function S(e,t,n=``){let r=f.folderId||await x(e,`SNI`),i=r;n&&n.trim()&&n.trim()!==`SNI`&&(i=await x(e,n.trim(),r));let a={name:t.fileName,mimeType:t.mimeType,parents:[i]},o=`sni_drive_boundary_${Date.now()}`,s=new Blob([`--${o}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,JSON.stringify(a),`\r\n--${o}\r\nContent-Type: ${t.mimeType}\r\n\r\n`,t.blob,`\r\n--${o}--`],{type:`multipart/related; boundary=${o}`}),c=await fetch(`https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink`,{method:`POST`,headers:{Authorization:`Bearer ${e}`},body:s});if(!c.ok){let e=await c.text();throw Error(`Google Drive OAuth upload failed: ${e}`)}let l=await c.json();return await fetch(`https://www.googleapis.com/drive/v3/files/${l.id}/permissions`,{method:`POST`,headers:{Authorization:`Bearer ${e}`,"Content-Type":`application/json`},body:JSON.stringify({role:`reader`,type:`anyone`})}).catch(()=>{}),r&&r!==f.folderId&&_({folderId:r}).catch(()=>{}),{...b(l.id,t.mimeType,t.fileName),folderId:r,folderName:`SNI`,storedInDrive:!0,method:`oauth`}}async function C(e,t,n=``){let r=await fetch(e,{method:`POST`,headers:{"Content-Type":`text/plain;charset=utf-8`},redirect:`follow`,body:JSON.stringify({action:`upload`,targetEmail:s,folderName:`SNI`,folderId:f.folderId||``,subFolder:(n||``).trim(),fileName:t.fileName,mimeType:t.mimeType,base64Data:t.base64Data})});if(!r.ok)throw Error(`Apps Script upload failed with status ${r.status}`);let i=await r.json();if(!i?.ok||!i?.fileId)throw Error(i?.error||`Apps Script did not return a Drive fileId.`);return i.folderId&&i.folderId!==f.folderId&&_({folderId:i.folderId}).catch(()=>{}),{...b(i.fileId,t.mimeType,t.fileName),folderId:i.folderId||f.folderId||``,folderName:`SNI`,storedInDrive:!0,method:`apps_script`}}async function w(n,i,a){try{await r(t(o,`drive_uploads`),{fileName:i.fileName,mimeType:i.mimeType,size:i.size||0,fileId:n.fileId,folderId:n.folderId||``,folderName:`SNI`,subFolder:a||``,url:n.url,webViewLink:n.webViewLink,ownerEmail:s,createdAt:e()})}catch{}}async function T(e,{fileName:t=``,mimeType:n=``,subFolder:r=`Uploads`,fallbackDataUrl:i=``}={}){let a=(f?.appsScriptUrl||``).trim(),o=v();if(!a&&!o)return{url:i||(typeof e==`string`?e:``),storedInDrive:!1};try{let i=await y(e,{fileName:t,mimeType:n}),s=a?await C(a,i,r):await S(o,i,r);return w(s,i,r),s}catch(t){return console.warn(`SNI Google Drive upload fallback triggered:`,t?.message||t),{url:i||(typeof e==`string`?e:``),storedInDrive:!1,error:t?.message||`Drive upload failed`}}}var E=`// SNI Website Google Drive Uploader (Owner: ${s})
// Deploy as Web App -> Execute as: Me (${s}) -> Who has access: Anyone

function getOrCreateFolder_(parent, name) {
  var it = parent.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  return parent.createFolder(name);
}

function doGet() {
  var root = getOrCreateFolder_(DriveApp.getRootFolder(), 'SNI');
  return ContentService.createTextOutput(JSON.stringify({
    ok: true,
    owner: '${s}',
    folderName: 'SNI',
    folderId: root.getId(),
    folderUrl: root.getUrl()
  })).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    var payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var rootName = payload.folderName || 'SNI';
    var rootFolder = null;
    if (payload.folderId) {
      try { rootFolder = DriveApp.getFolderById(payload.folderId); } catch (err) {}
    }
    if (!rootFolder) {
      rootFolder = getOrCreateFolder_(DriveApp.getRootFolder(), rootName);
    }

    if (payload.action === 'ensureFolder') {
      return ContentService.createTextOutput(JSON.stringify({
        ok: true,
        folderName: rootFolder.getName(),
        folderId: rootFolder.getId(),
        folderUrl: rootFolder.getUrl()
      })).setMimeType(ContentService.MimeType.JSON);
    }

    var targetFolder = rootFolder;
    if (payload.subFolder) {
      targetFolder = getOrCreateFolder_(rootFolder, String(payload.subFolder).trim());
    }

    var bytes = Utilities.base64Decode(payload.base64Data || '');
    var blob = Utilities.newBlob(
      bytes,
      payload.mimeType || 'application/octet-stream',
      payload.fileName || ('sni_upload_' + Date.now())
    );
    var file = targetFolder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

    return ContentService.createTextOutput(JSON.stringify({
      ok: true,
      fileId: file.getId(),
      fileName: file.getName(),
      folderId: rootFolder.getId(),
      folderName: rootFolder.getName(),
      webViewLink: 'https://drive.google.com/file/d/' + file.getId() + '/view'
    })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({
      ok: false,
      error: err && err.message ? err.message : String(err)
    })).setMimeType(ContentService.MimeType.JSON);
  }
}
`;export{T as a,g as i,s as n,_ as r,E as t};