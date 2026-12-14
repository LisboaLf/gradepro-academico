# GradePro — Simulador de Semestres e Montador Inteligente de Grade Acadêmica

Aplicação web para planejamento curricular, simulação de semestres futuros, cadastro de turmas com múltiplos horários e montagem automática de grades sem conflitos com balanceamento de dificuldade (1 a 5 estrelas).

## Funcionalidades Principais

- **Fluxograma & Progresso:** Grade completa em 10 períodos com destaque de caminho crítico, índice *Destrava X*, pré/co-requisitos interativos e peso de dificuldade (**1 a 5 ★**) por disciplina.
- **Horários & Turmas:** Cadastro de múltiplas turmas por disciplina com suporte a múltiplos blocos no mesmo dia e parser rápido por texto (`TER 10-12, QUI 10-12, QUI 13-15`).
- **Simulador de Semestres:** Linha do tempo multi-semestre com comparação de cenários, validação em cascata, simulação *Trancar/Reprovar* e média de estrelas por período.
- **Montador de Grade + Otimizador:** Grade semanal visual com detecção de choques, bloqueios pessoais, exportação `.ics` (Google Calendar) e otimizador Branch-and-Bound que:
  - Respeita suas prioridades (`Obrigatória` / `Desejável`),
  - Evita concentrar muitas matérias difíceis (`4–5 ★`) no mesmo semestre,
  - Ordena as opções geradas das **mais fáceis para as mais difíceis**.

---

## Memória Separada do Usuário (Preserva Dados Entre Atualizações)

Seus dados pessoais são armazenados de forma **desacoplada do código e do catálogo padrão**:
- `gradepro:user-profile:v2` — progresso das disciplinas, pesos em estrelas, cenários, turmas customizadas e configurações.
- `gradepro:user-profile:backup:v2` — cópia automática de recuperação contra corrupção acidental.
- `gradepro:catalog-meta:v1` — metadados de versão do catálogo padrão.

Isso significa que novas atualizações no código ou no catálogo do curso **não sobrescrevem seu usuário**. Você também pode usar **Exportar / Importar (.json)** e **Sincronizar Catálogo Padrão** no cabeçalho.

---

## Rodando Localmente

```bash
npm install
npm run dev
```

No Windows, você também pode abrir diretamente com um clique usando `Abrir-GradePro.bat` (que sobe o servidor local otimizado em `http://localhost:4173`) ou gerar um arquivo único portátil com `Gerar-HTML-Compartilhavel.bat`.

### Testes e Build

```bash
npm test
npm run build
```

---

## Como Subir para o GitHub e Compartilhar Online (GitHub Pages)

1. Crie um repositório no GitHub (ex.: `gradepro-academico`).
2. Envie esta pasta para a branch `main` (via **GitHub Desktop**, upload no site do GitHub ou `git push`).
   > **Nota:** `node_modules/`, `dist/` e `GradePro-Portatil.html` já estão ignorados no `.gitignore`.
3. No repositório do GitHub, vá em **Settings → Pages → Build and deployment → Source** e selecione **GitHub Actions**.
4. A cada push na branch `main`, o workflow `.github/workflows/deploy-pages.yml` executará os testes, compilará o projeto e publicará o site automaticamente no link do GitHub Pages.
