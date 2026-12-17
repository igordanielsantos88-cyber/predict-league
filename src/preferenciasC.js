export const nomeValido = (n) =>
  typeof n === 'string' &&
  [...n.trim()].length >= 2 &&
  [...n.trim()].length <= 32 &&
  !/[<>\p{Cc}]/u.test(n)
export function preferencias(id) {
  try {
    return JSON.parse(localStorage.getItem('pl.c.' + id)) || {}
  } catch {
    return {}
  }
}
export function guardar(id, dados) {
  localStorage.setItem('pl.c.' + id, JSON.stringify(dados))
  document.documentElement.dataset.tema = dados.tema
}
