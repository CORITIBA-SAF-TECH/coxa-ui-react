import { useEffect, useState } from 'react';
import { Button, CopyButton, Segmented, formatBytes, t } from '../../src/index.js';
import { DocsSection, SubSection, Demo, CodeBlock } from '../DocsBlocks.jsx';
/* famílias, versões e pesos saem do manifesto gravado por scripts/converter-fontes.py:
   trocar a versão das fontes atualiza esta seção sozinha */
import manifesto from '../../src/assets/fonts/fontes.json';

const PAPEL = {
  'Coxa Sans': {
    classe: 'text-sans', variavel: '--font-sans', papel: 'Fonte da interface',
    texto: 'Títulos, menus, botões, formulários, tabelas e todo o texto corrido.'
  },
  'Coxa Serif': {
    classe: 'text-serif', variavel: '--font-serif', papel: 'Destaques',
    texto: 'Para destacar um trecho: uma chamada, uma citação, um título especial.'
  }
};

/* os zips ficam em demo/public/fontes (dev e build do playground) */
const pacote = nome => `${import.meta.env.BASE_URL}fontes/${nome}`;
const retos = fam => fam.fontes.filter(f => !f.italico);

/* símbolos do clube, na área de uso privado das duas famílias */
const SIMBOLOS = Array.from({ length: 8 }, (_, i) => 0xE000 + i);
const hex = c => c.toString(16).toUpperCase();

function Familia({ fam }) {
  const p = PAPEL[fam.nome];
  return (
    <div className="tpg-card">
      <div className={`tpg-aa ${p.classe}`} translate="no" aria-hidden="true">Aa</div>
      <div className="tpg-card-txt">
        <strong className={p.classe} translate="no">{fam.nome}</strong>
        <small>{p.papel}</small>
        <p>{p.texto}</p>
        <p className="tpg-card-pesos" translate="no">
          {retos(fam).map(f => `${f.estilo} ${f.peso}`).join(' · ')}
        </p>
        <div className="tpg-card-ftr">
          <Button as="a" href={pacote(fam.pacote)} download variant="secondary" size="sm" icon="download">
            {t('Baixar {familia}', { familia: fam.nome })}
          </Button>
          <small>{t('{n} arquivos OTF, {tamanho}', { n: fam.fontes.length, tamanho: formatBytes(fam.bytes_pacote) })}</small>
        </div>
        <small className="tpg-credito" translate="no">{fam.nome} {fam.versao} · {fam.copyright}</small>
      </div>
    </div>
  );
}

function Pesos({ fam }) {
  const classe = PAPEL[fam.nome].classe;
  return (
    <div className="demo-panel">
      <div className="demo-panel-title" translate="no">{fam.nome}</div>
      {retos(fam).map(f => (
        <div key={f.peso} className="tpg-peso">
          <small translate="no">{f.estilo}<br /><code>{f.peso}</code></small>
          <div className={classe} style={{ fontWeight: f.peso }} translate="no">
            <span translate="no">Coritiba Foot Ball Club</span>
            <span translate="no" style={{ fontStyle: 'italic' }}>Alto da Glória, 1909</span>
          </div>
        </div>
      ))}
    </div>
  );
}

