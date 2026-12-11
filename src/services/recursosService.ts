import { api } from '../api/client';

export type Recursos = { localizacao_colaborativa?: boolean; beta_tester?: boolean };

// Backend: GET /v1/recursos. Chaves que o servidor liga e desliga sem reiniciar.
export const buscarRecursos = async (): Promise<Recursos> => {
  const resposta = await api.get<Recursos>('/recursos');
  return resposta.data;
};
