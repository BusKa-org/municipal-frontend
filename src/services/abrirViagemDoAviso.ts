/**
 * Demo: toque nos avisos de localização do ônibus. Abre os detalhes da viagem (onde ficam os
 * botões de compartilhar e de pedir) e, no aviso de previsão, já pede a localização aos colegas.
 */
import { navigationRef } from '../navigation/currentRoute';
import { unwrapItems } from '../types';
import { aguardarCondicao } from '../utils/aguardarCondicao';
import { acaoDoAviso, mensagemDoPedido } from '../utils/colaborativa';
import { alunoService } from './alunoService';
import { pedirLocalizacao } from './compartilharLocalizacao';

// O Toast.js tipa os métodos só como Function (JSDoc).
type Toast = Record<'success' | 'info' | 'warning', Function>;
type Mensagem = { messageId?: string; data?: Record<string, string> };

// O mesmo aviso pode chegar de novo (getInitialNotification volta a responder depois de um novo
// login na mesma sessão do app): cada um é tratado uma vez só.
const jaTratados = new Set<string>();
type Rota = { id?: string };

export async function abrirViagemDoAviso(
  mensagem: Mensagem | null | undefined,
  toast: Toast,
): Promise<void> {
  const acao = acaoDoAviso(mensagem?.data);
  if (!acao) return;
  if (mensagem?.messageId) {
    if (jaTratados.has(mensagem.messageId)) return;
    jaTratados.add(mensagem.messageId);
  }
  try {
    // App aberto pelo toque: a navegação pode ainda não estar montada.
    const pronta = await aguardarCondicao({
      verificar: async () => navigationRef.isReady(),
      tentativas: 20,
      esperaMs: 250,
    });
    const [viagens, rotas] = await Promise.all([
      alunoService.listarViagens({ limit: 10 }),
      alunoService.listarMinhasRotas(),
    ]);
    const viagem = viagens.find((v) => String(v.id) === acao.viagemId);
    const rota = (unwrapItems(rotas) as Rota[]).find((r) => viagem && r.id === viagem.rota_id);
    if (pronta && viagem && rota) {
      (navigationRef.navigate as (tela: string, params: object) => void)('DetalheViagem', {
        rota,
        viagem,
      });
    }
    if (acao.pedir) {
      const resultado = mensagemDoPedido(await pedirLocalizacao(acao.viagemId));
      toast[resultado.tipo as 'success' | 'info'](resultado.texto);
    }
  } catch {
    toast.warning('Não foi possível abrir a viagem agora.');
  }
}
