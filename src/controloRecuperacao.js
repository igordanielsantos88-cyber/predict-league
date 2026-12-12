export function criarControloRecuperacao(auth) {
  let atual = null

  // Subscrever ao criar o cliente: o evento pode chegar antes do primeiro efeito React.
  // Conserva apenas a identidade em memória; uma sessão comum nunca cria este marcador.
  auth.onAuthStateChange((evento, sessao) => {
    const id = sessao?.user?.id ?? null
    if (evento === 'PASSWORD_RECOVERY' && id) atual = Object.freeze({ id })
    else if (evento === 'SIGNED_OUT' || !id || (atual && atual.id !== id)) atual = null
  })

  return {
    obter: () => atual,
    async confirmar(recuperacao) {
      if (!recuperacao || atual !== recuperacao) return false
      const { data, error } = await auth.getUser()
      return !error && data?.user?.id === recuperacao.id && atual === recuperacao
    },
    concluir(recuperacao) {
      if (atual === recuperacao) atual = null
    },
  }
}
