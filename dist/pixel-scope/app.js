const el=id=>document.getElementById(id)
const src=el('src'), dst=el('dst'), slider=el('slider')
const modes=[
 ['灰階','亮度偏移',-100,100,0,'先排除色彩干擾。向右拉可提高整張圖的亮度。'],
 ['固定二值化','灰階門檻',0,255,150,'比門檻暗的像素變黑。門檻愈高，黑色區域愈多。'],
 ['局部二值化','局部偏移量',0,60,12,'依附近亮度分離紙張與墨跡。向右拉可減少雜點，也可能擦掉淡字。'],
 ['邊緣偵測','梯度門檻',0,600,110,'Sobel 找出亮度變化大的輪廓。門檻愈高，留下的邊緣愈少。']
]
let w,h,gray,sum,mode=2,request=0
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
 b.textContent=name
 b.onclick=()=>select(i)
 el('modes').append(b)
})
function prepare(img){
 const scale=Math.min(1,1600/Math.max(img.width,img.height))
 w=Math.max(1,Math.round(img.width*scale))
 h=Math.max(1,Math.round(img.height*scale))
 src.width=dst.width=w
 src.height=dst.height=h
 const ctx=src.getContext('2d',{willReadFrequently:true})
 ctx.fillStyle='white'
 ctx.fillRect(0,0,w,h)
 ctx.drawImage(img,0,0,w,h)
 const pixels=ctx.getImageData(0,0,w,h).data
 gray=new Uint8ClampedArray(w*h)
 // 積分圖多一列和一欄零，方便計算靠近邊界的矩形總和。
 sum=new Uint32Array((w+1)*(h+1))
 for(let y=0;y<h;y++){
  let row=0
  for(let x=0;x<w;x++){
   const i=y*w+x,p=4*i
   gray[i]=.299*pixels[p]+.587*pixels[p+1]+.114*pixels[p+2]
   row+=gray[i]
   sum[(y+1)*(w+1)+x+1]=sum[y*(w+1)+x+1]+row
  }
 }
 el('size').textContent=w+' × '+h
 render()
}
function localMean(x,y){
 const l=Math.max(0,x-15),r=Math.min(w,x+16)
 const t=Math.max(0,y-15),b=Math.min(h,y+16),s=w+1
 return (sum[b*s+r]-sum[b*s+l]-sum[t*s+r]+sum[t*s+l])/((r-l)*(b-t))
}
function sobel(x,y){
 const l=Math.max(0,x-1),r=Math.min(w-1,x+1)
 const a=Math.max(0,y-1)*w,b=y*w,c=Math.min(h-1,y+1)*w
 const gx=gray[a+r]+2*gray[b+r]+gray[c+r]-gray[a+l]-2*gray[b+l]-gray[c+l]
 const gy=gray[c+l]+2*gray[c+x]+gray[c+r]-gray[a+l]-2*gray[a+x]-gray[a+r]
 return Math.sqrt(gx*gx+gy*gy)
}
function render(){
 const v=Number(slider.value)
 el('val').textContent=v
 if(!gray)return
 const ctx=dst.getContext('2d'),out=ctx.createImageData(w,h)
 let black=0
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,g=gray[i]
  let z
  if(mode===0)z=g+v
  if(mode===1)z=g<v?0:255
  if(mode===2)z=g<localMean(x,y)-v?0:255
  if(mode===3)z=sobel(x,y)>v?0:255
  if(z===0)black++
  out.data[4*i]=out.data[4*i+1]=out.data[4*i+2]=z
  out.data[4*i+3]=255
 }
 ctx.putImageData(out,0,0)
 el('stat').textContent=mode?'黑色 '+(100*black/(w*h)).toFixed(1)+'%':'256 階'
}
function load(source){
 const token=++request,img=new Image()
 el('error').textContent=''
 img.onload=()=>{
  if(token!==request)return
  prepare(img)
  for(const id of ['note','bill'])el(id).setAttribute('aria-pressed',source===id+'.jpg')
 }
 img.onerror=()=>{if(token===request)el('error').textContent='圖片無法讀取，請重新選圖或載入範例。'}
 if(source instanceof File){
  if(!['image/jpeg','image/png','image/webp'].includes(source.type)||source.size>15*1024*1024){
   el('error').textContent='請選擇 15 MB 以內的 JPG、PNG 或 WebP 圖片。'
   return
  }
  const reader=new FileReader()
  reader.onload=()=>img.src=reader.result
  reader.onerror=img.onerror
  reader.readAsDataURL(source)
 }else img.src=source
}
el('file').onchange=e=>{
 if(e.target.files.length)load(e.target.files[0])
 e.target.value=''
}
el('open').onclick=()=>el('file').click()
for(const id of ['note','bill'])el(id).onclick=()=>load(id+'.jpg')
slider.oninput=render
el('reset').onclick=()=>select(mode)
el('save').onclick=()=>{
 if(!gray){el('error').textContent='請先載入圖片。';return}
 const a=document.createElement('a')
 a.download='PixelScope-'+modes[mode][0]+'-'+slider.value+'.png'
 a.href=dst.toDataURL()
 a.click()
}
select(2)
load('note.jpg')
