import { api } from '../api/client';

export interface ConviteInfo {
  nome: string;
  email: string;
  telefone: string | null;
  instituicao: { id: string; nome: string } | null;
  rota: { id: string; nome: string } | null;
  // Instituições com parada na rota, que o aluno marca no cadastro.
  instituicoesOpcoes: { id: string; nome: string }[];
  // false na demo com DISPENSAR_RESPONSAVEL: o menor entra sem os dados do responsável.
  pedeResponsavel: boolean;
}

export interface ValidarConviteResponse {
  convite: ConviteInfo;
  termos: { versao: string; texto: string };
}

// Formato plano devolvido por POST /convites/aceite/{token}/validar
interface ValidarConviteApi {
  nome: string;
  email: string;
  telefone: string | null;
  instituicao_id: string | null;
  instituicao_nome: string | null;
  rota_id: string | null;
  rota_nome: string | null;
  termos_versao: string;
  termos_texto: string;
  pede_responsavel?: boolean;
  instituicoes_opcoes?: { id: string; nome: string }[];
}

export interface AceitarConviteResponse {
  id: string;
  email: string;
  status: string;
  requer_consentimento_responsavel: boolean;
}

const paraTela = (d: ValidarConviteApi): ValidarConviteResponse => ({
  convite: {
    nome: d.nome,
    email: d.email,
    telefone: d.telefone,
    instituicao: d.instituicao_id ? { id: d.instituicao_id, nome: d.instituicao_nome || '' } : null,
    rota: d.rota_id ? { id: d.rota_id, nome: d.rota_nome || '' } : null,
    pedeResponsavel: d.pede_responsavel !== false,
    instituicoesOpcoes: d.instituicoes_opcoes || [],
  },
  termos: { versao: d.termos_versao, texto: d.termos_texto },
});

export const conviteService = {
  // POST /v1/convites/aceite/{token}/validar (público)
  async validar(token: string, pin: string): Promise<ValidarConviteResponse> {
    const response = await api.post<ValidarConviteApi>(
      `/convites/aceite/${encodeURIComponent(token)}/validar`,
      { pin },
    );
    return paraTela(response.data);
  },

  // POST /v1/convites/codigo/validar (público): pelo app, e-mail e PIN no lugar do link
  async validarPorCodigo(email: string, pin: string): Promise<ValidarConviteResponse> {
    const response = await api.post<ValidarConviteApi>('/convites/codigo/validar', { email, pin });
    return paraTela(response.data);
  },

  // POST /v1/convites/codigo/aceite (público)
  async aceitarPorCodigo(email: string, payload: Record<string, unknown>): Promise<AceitarConviteResponse> {
    const response = await api.post<AceitarConviteResponse>('/convites/codigo/aceite', { ...payload, email });
    return response.data;
  },

  // POST /v1/convites/aceite/{token} (público)
  async aceitar(token: string, payload: Record<string, unknown>): Promise<AceitarConviteResponse> {
    const response = await api.post<AceitarConviteResponse>(
      `/convites/aceite/${encodeURIComponent(token)}`,
      payload,
    );
    return response.data;
  },
};
