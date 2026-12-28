"""Traz para a biblioteca uma versão da família tipográfica do Coritiba (Coxa Sans e Coxa Serif).

Uso, a cada versão nova das fontes:

    pip install fonttools brotli
    python scripts/converter-fontes.py "<pasta com os OTF de Coxa Sans e Coxa Serif>"

O que grava:

    src/assets/fonts/*.woff2      as fontes que a biblioteca distribui (web)
    src/assets/fonts/fontes.json  famílias, versões, pesos e o sha256 de cada OTF de origem
    demo/public/fontes/*.zip      os OTF de cada família, para o download do playground

Nenhum glifo e nenhuma tabela são retirados: no WOFF2 muda só a embalagem, e o zip leva os
OTF como vieram. Rodar de novo com a mesma pasta dá os mesmos arquivos, byte a byte.
Se a versão nova trouxer um estilo a mais (ou a menos), ajuste também as regras @font-face
em src/styles/coxa-fonts.css.
"""
import hashlib
import json
import sys
import zipfile
from datetime import datetime, timedelta
from pathlib import Path

from fontTools.ttLib import TTFont

FAMILIAS = ("Coxa Sans", "Coxa Serif")
RAIZ = Path(__file__).resolve().parent.parent
WOFF2 = RAIZ / "src" / "assets" / "fonts"
PACOTES = RAIZ / "demo" / "public" / "fontes"


def data_da_fonte(fonte: TTFont) -> tuple:
    """Data gravada na própria fonte (head.modified conta segundos desde 1904)."""
    d = datetime(1904, 1, 1) + timedelta(seconds=fonte["head"].modified)
    return (max(d.year, 1980), d.month, d.day, d.hour, d.minute, d.second - d.second % 2)


def main() -> int:
    if len(sys.argv) != 2:
        print(__doc__)
        return 2
    origem = Path(sys.argv[1])
    arquivos = sorted(origem.rglob("*.otf"), key=lambda p: p.name)
    if not arquivos:
        print(f"Nenhum .otf em {origem}")
        return 1

    WOFF2.mkdir(parents=True, exist_ok=True)
    PACOTES.mkdir(parents=True, exist_ok=True)
    familias = {nome: {"nome": nome, "versoes": set(), "copyright": "", "fontes": [], "otf": []} for nome in FAMILIAS}

    for arq in arquivos:
        # sem recalcular a data: a mesma origem dá sempre o mesmo WOFF2 (git sem ruído)
        fonte = TTFont(str(arq), recalcTimestamp=False)
        nomes = fonte["name"]
        familia = nomes.getDebugName(16) or nomes.getDebugName(1)
        if familia not in familias:
            print(f"IGNORADO {arq.name}: família {familia!r} não é da marca")
            continue
        os2 = fonte["OS/2"]
        fam = familias[familia]
        fam["versoes"].add((nomes.getDebugName(5) or "").replace("Version ", "").strip())
        fam["copyright"] = (nomes.getDebugName(0) or "").strip()
        fam["otf"].append((arq, data_da_fonte(fonte)))

        saida = WOFF2 / f"{arq.stem}.woff2"
        fonte.flavor = "woff2"
        fonte.save(str(saida))
        fam["fontes"].append({
            "arquivo": saida.name,
            "estilo": nomes.getDebugName(17) or nomes.getDebugName(2),
            "peso": os2.usWeightClass,
            "italico": bool(os2.fsSelection & 1),
            "origem": arq.name,
            "sha256_origem": hashlib.sha256(arq.read_bytes()).hexdigest(),
            "bytes": saida.stat().st_size,
        })
        print(f"{arq.name:30} -> {saida.name:30} {saida.stat().st_size:>7} bytes")

    for velho in PACOTES.glob("Coxa-*.zip"):
        velho.unlink()

    manifesto = []
    for fam in familias.values():
        if not fam["fontes"]:
            print(f"ATENÇÃO: nenhum arquivo de {fam['nome']} na pasta")
            continue
        if len(fam["versoes"]) != 1:
            print(f"ERRO: {fam['nome']} veio com mais de uma versão: {sorted(fam['versoes'])}")
            return 1
        versao = fam["versoes"].pop()
        pacote = PACOTES / f"{fam['nome'].replace(' ', '-')}-{versao}.zip"
        with zipfile.ZipFile(pacote, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
            for arq, data in fam["otf"]:
                info = zipfile.ZipInfo(arq.name, date_time=data)
                info.compress_type = zipfile.ZIP_DEFLATED
                info.create_system = 0
                info.external_attr = 0
                z.writestr(info, arq.read_bytes(), compresslevel=9)
        fam["fontes"].sort(key=lambda f: (f["peso"], f["italico"]))
        manifesto.append({
            "nome": fam["nome"],
            "versao": versao,
            "copyright": fam["copyright"],
            "pacote": pacote.name,
            "bytes_pacote": pacote.stat().st_size,
            "fontes": fam["fontes"],
        })
        print(f"{pacote.name}: {len(fam['otf'])} OTF, {pacote.stat().st_size} bytes")

    (WOFF2 / "fontes.json").write_text(
        json.dumps({"familias": manifesto}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    gravadas = {f["arquivo"] for fam in manifesto for f in fam["fontes"]}
    for nome in sorted({p.name for p in WOFF2.glob("*.woff2")} - gravadas):
        print(f"ATENÇÃO: {nome} está em {WOFF2.name}/ mas não veio nesta conversão")
    print(f"{len(gravadas)} fontes em {WOFF2}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