export function SecTipografia() {
  const [titulos, setTitulos] = useState('sans');

  /* a troca vale para a página inteira (a variável fica no <html>) e se desfaz ao sair */
  useEffect(() => {
    const raiz = document.documentElement;
    if (titulos === 'serif') raiz.style.setProperty('--font-title', 'var(--font-serif)');
    else raiz.style.removeProperty('--font-title');
    return () => raiz.style.removeProperty('--font-title');
  }, [titulos]);

  return (
    <DocsSection id="tipografia" icon="typography" title="Tipografia"
      desc="A CoxaUI usa a família tipográfica do Coritiba. A Coxa Sans é a fonte de toda a interface, títulos incluídos; a Coxa Serif fica disponível para destaques. As fontes vêm junto com o CSS da biblioteca: não há nada para instalar nem configurar no sistema.">
      <SubSection title="As duas famílias">
        <div className="tpg-grid">
          {manifesto.familias.map(fam => <Familia key={fam.nome} fam={fam} />)}
        </div>
        <p className="docs-note">
          Coxa Sans e Coxa Serif são fontes do Coritiba Foot Ball Club. Para usar fora dos sistemas, em
          apresentações, documentos e peças de design, baixe os arquivos OTF e instale no computador.
          Nos sistemas não é preciso instalar nada: a biblioteca já entrega as fontes.
        </p>
      </SubSection>

      <SubSection title="Pesos e estilos">
        <div className="demo-cols">
          {manifesto.familias.map(fam => <Pesos key={fam.nome} fam={fam} />)}
        </div>
        <p className="docs-note">Todo peso tem itálico. O navegador só baixa os pesos que a tela usa.</p>
      </SubSection>

      <SubSection title="Variáveis de fonte">
        <table className="docs-table">
          <thead><tr><th>Variável</th><th>Fonte</th><th>Onde entra</th></tr></thead>
          <tbody>
            <tr><td><code>--font-sans</code></td><td translate="no">Coxa Sans</td><td>Texto da interface. É a fonte da página inteira.</td></tr>
            <tr><td><code>--font-title</code></td><td translate="no">Coxa Sans</td><td>Títulos: h1 a h6, o título da página no cabeçalho, o do modal e o do drawer.</td></tr>
            <tr><td><code>--font-serif</code></td><td translate="no">Coxa Serif</td><td>Destaques. Vai bem em texto grande; em texto pequeno e em números, prefira a Coxa Sans.</td></tr>
            <tr><td><code>--font-mono</code></td><td>Do sistema</td><td>Código e identificadores.</td></tr>
          </tbody>
        </table>
        <CodeBlock>{`/* no CSS do sistema, use a variável, nunca o nome da fonte */
.meu-destaque { font-family: var(--font-serif); }

/* no JSX, as classes prontas */
<p className="text-serif">Campeão brasileiro de 1985</p>   /* .text-sans · .text-serif · .text-mono */`}</CodeBlock>
        <p className="docs-note">
          Nesta versão das fontes os algarismos não têm largura fixa: o 1 é mais estreito que os outros.
          Em colunas de valores, alinhe os números à direita.
        </p>
      </SubSection>

      <SubSection title="Fonte dos títulos">
        <Demo code={`/* padrão da biblioteca: títulos em Coxa Sans, como o resto da interface */
:root { --font-title: var(--font-sans); }

/* um sistema que prefira os títulos em Coxa Serif troca uma linha no seu CSS */
:root { --font-title: var(--font-serif); }`}>
          <div className="demo-gap">
            <Segmented value={titulos} onChange={setTitulos} options={[
              { value: 'sans', label: <span translate="no">Coxa Sans</span> },
              { value: 'serif', label: <span translate="no">Coxa Serif</span> }
            ]} />
          </div>
          <h2 className="tpg-titulo-demo">Títulos de novembro</h2>
          <p className="docs-note">
            O padrão é a Coxa Sans. A troca vale para esta página inteira: role a tela para ver os outros
            títulos em Coxa Serif.
          </p>
        </Demo>
      </SubSection>

      <SubSection title="Símbolos do clube">
        <Demo code={`{/* o símbolo é uma letra da fonte: pega a cor e o tamanho do texto */}
<span className="text-sans" aria-hidden="true">{'\\uE001'}</span>

/* no CSS */
.meu-selo::before { font-family: var(--font-sans); content: "\\E001"; }`}>
          <div className="tpg-simbolos">
            {SIMBOLOS.map(c => (
              <div key={c} className="tpg-simbolo">
                <span className="text-sans" translate="no" aria-hidden="true">{String.fromCodePoint(c)}</span>
                <code>U+{hex(c)}</code>
                <CopyButton text={String.fromCodePoint(c)} title="Copiar símbolo" />
              </div>
            ))}
          </div>
          <p className="docs-note">
            As duas famílias trazem oito símbolos do clube, do U+E000 ao U+E007. Leitor de tela não os lê:
            use sempre ao lado de um texto, ou com um aria-label no elemento de fora.
          </p>
        </Demo>
      </SubSection>
    </DocsSection>
  );
}
