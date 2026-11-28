const inteiro = n => Number.isSafeInteger(n) && n >= 0
const lugar = n => n === null || (inteiro(n) && n > 0)
const unico = itens => new Set(itens.map(i => i?.id)).size === itens.length
const falhar = () => { throw new Error('Os dados adicionais do perfil não correspondem à seleção.') }

export function fotoValida(foto) {
  return typeof foto === 'string' && foto.length >= 31 && foto.length <= 100023 &&
    foto.startsWith('data:image/jpeg;base64,') &&
    (foto.length - 23) % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(foto.slice(23))
}

export function validarPerfilCompleto(d, p) {
  if (!d || d.versao !== 1 || d.competicaoId !== p.competicaoId || d.utilizadorId !== p.utilizadorId ||
      d.jogadorId !== p.jogador.id || d.epocaId !== p.epoca.id ||
      (d.foto !== null && !fotoValida(d.foto)) ||
      !d.recordes || !inteiro(d.recordes.sequenciaAcertos) || d.recordes.sequenciaAcertos > p.jogador.pontuados ||
      !lugar(d.recordes.melhorPosicao) || (d.recordes.melhorPosicao !== null && d.recordes.melhorPosicao > p.participantes.length) ||
      !lugar(d.posicaoHistorica) || !Array.isArray(d.jornadasCampeao) || !unico(d.jornadasCampeao) ||
      (p.epoca.teste && (d.jornadasCampeao.length !== 0 || d.posicaoHistorica !== null)) ||
      !Array.isArray(d.carreira) || !unico(d.carreira) || !inteiro(d.titulos)) falhar()
  const oficiais=p.epocas.filter(e=>!e.teste)
  if (d.carreira.length !== oficiais.length) falhar()
  for (const e of d.carreira) {
    const epoca=oficiais.find(v=>v.id===e?.id)
    if (!epoca || e.nome!==epoca.nome || e.estado!==epoca.estado ||
        !['arquivo','jogos','sem-dados'].includes(e.fonte) || typeof e.titulo!=='boolean' ||
        typeof e.legado!=='boolean' || !lugar(e.posicao)) falhar()
    if (e.fonte==='sem-dados') {
      if(e.pontos!==null||e.exatos!==null||e.pontuados!==null||e.posicao!==null||e.titulo) falhar()
    } else if (!['pontos','exatos','pontuados'].every(k=>inteiro(e[k])) || e.exatos>e.pontuados ||
      (e.fonte==='arquivo'&&e.estado!=='completed') ||
      (e.titulo&&(e.fonte!=='arquivo'||e.posicao!==1||e.pontos<=0))) falhar()
  }
  if (d.titulos !== d.carreira.filter(e=>e.titulo).length) falhar()
  const atual=d.carreira.find(e=>e.id===p.epoca.id)
  if ((atual?.posicao??null)!==d.posicaoHistorica ||
    (atual?.fonte==='jogos'&&(atual.pontos!==p.jogador.pontos||atual.exatos!==p.jogador.exatos||atual.pontuados!==p.jogador.pontuados))) falhar()
  for (const c of d.jornadasCampeao) {
    if (!c || !inteiro(c.pontos) || !inteiro(c.exatos) || typeof c.partilhada!=='boolean' ||
       !p.jornadas.some(j=>j.id===c.id&&j.concluida&&j.pontos===c.pontos)) falhar()
  }
  const r=d.rival
  if (r!==null) {
    if (!r || r.id===p.jogador.id || !p.participantes.some(m=>m.id===r.id&&m.nome===r.nome) ||
        !['pontos','pontosJogador','vitorias','empates','derrotas'].every(k=>inteiro(r[k])) ||
        r.pontosJogador!==p.jogador.pontos || !Array.isArray(r.jornadas) || !unico(r.jornadas) ||
        !r.jornadas.every(j=>j&&inteiro(j.pontos)&&inteiro(j.pontosRival)&&p.jornadas.some(v=>v.id===j.id&&v.concluida&&v.pontos===j.pontos)) ||
        r.vitorias!==r.jornadas.filter(j=>j.pontos>j.pontosRival).length ||
        r.empates!==r.jornadas.filter(j=>j.pontos===j.pontosRival).length ||
        r.derrotas!==r.jornadas.filter(j=>j.pontos<j.pontosRival).length) falhar()
  }
  return d
}

// Reencodificação local para JPEG quadrado: não transmite metadados originais,
// não aceita SVG/URLs e só envia a imagem depois de uma ação explícita.
export async function prepararFotografia(file) {
  if (!file || !['image/jpeg','image/png','image/webp','image/avif'].includes(file.type) ||
      file.size <= 0 || file.size > 12*1024*1024) throw new Error('Escolhe uma imagem JPEG, PNG, WebP ou AVIF até 12 MB.')
  const url=URL.createObjectURL(file)
  try {
    const img=new Image()
    const carregada=new Promise((resolve,reject)=>{
      img.onload=resolve
      img.onerror=()=>reject(new Error('Não foi possível abrir esta imagem. Tenta uma fotografia JPEG ou PNG.'))
    })
    img.src=url
    await carregada
    if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>50000000)
      throw new Error('A imagem é demasiado grande. Escolhe uma versão mais pequena.')
    const canvas=document.createElement('canvas')
    canvas.width=256;canvas.height=256
    const ctx=canvas.getContext('2d',{alpha:false})
    if(!ctx)throw new Error('Este navegador não permite preparar a fotografia.')
    ctx.fillStyle='#192638';ctx.fillRect(0,0,256,256)
    const lado=Math.min(img.naturalWidth,img.naturalHeight)
    ctx.drawImage(img,(img.naturalWidth-lado)/2,(img.naturalHeight-lado)/2,lado,lado,0,0,256,256)
    for(const qualidade of [.86,.73,.60,.45,.32]){
      const jpeg=canvas.toDataURL('image/jpeg',qualidade)
      if(fotoValida(jpeg))return jpeg
    }
    throw new Error('Não foi possível reduzir a fotografia. Escolhe outra imagem.')
  } finally {URL.revokeObjectURL(url)}
}
