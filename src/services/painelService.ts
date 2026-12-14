// Demo: acompanhamento (GET /v1/painel/dados). O servidor só responde à conta autorizada.
import { api } from '../api/client';

export type PainelAluno = {
  id: string;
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
  posicoes_gps: number;
  inicio_real: string | null;
  fim_real: string | null;
  ultima_posicao: string | null;
};
export type PainelRelato = {
  id: string;
  quando: string | null;
  quem: string;
  tipo: string;
  tela: string | null;
  mensagem: string;
  aparelho: string | null;
  sistema: string | null;
  versao_app: string | null;
  tamanho_tela: string | null;
  tem_imagem: boolean;
};
export type PainelTecnico = {
  eventos: number;
  api: { chamada: string; vezes: number; erros: number; medio_ms: number; max_ms: number }[];
  telas: { tela: string; vezes: number; medio_s: number }[];
  acoes: { acao: string; vezes: number; pessoas: number }[];
  erros: { quando: string; quem: string; nome: string; mensagem: string; versao_app: string | null }[];
  aparelhos: { quem: string; aparelho: string | null; sistema: string | null; versao_app: string | null; plataforma: string | null }[];
  por_hora: number[];
  toques: Record<string, Record<string, number>>;
  linha_do_tempo: { quando: string; tipo: string; nome: string; detalhe: string }[];
};
export type PainelDados = {
  gerado_em: string;
  atencao: { nivel: 'alto' | 'medio'; texto: string }[];
  mapa: {
    horario: string;
    rota: string;
    status: string;
    compartilhando_agora: number;
    onibus: { latitude: number; longitude: number; atualizado_em: string } | null;
    paradas: { id: string; apelido: string; latitude: number; longitude: number; visitado: boolean }[];
  } | null;
  funil: { passo: string; total: number }[];
  comparacao: { usaram_hoje: number; usaram_ontem: number; contas_hoje: number; relatos_hoje: number; relatos_ontem: number };
  convites: { contagem: Record<string, number>; aguardando: { nome: string; enviado_em: string | null }[] };
  alunos: PainelAluno[];
  viagens: PainelViagem[];
  relatos: PainelRelato[];
  tecnico: PainelTecnico;
};
export type PainelFiltro = { dias: number; plataforma: string | null; aluno: string | null };

export async function buscarPainel(filtro: PainelFiltro): Promise<PainelDados> {
  const params: Record<string, string | number> = { dias: filtro.dias };
  if (filtro.plataforma) params.plataforma = filtro.plataforma;
  if (filtro.aluno) params.aluno = filtro.aluno;
  const resposta = await api.get<PainelDados>('/painel/dados', { params });
  return resposta.data;
}

export async function buscarCaptura(relatoId: string): Promise<string> {
  const resposta = await api.get<{ imagem: string }>(`/painel/relatos/${relatoId}/captura`);
  return resposta.data.imagem;
}
