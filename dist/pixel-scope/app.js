const el=id=>document.getElementById(id)
const src=el('src'), dst=el('dst'), slider=el('slider')
const modes=[
 ['灰階','亮度偏移',-100,100,0,'先排除色彩干擾。向右拉可提高整張圖的亮度。'],
 ['固定二值化','灰階門檻',0,255,150,'比門檻暗的像素變黑。門檻愈高，黑色區域愈多。'],
 ['局部二值化','局部偏移量',0,60,12,'依附近亮度分離紙張與墨跡。向右拉可減少雜點，也可能擦掉淡字。'],
 ['邊緣偵測','梯度門檻',0,600,110,'Sobel 找出亮度變化大的輪廓。門檻愈高，留下的邊緣愈少。']
]
let w,h,gray,sum,mode=2,request=0
let ready=false,busy=false,valid=false
const video=el('video')
let stream=null,frameTimer=null
function controls(){
 for(const id of ['note','bill','open','camera']) el(id).disabled=!ready
 for(const control of [slider,el('reset'),...el('modes').children]) control.disabled=busy||!gray
 el('save').disabled=busy||!valid
}
function libraryError(){
 if(ready)return
 el('notice').textContent='OpenCV.js 尚未就緒，請檢查網路並使用支援 WebAssembly 的瀏覽器。'
 el('retry').hidden=false
}
const timeout=setTimeout(libraryError,30000)
function waitForCV(){
 if(!window.cv)return libraryError()
 if(typeof cv.Mat!=='function'){
  if(performance.now()>120000)return libraryError()
  setTimeout(waitForCV,50)
  return
 }
 clearTimeout(timeout)
 ready=true
 el('retry').hidden=true
 load('note.jpg')
}
function select(i){
 mode=i
 const [name,label,min,max,value,hint]=modes[i]
 Object.assign(slider,{min,max,value})
 el('param').textContent=label
 el('title').textContent='處理結果 · '+name
 el('hint').textContent=hint
 Array.from(el('modes').children).forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
 render()
}
modes.forEach(([name],i)=>{
 const b=document.createElement('button')
 b.disabled=true
 b.textContent=name
 b.onclick=()=>select(i)
 el('modes').append(b)
})
// 所有 OpenCV 矩陣都只在同步運算期間存在，連例外路徑也要釋放。
function withMats(work){
 const mats=[]
 function keep(mat){mats.push(mat);return mat}
 try{return work(keep)}
 finally{for(const mat of mats.reverse())mat.delete()}
}
function prepare(img){
 const width=img.videoWidth||img.naturalWidth, height=img.videoHeight||img.naturalHeight
 if(!width||!height)throw Error('無法取得影像尺寸')
 const scale=Math.min(1,(img===video?720:1600)/Math.max(width,height))
 w=Math.max(1,Math.round(width*scale))
 h=Math.max(1,Math.round(height*scale))
 if(src.width!==w)src.width=w
 if(src.height!==h)src.height=h
 const ctx=src.getContext('2d',{willReadFrequently:true})
 ctx.fillStyle='white'
 ctx.fillRect(0,0,w,h)
 ctx.drawImage(img,0,0,w,h)
 gray=withMats(keep=>{
  const rgba=keep(cv.imread(src)), mono=keep(new cv.Mat())
  cv.cvtColor(rgba,mono,cv.COLOR_RGBA2GRAY)
  return mono.data.slice()
 })
 sum=null
 el('size').textContent=w+' × '+h
 render()
}
// 積分圖只在局部模式建立，拖曳滑桿時沿用；最外側預留零列、零欄。
function integral(){
 sum=new Uint32Array((w+1)*(h+1))
 for(let y=0;y<h;y++){
  let row=0
  for(let x=0;x<w;x++){
   row+=gray[y*w+x]
   sum[(y+1)*(w+1)+x+1]=sum[y*(w+1)+x+1]+row
  }
 }
}
function localThreshold(data,v){
 if(!sum)integral()
 const s=w+1
 for(let y=0;y<h;y++){
  const t=Math.max(0,y-15),b=Math.min(h,y+16)
  for(let x=0;x<w;x++){
   const l=Math.max(0,x-15),r=Math.min(w,x+16),i=y*w+x
   const mean=(sum[b*s+r]-sum[b*s+l]-sum[t*s+r]+sum[t*s+l])/((r-l)*(b-t))
   data[i]=gray[i]<mean-v?0:255
  }
 }
}
function processImage(keep,v){
 const input=keep(new cv.Mat(h,w,cv.CV_8UC1))
 input.data.set(gray)
 const output=keep(new cv.Mat(h,w,cv.CV_8UC1))
 if(mode===0)input.convertTo(output,cv.CV_8U,1,v)
 // THRESH_BINARY 使用嚴格大於，因此整數門檻減一，讓等於 v 的像素為白。
 if(mode===1)cv.threshold(input,output,v-1,255,cv.THRESH_BINARY)
 if(mode===2)localThreshold(output.data,v)
 if(mode===3){
  const gx=keep(new cv.Mat()),gy=keep(new cv.Mat()),mag=keep(new cv.Mat())
  cv.Sobel(input,gx,cv.CV_32F,1,0,3,1,0,cv.BORDER_REPLICATE)
  cv.Sobel(input,gy,cv.CV_32F,0,1,3,1,0,cv.BORDER_REPLICATE)
  cv.magnitude(gx,gy,mag)
  cv.threshold(mag,mag,v,255,cv.THRESH_BINARY_INV)
  mag.convertTo(output,cv.CV_8U)
 }
 cv.imshow(dst,output)
 const black=gray.length-cv.countNonZero(output)
 el('stat').textContent=mode?'黑色 '+(100*black/gray.length).toFixed(1)+'%':'256 階'
}
function render(){
 const v=Number(slider.value)
 el('val').textContent=v
 if(!gray)return
 valid=false
 try{
  withMats(keep=>processImage(keep,v))
  valid=true
 }catch(e){
  console.error(e)
  dst.width=dst.width
  el('stat').textContent=''
  stopCamera()
  el('error').textContent='無法處理，請切換模式或載入較小圖片。'
 }
 controls()
}
function markSource(source){
 for(const id of ['note','bill'])el(id).setAttribute('aria-pressed',source===id+'.jpg')
}
function stopCamera(){
 clearTimeout(frameTimer)
 if(stream)stream.getTracks().forEach(t=>t.stop())
 stream=null
 video.srcObject=null
 el('camera').textContent='開啟攝影機'
 el('camera').setAttribute('aria-pressed','false')
 el('notice').textContent=''
 busy=false
 controls()
}
function startInput(message){
 stopCamera()
 busy=true
 el('error').textContent=''
 el('notice').textContent=message
 controls()
 return ++request
}
function inputFailed(message){
 stopCamera()
 el('error').textContent=message+(valid?' 已保留上一張影像。':' 請選擇範例或載入圖片。')
}
async function load(source){
 const token=startInput('正在讀取圖片…')
 let url
 try{
  if(source instanceof File){
   if(!['image/jpeg','image/png','image/webp'].includes(source.type)||source.size>15*1024*1024)
    return inputFailed('請選擇 15 MB 以內的 JPG、PNG 或 WebP 圖片。')
   const head=new Uint8Array(await source.slice(0,12).arrayBuffer())
   if(token!==request)return
   const magic=String.fromCharCode(...head)
   if(!(magic.startsWith('\xff\xd8\xff')||magic.startsWith('\x89PNG\r\n\x1a\n')||
      (magic.startsWith('RIFF')&&magic.slice(8,12)==='WEBP')))
    return inputFailed('圖片內容與格式不符。')
   url=URL.createObjectURL(source)
  }
  const img=new Image()
  img.src=url||source
  await img.decode()
  if(token!==request)return
  markSource(source)
  busy=false
  el('notice').textContent=url?'已載入 '+source.name:''
  prepare(img)
 }catch(e){
  if(token===request)inputFailed('圖片無法讀取。')
 }finally{if(url)URL.revokeObjectURL(url)}
}
async function camera(){
 if(stream||el('camera').getAttribute('aria-pressed')==='true'){
  ++request
  stopCamera()
  return
 }
 const token=startInput('等待攝影機權限。按「取消」可返回。')
 el('camera').textContent='取消'
 el('camera').setAttribute('aria-pressed','true')
 try{
  const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false})
  if(token!==request){media.getTracks().forEach(t=>t.stop());return}
  stream=media
  video.srcObject=media
  media.getVideoTracks()[0].onended=()=>{
   if(stream===media)inputFailed('攝影機連線已中斷。')
  }
  await video.play()
  if(token!==request||stream!==media)return
  busy=false
  markSource('')
  el('camera').textContent='定格並關閉'
  el('notice').textContent='即時預覽中。按「定格並關閉」保留畫面，再調整或下載。'
  function frame(){
   if(stream!==media)return
   try{
    if(video.readyState>=2)prepare(video)
    if(stream===media)frameTimer=setTimeout(frame,100)
   }catch(e){inputFailed('無法取得攝影機畫面。')}
  }
  frame()
 }catch(e){
  if(token===request)inputFailed('無法開啟攝影機，請確認裝置、HTTPS 與權限，或改用圖片。')
 }
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&el('camera').getAttribute('aria-pressed')==='true'){
  ++request
  stopCamera()
 }
})
window.addEventListener('pagehide',()=>{++request;stopCamera()})
el('camera').onclick=camera
el('file').onchange=e=>{
 if(e.target.files.length)load(e.target.files[0])
 e.target.value=''
}
el('open').onclick=()=>el('file').click()
for(const id of ['note','bill'])el(id).onclick=()=>load(id+'.jpg')
slider.oninput=render
el('reset').onclick=()=>select(mode)
el('save').onclick=()=>{
 if(!valid||busy)return
 const name='PixelScope-'+modes[mode][0]+'-'+slider.value+'.png'
 dst.toBlob(blob=>{
  if(!blob){el('error').textContent='下載失敗，請改用較小的圖片。';return}
  const a=document.createElement('a')
  a.download=name
  a.href=URL.createObjectURL(blob)
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  el('notice').textContent='已產生 '+name+'，請查看瀏覽器下載項目。'
 },'image/png')
}
select(2)
controls()
