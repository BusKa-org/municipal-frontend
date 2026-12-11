// O site usa servicoViagem.web.ts no lugar de servicoViagem.ts. Função que existe só no arquivo
// nativo vira "is not a function" no navegador, no meio de um fluxo que já deu certo no servidor
// (a confirmação de presença mostrava erro de conexão depois do 200).
const fs = require('fs');
const path = require('path');

const nomesExportados = arquivo => {
  const texto = fs.readFileSync(path.join(__dirname, arquivo), 'utf8');
  const nomes = [];
  const regra = /^export (?:async )?(?:function|const) ([A-Za-z]+)/gm;
  let achado = regra.exec(texto);
  while (achado) {
    nomes.push(achado[1]);
    achado = regra.exec(texto);
  }
  return nomes;
};

test('o arquivo web de servicoViagem tem tudo o que o nativo exporta', () => {
  const web = nomesExportados('servicoViagem.web.ts');
  const faltando = nomesExportados('servicoViagem.ts').filter(nome => !web.includes(nome));
  expect(faltando).toEqual([]);
});
