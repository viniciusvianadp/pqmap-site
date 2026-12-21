const $ = id => document.getElementById(id)
const en = document.documentElement.lang === 'en'
const base = new URL('.', document.currentScript.src)
const fmt = new Intl.NumberFormat(en ? 'en' : 'pt-BR', {minimumFractionDigits: 4, maximumFractionDigits: 4})
async function load(file) {
  const response = await fetch(new URL(file,base))
  if (!response.ok) throw Error(file)
  return response
}
async function init() {
  const [rows,buffer] = await Promise.all([load('nettle.json').then(r=>r.json()),load('nettle.bin').then(r=>r.arrayBuffer())])
  const vectors = new Float32Array(buffer)
  if (vectors.length !== rows.length*896) throw Error('size')
  const entries = rows.map(([name,address,code,old],i)=>({name,address,code,old,v:vectors.subarray(i*896,(i+1)*896)}))
  const queries = entries.filter(r=>r.old).sort((a,b)=>a.name.localeCompare(b.name))
  const gallery = entries.filter(r=>!r.old)
  const filter=$('hide-short')
  let visible
  function updateQueries(){
    const select=$('query')
    const previous=select.value
    // Count semicolons as a length heuristic for this frozen pseudocode set.
    visible=filter.checked ? queries.filter(q=>q.code.split(';').length>3) : queries
    select.replaceChildren(...visible.map(q=>new Option(q.name,q.name)))
    select.value=visible.some(q=>q.name===previous) ? previous : 'nettle_blowfish_encrypt'
    $('query-count').textContent=en
      ? `${visible.length} of ${queries.length} query functions shown`
      : `${visible.length} de ${queries.length} funções de consulta visíveis`
    if(select.value!==previous) search()
  }
  const linked=$('link-scroll')
  const panes=[$('source'),$('candidate')]
  const synced=new WeakMap()
  function align(pane,other){
    other.scrollTop=pane.scrollTop
    other.scrollLeft=pane.scrollLeft
    synced.set(other,[other.scrollTop,other.scrollLeft])
  }
  panes.forEach((pane,i)=>pane.addEventListener('scroll',()=>{
    const expected=synced.get(pane)
    synced.delete(pane)
    if(expected && expected[0]===pane.scrollTop && expected[1]===pane.scrollLeft) return
    if(linked.checked) align(pane,panes[1-i])
  }))
  linked.onchange=()=>{if(linked.checked) align(...panes)}
  $('query').disabled=false
  function show(id,r) {
    $(id+'Title').textContent=r.name
    $(id+'Address').textContent='0x'+r.address
    $(id).textContent=r.code.trim()
    $(id).scrollTop=0
    $(id).scrollLeft=0
  }
  function search(){
    const query=visible[$('query').selectedIndex]
    show('source',query)
    for (const r of gallery) {
      let dot=0
      for(let j=0;j<896;j++) dot+=query.v[j]*r.v[j]
      r.score=dot
    }
    const ranked=gallery.slice().sort((a,b)=>b.score-a.score)
    const rank=ranked.findIndex(r=>r.name===query.name)+1
    $('answer').open=false
    $('truth').textContent=rank ? (en?'Same symbol at rank #':'Mesmo símbolo na posição #')+rank+' · '+query.name : (en?'No matching symbol':'Símbolo ausente')
    $('hits').replaceChildren()
    ranked.slice(0,5).forEach((r,i)=>{
      const button=document.createElement('button')
      button.type='button'
      for(const value of [i+1,r.name,fmt.format(r.score)]){
        const span=document.createElement('span')
        span.textContent=value
        button.append(span)
      }
      button.onclick=()=>{
        for(const item of $('hits').children) item.setAttribute('aria-pressed',String(item===button))
        show('candidate',r)
        if(linked.checked) align(...panes)
      }
      $('hits').append(button)
    })
    $('hits').firstChild.click()
    $('status').textContent=en?'Top 5 of 263 · Select a row to compare code.':'5 de 263 · Selecione uma linha para comparar o código.'
  }
  $('query').onchange=search
  filter.onchange=updateQueries
  filter.disabled=false
  updateQueries()
}
init().catch(()=>{$('status').textContent=en?'Could not load the data. Reload to retry.':'Erro ao carregar os dados. Recarregue a página.'})

// Colab can fetch the notebook directly once the site is published.
if (location.hostname === 'viniciusvianadp.github.io') {
  $('colab').href='https://colab.research.google.com/github/viniciusvianadp/pqmap-site/blob/main/docs/PQMap-Demo.ipynb'
  $('upload').hidden=true
}
