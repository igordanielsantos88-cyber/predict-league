import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export function useConsulta(rpc, parametros, versao, pronta = true) {
  const chave = JSON.stringify(parametros)
  const [resposta, setResposta] = useState(null)

  useEffect(() => {
    if (!pronta) return
    const pedido = new AbortController()
    async function carregar() {
      const { data, error } = await supabase.rpc(rpc, JSON.parse(chave)).abortSignal(pedido.signal)
      if (!pedido.signal.aborted) setResposta({ chave, versao, data, error: Boolean(error) })
    }
    void carregar()
    return () => pedido.abort()
  }, [rpc, chave, versao, pronta])

  return pronta && resposta?.chave === chave && resposta.versao === versao ? resposta : null
}
