// Web: sem serviço em primeiro plano.
export const registrarServicoViagem = () => {};
export const iniciarServicoViagem = async () => {};
export const pararServicoViagem = async () => {};
export const tratarDemandaComLogin = async () => {};
export const escutarDemandaPrimeiroPlano = () => () => {};
// Navegador não tem otimização de bateria do Android para pedir isenção.
export const bateriaRestringida = async () => false;
export const abrirAjustesDeBateria = async () => {};
// Permissões de notificação e ajustes do app só existem no Android.
export const pedirPermissaoDeNotificacao = async () => {};
export const abrirAjustesDoApp = async () => {};
