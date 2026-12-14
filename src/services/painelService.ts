// Demo: resumo de acompanhamento (GET /v1/painel/dados). O servidor só responde à conta autorizada.
import { api } from '../api/client';

export type PainelAluno = {
  nome: string;
  desde: string | null;
  situacao: string;
  ultimo_uso: string | null;
  plataforma: string | null;
  versao_app: string | null;
};
export type PainelViagem = {
  horario: string;
  rota: string;
  status: string;
  confirmados: number;
  compartilharam: number;
  viram_mapa: number;
  ultima_posicao: string | null;
};
export type PainelRelato = { quando: string | null; quem: string; tipo: string; tela: string | null; mensagem: string };
export type PainelFalha = { quem: string; chamada: string; vezes: number; ultima: string | null };
export type PainelDados = {
  gerado_em: string;
  convites: { contagem: Record<string, number>; aguardando: { nome: string; enviado_em: string | null }[] };
  alunos: PainelAluno[];
  viagens: PainelViagem[];
  relatos: PainelRelato[];
  falhas: PainelFalha[];
};

export async function buscarPainel(): Promise<PainelDados> {
  const resposta = await api.get<PainelDados>('/painel/dados');
  return resposta.data;
}
