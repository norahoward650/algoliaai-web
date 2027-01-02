const $ = s => document.querySelector(s)
const menu = $('#menu')
menu.onclick = () => menu.setAttribute('aria-expanded',menu.getAttribute('aria-expanded') !== 'true')
document.addEventListener('click', e => {
  if(e.target !== menu) menu.setAttribute('aria-expanded',false)
})
const dialog = $('dialog'), form = $('form'), feedback = $('form p[role]'), email = $('#email')
document.querySelectorAll('.demo').forEach(button => button.onclick = () => dialog.showModal())
$('#close').onclick = () => dialog.close()
dialog.addEventListener('click', e => {
  const box = dialog.getBoundingClientRect()
  if(e.target === dialog && (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)) dialog.close()
})
document.addEventListener('keydown', e => {
  if(e.key === 'Escape') menu.setAttribute('aria-expanded', false)
})
form.oninput = e => {
  e.target.removeAttribute('aria-invalid')
  feedback.textContent = ''
  email.hidden = true
}
form.onsubmit = e => {
  e.preventDefault()
  const inputs = [...form.querySelectorAll('input')]
  const values = inputs.map(el => el.value.trim())
  const errors = [values[0].length<2, !inputs[1].validity.valid || !values[1].includes('.'), !values[2]]
  inputs.forEach((el,i) => el.setAttribute('aria-invalid',errors[i]))
  const bad = errors.indexOf(true)
  if(bad>=0){
    feedback.textContent = ['Enter your full name.','Enter a valid work email.','Enter your company.'][bad]
    inputs[bad].focus()
    return
  }
  feedback.textContent = 'Request ready. Use your email app to send it to demo@algoliaai.com.'
  email.href = 'mailto:demo@algoliaai.com?subject=Demo%20request&body='+encodeURIComponent('Please contact me about a demo.\n'+values.join('\n'))
  email.hidden = false
}
function buttons(group, callback){
  const list = [...group.querySelectorAll('button:not(.copy)')]
  list.forEach((b,i) => b.onclick = () => {
    list.forEach(item => item.setAttribute('aria-pressed',item===b))
    callback(i)
  })
}
document.querySelectorAll('.copy').forEach(btn => {
  const icon = btn.innerHTML
  btn.onclick = async () => {
    const pre = btn.closest('.dark').querySelector('pre')
    try{
      await navigator.clipboard.writeText(pre.textContent)
      btn.textContent = 'Copied'
    }catch{
      const range = document.createRange()
      range.selectNodeContents(pre)
      getSelection().removeAllRanges()
      getSelection().addRange(range)
      btn.textContent = 'Selected'
    }
    setTimeout(()=> btn.innerHTML=icon,1300)
  }
})
function paint(pre,source){
  pre.replaceChildren()
  for(const token of source.split(/("(?:\\.|[^"\\])*"(?=:)|"(?:\\.|[^"\\])*"|\b\d+(?:\.\d+)?\b)/g)){
    if(!/^["0-9]/.test(token)){pre.append(token);continue}
    const node = document.createElement(token.startsWith('"') ? 'b':'em')
    node.textContent = token
    pre.append(node)
  }
  for(const el of pre.querySelectorAll('b')){
    if(el.nextSibling?.textContent.startsWith(':')) el.style.color='#8cb9ff'
  }
  pre.scrollTop=0
}
if($('#billing')){
  buttons($('#billing'),annual=>{
    $('#price').textContent = annual?'$40':'$50'
    $('#cycle').textContent = annual?'$480 billed annually':'Billed monthly'
  })
  const snippets = [
`const query = {
  query: "wireless",
  category: "Audio"
};

const response = await fetch("/search?" +
  new URLSearchParams(query));
console.log(await response.json());`,
`import requests

params = {
    "query": "wireless",
    "category": "Audio"
}
result = requests.get("http://localhost:8000/search",
                      params=params, timeout=5)
print(result.json())`,
`curl -G "http://localhost:8000/search" \\
  --data-urlencode "query=wireless" \\
  --data-urlencode "category=Audio"`]
  const show = i=>paint($('#code'),snippets[i])
  buttons($('.dev .tabs'),show)
  show(0)
}

const categories = ['All','Audio','Cameras','Watches','Mice']
const catalog = [
 ['Wireless Headphones','Noise cancelling · Midnight black',299],
 ['Studio Wireless Headphones','Over-ear · Soft ivory',249],
 ['Wireless On-Ear Headphones','Bluetooth · Navy blue',149],
 ['Travel Headphones','Wired · Copper finish',89],
 ['Mirrorless Camera','Wireless transfer · 24 MP',899],
 ['Instant Camera','Film · Travel edition',129],
 ['Compact Camera','Optical zoom · Blue',359],
 ['Retro Camera','Manual focus · Copper',549],
 ['Sport Watch','Wireless charging · GPS',219],
 ['Classic Watch','Ceramic band · Ivory',189],
 ['Dive Watch','Waterproof · Ocean blue',349],
 ['Trail Watch','Travel maps · GPS',279],
 ['Wireless Mouse','Silent clicks · Graphite',59],
 ['Office Mouse','Wireless Bluetooth · Pearl',49],
 ['Gaming Mouse','Wired · Blue',79],
 ['Travel Mouse','Compact · Copper',39]
].map(([name,description,price],id)=>({id:id+1,name,category:categories[1+Math.floor(id/4)],price,description}))
function distance(a,b){
  let row = [...Array(b.length+1).keys()]
  for(let i=0;i<a.length;i++){
    const next=[i+1]
    for(let j=0;j<b.length;j++)
      next.push(Math.min(row[j+1]+1,next[j]+1,row[j]+Number(a[i]!==b[j])))
    row=next
  }
  return row[b.length]
}
function rank(word,term){
  if(word===term)return 4
  if(word.includes(term))return 3
  const tolerance=term.length>=7?2:term.length>=4?1:0
  if(!tolerance || Math.abs(word.length-term.length)>tolerance)return 0
  const edits=distance(word,term)
  return edits<=tolerance?3-edits:0
}
function highlight(source,terms){
  return source.replace(/[a-z0-9]+/gi,word=>{
    const term=terms.find(t=>rank(word.toLowerCase(),t))
    if(!term)return word
    const index=word.toLowerCase().indexOf(term)
    if(index<0)return '<mark>'+word+'</mark>'
    return word.slice(0,index)+'<mark>'+word.slice(index,index+term.length)+'</mark>'+word.slice(index+term.length)
  })
}
if($('#query')){
  const input=$('#query'), sort=$('#sort'), filters=$('#filters'), results=$('#results')
  let category=0, preview=0, response, request
  const showJSON=()=>paint($('#json'),JSON.stringify(preview?request:response,null,2))
  function search(){
    const start=performance.now()
    const terms=input.value.toLowerCase().match(/[a-z0-9]+/g)||[]
    const matches=[]
    for(const product of catalog){
      if(category && product.category!==categories[category]) continue
      const words=[product.name,product.description,product.category].join(' ').toLowerCase().match(/[a-z0-9]+/g)
      const scores=terms.map(t=>Math.max(...words.map(w=>rank(w,t))))
      if(scores.every(Boolean))matches.push({product,score:scores.reduce((a,b)=>a+b,0)})
    }
    const order=sort.selectedIndex
    matches.sort((a,b)=>order?(a.product.price-b.product.price)*(order===1?1:-1):b.score-a.score)
    const hits=matches.map(m=>m.product)
    const ms=Math.max(.1,Math.ceil((performance.now()-start)*10)/10)
    request={query:input.value,category:categories[category],sort:sort.value}
    response={query:input.value,nbHits:hits.length,processingTimeMS:ms,hits}
    $('#count').innerHTML=hits.length+' result'+(hits.length===1?'':'s')+' <span>ϟ '+ms+' ms</span>'
    results.innerHTML=hits.map(p=>`<div class="result"><img src="./_assets/item${p.id-1}.svg" alt=""><div><strong>${highlight(p.name,terms)}</strong><p>${highlight(p.description,terms)}</p></div><b>$${p.price}</b></div>`).join('') || '<p>No matching products. Try a shorter query or another category.</p><button class="sample">Show all products</button>'
    if(!hits.length) results.querySelector('button').onclick=()=>reset('')
    results.scrollTop=0
    showJSON()
  }
  filters.innerHTML=categories.map((c,i)=>`<button aria-pressed="${!i}">${c}</button>`).join('')
  buttons(filters,i=>{category=i;search()})
  buttons($('.split .tabs'),i=>{preview=i;showJSON()})
  input.oninput=sort.onchange=search
  function reset(value){
    input.value=value
    sort.selectedIndex=0
    filters.firstChild.click()
    input.focus()
  }
  if($('#reset')) $('#reset').onclick=()=>reset('')
  document.querySelectorAll('article .sample').forEach(btn=>btn.onclick=()=>reset(btn.textContent))
  document.addEventListener('keydown',e=>{
    if(e.key==='/'&&!dialog.open&&!document.activeElement.matches('input, textarea, select, [contenteditable=true]')){
      e.preventDefault()
      input.focus()
      input.select()
    }
  })
  search()
}
