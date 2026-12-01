# PhotoCraft no NeivaPoints

PhotoCraft 0.23.1 é o quarto aplicativo padrão, depois de Word, Excel e PowerPoint. Abre em tela cheia, sem barra superior adicional. Uma faixa inferior de 36 px mantém Voltar à esquerda e um menu discreto de modos gráficos Automático, WebGL e CPU à direita, sem sobrepor ferramentas nativas. A interface nativa é configurada em português pelo campo `interface.language` das preferências locais, preservando os demais campos válidos. Se o armazenamento estiver bloqueado, o editor pode continuar com o idioma padrão.

## Distribuição e compactação

Pacote oficial: https://github.com/storytold/photocraft/releases/tag/v0.23.1, `photocraft-web-0.23.1.zip`. SHA-256 conferido: `3a498eb517bca6cec89f9c6b1fc6448269a05428c8a3a4637c16817da157f03c`.

O motor de 39.345.058 bytes foi recompactado de gzip (15.955.518 bytes) para Brotli nível 9 (12.967.797 bytes). Os bytes descompactados mantêm o SHA-256 `9a08a8e05e549665cfa10191368929f264ec7fd2ad6f9961e0da091f4fc7ae88`. O carregador confere esse hash antes de iniciar o motor. Não foram removidas ferramentas nem recompilado o motor.

A distribuição original contém um pequeno inicializador que concatena partes gzip. Ele foi substituído por carregamento direto do motor compactado. Os caminhos ES de importação de snippets em `app/photocraft-web.js` foram corrigidos para `../snippets/`; os nomes de importação usados pelo Wasm permanecem intactos. Isso corrige o caminho quebrado presente no pacote upstream 0.23.1. Os snippets, licenças MIT/Apache, NOTICE e ATTRIBUTION foram preservados.

Quando o servidor envia `Content-Encoding: br`, o navegador já entrega os bytes descompactados. Caso contrário, usa `DecompressionStream('brotli')` quando disponível ou o decodificador local `brotli-dec-wasm` 2.3.0 (aproximadamente 225 KB de JS e Wasm, licenças preservadas). Não depende de CDN nem de consulta ao GitHub durante o uso. O manifesto do decodificador registra sua origem e hashes. `scripts/compact-photocraft.cjs` permite conferir/recriar o pacote; `public/photocraft/manifest.json` registra hashes e adaptações.

O PhotoCraft completo ocupa aproximadamente 13,50 MB. O sistema publicado fica em aproximadamente 61,03 MB. Por autorização do usuário em 30/11/2026, o verificador emite aviso acima de 50.000.000 bytes e erro apenas acima de 100.000.000 bytes. Word, Excel e PowerPoint mantêm seus motores e compactações anteriores.

## Arquivos e persistência

Esta versão oficial do PhotoCraft web não tem a ponte `host=parent`/API JavaScript de documentos usada pelos outros três editores. A adaptação aceita mensagens apenas da janela pai e da mesma origem. A abertura de imagens usa apenas o menu Arquivo → Abrir e o atalho Ctrl+O nativos; o botão e o seletor adicionais do host foram removidos. A ponte de mensagens continua disponível para arquivos enviados pela janela pai, com limite de 50 MiB. A própria importação, suas advertências e a edição são realizadas pelo motor oficial.

Salvar e Exportar usam o mecanismo nativo de downloads. Um PNG importado pode ser salvo como projeto PSD, preservando a estrutura editável. Também há PCraft e outros formatos suportados pelo motor. A integração não promete compatibilidade perfeita com todos os arquivos. AVIF não é anunciado como formato de abertura, pois esta versão não o decodifica.

Não foi simulado salvamento automático de imagens: projetos e imagens não são enviados ao Supabase nem guardados como recentes pelo NeivaPoints. Preferências e presets de pincéis são armazenados pelo próprio PhotoCraft no navegador. O menu inferior Modo gráfico explica que é preciso baixar o trabalho. Antes de sair ou mudar o modo gráfico, o host consulta a proteção nativa `beforeunload` com um evento cancelável; se houver trabalho não confirmado, um diálogo modal pede para salvar primeiro. Não remove documentos nem altera o histórico nativo de desfazer. Como um download pode ser cancelado, o motor trata o salvamento como não confirmado e pode continuar pedindo essa confirmação, mesmo após gerar um download.

## Grade e verificação

Os registros e a ordem relativa dos aplicativos externos não foram alterados. Eles passam a ser exibidos após os quatro aplicativos padrão. Grades anteriormente lotadas são ampliadas visualmente para que a nova posição não oculte o último atalho; o carregamento não corta mais a lista pelo limite anterior. Não há migração ou alteração de tabelas do Supabase.

Teste: `node tests/photocraft-regression.cjs` com Vite em 4187 e Playwright/Edge disponível. Usa dados sintéticos: grade com 33 atalhos preexistentes, carregamento sob demanda, PT-BR, abertura de PNG real, pintura, desfazer/refazer, PSD real, confirmação de saída, controles em cinco resoluções, mensagens forjadas, fallback Brotli local e falha de download. Capturas e resultados em `output/playwright`, fora do pacote publicado.
