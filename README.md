# Proseia

Aplicativo web gratuito de idiomas, sem anúncios. "Proseia" é nome provisório.

**Fase 1:** design, motor de exercícios e a unidade 1 de inglês A1 (5 lições e 1 revisão, 72 exercícios).

**Fase 2:** provas, desbloqueio, certificado em PDF, caderno de erros e revisão espaçada.

**Fase 3A:** inglês A1 completo (8 unidades, 576 exercícios e 256 questões de prova), prova de nível e nivelamento.

**Fase 3B:** unidade 1 de espanhol, italiano, francês e português para estrangeiros, com prova, e troca de curso.

**Fase 3C:** inglês A2 completo (8 unidades, 576 exercícios e 256 questões de prova), prova de nível A2 e descrição de cada nível na trilha. O formato aceita conteúdo até o C2.

**Fase 3D:** inglês B1 completo (8 unidades, 576 exercícios e 256 questões de prova), prova de nível B1 e escrita livre com modelo e lista para conferir. 

**Fase 3E:** inglês B2 completo (8 unidades, 576 exercícios e 256 questões de prova) e prova de nível B2. 

**Fase 3F:** inglês C1 completo (8 unidades, 576 exercícios e 256 questões de prova) e prova de nível C1.

Fase 3G: inglês C2 completo (8 unidades, 576 exercícios e 256 questões de prova) e prova de nível C2. Com isso o curso de inglês vai do A1 ao C2.

**Fase 3H:** espanhol A1 completo (8 unidades, 576 exercícios e 256 questões de prova) e prova de nível A1, com atenção aos falsos cognatos e ao portunhol.

**Fase 3I:** espanhol A2 completo (8 unidades, 576 exercícios e 256 questões de prova) e prova de nível A2. O corretor passou a diferenciar o pretérito do presente quando só o acento muda.

**Fase 3J:** espanhol B1 completo (8 unidades com subjuntivo e escrita livre, 576 exercícios e 256 questões de prova) e prova de nível B1. O corretor passou a diferenciar também "este/esté" e o futuro do imperfeito do subjuntivo ("esperará/esperara").

**Fase 3K:** espanhol B2 completo (8 unidades com orações condicionais, debate, registro formal e informal, expressões idiomáticas e escrita livre, 576 exercícios e 256 questões de prova) e prova de nível B2.
**Fase 3L:** espanhol C1 completo (8 unidades com argumentação culta, relativos, condições e concessões, ironia, discurso relatado, negociação, variedades do espanhol e linguagem literária, 576 exercícios e 256 questões de prova) e prova de nível C1.
**Fase 3M:** espanhol C2 completo (8 unidades com matizes de sentido, provérbios, linguagem jurídica, texto acadêmico, retórica, humor, imprensa e norma culta, 576 exercícios e 256 questões de prova) e prova de nível C2. Com isso o curso de espanhol está completo, do A1 ao C2.

**Fase 3N:** francês A1 completo (8 unidades, 576 exercícios e 256 questões de prova) e prova de nível A1. Italiano e português para estrangeiros seguem só com a unidade 1.

## Rodar

Precisa do Node 22 ou mais novo.

```bash
npm install
npm run dev        # abre em http://localhost:5173
npm test           # testes automáticos
npm run build      # versão final em dist/
```

## Pastas

| Pasta | O que tem |
| --- | --- |
| `content/{idioma}/{nivel}/unidade-{n}.json` | Todo o conteúdo. Um arquivo novo aqui aparece no app sozinho |
| `content/{idioma}/{nivel}/prova-{n}.json` | Banco de questões da prova da unidade |
| `src/certificate` | Certificado em PDF |
| `src/content` | Formato validado com Zod e carregamento |
| `src/engine` | Correção, sessão, nota, provas, SM-2, desbloqueio e sequência de dias. Funções puras, com testes |
| `src/exercises` | Os 12 tipos de exercício |
| `src/screens`, `src/components` | Telas, o tatu Tito e peças de interface |
| `src/i18n` | Interface em PT, EN e ES |
| `src/speech` | Voz e reconhecimento de fala do navegador |
| `src/storage` | IndexedDB |

## Escrever conteúdo

- `accepted` aceita variações entre chaves: `{I am|I'm} from {Brazil|Rio}` vale por 4 respostas. A primeira é a que aparece como solução.
- Não é preciso cadastrar maiúsculas, pontuação nem contrações: o motor já trata.
- `traps` explica um erro específico. `why` é obrigatório: traz a regra e outro exemplo.
- No curso de português, os textos de explicação e as traduções são `{ "en": "...", "es": "..." }`. Os testes conferem as duas versões.
- `npm test` recusa conteúdo com id repetido, opções iguais, peças que não montam a frase ou lacuna sem resposta.
- `write` (escrita livre) só é aceito a partir do B1. Não entra em prova nem na nota da lição: o aluno compara com o modelo.
- O app confere só o formato ao abrir. As conferências pesadas (armadilhas, peças, lacunas) rodam em `npm test`.

## Regras

- **Nota:** conta a primeira tentativa. O que foi errado volta uma vez no fim. Exercício pulado por falta de áudio não entra na conta.
- **Desbloqueio:** concluir uma lição abre a próxima, com qualquer nota.
- **Sequência:** 2 folgas por semana, de segunda a domingo. A terceira falta zera.
- **Prova de unidade:** 15 questões, 70% para passar, sem limite de tempo e sem espera para repetir. Abre com as 6 lições concluídas.
- **Prova de nível:** 40 questões, 45 minutos, 75% no total e 60% por habilidade. Abre com as 8 provas de unidade aprovadas. Quem não passa espera 24 h.
- **Banco:** cada `prova-{n}.json` tem no mínimo 8 questões de leitura, 6 de escuta, 10 de gramática, 6 de escrita e 2 de fala. A prova de nível junta os 8 bancos e só aparece no app quando eles somam 120 questões, sem contar a fala.
- **Nivelamento:** busca binária pelas unidades, com até 12 perguntas em um curso de 8 unidades até 15 em cursos de 16 a 31 e até 18 em cursos de 32 a 63 (2 acertos aprovam a unidade testada, 2 erros reprovam). Abre a unidade indicada, as anteriores e as provas delas, mas nunca pula a prova de nível. Refazer nunca fecha o que já estava aberto.
- **Bônus de fala:** até 3 questões no fim da prova de nível. Cada acerto soma 1 ponto ao total e não conta em nenhuma habilidade.
- **Sem áudio:** o aluno pode tirar a escuta da prova. Ela aparece como não avaliada, no resultado e no certificado.
- **Unidade seguinte:** abre com as lições da anterior concluídas. O nível seguinte abre com a prova de nível.
- **Caderno de erros:** SM-2 com nota automática (acerto 5, acerto com aviso 4, erro 2). Erro de lição volta amanhã, e erro de prova já pode ser revisto no dia.
- **Cursos:** cada um guarda sua própria lição em andamento, progresso, caderno e provas. A sequência de dias é uma só.
- **Apóstrofo:** em inglês, francês e italiano, esquecer o apóstrofo passa com aviso, a não ser que vire outra palavra.
- **Fala:** passa com 70% das palavras reconhecidas. O navegador pode usar um serviço on-line para transcrever.

## Testes de QA (30/12)

- `npm test`: inclui `tests/qa.test.tsx`, um teste por bug corrigido e os cenários de nota no limite, acentos e troca de idioma.
- `python3 tests/browser/qa.py` (com `npm run build` e `npx vite preview --port 4173`): toque duplo, tela de 320 px e falta de internet, que precisam de navegador de verdade.
- Sem internet: a página única (`npm run build:single`) abre e recarrega do próprio arquivo. A versão com arquivos separados ainda não recarrega sem rede, porque o PWA é da Fase 4.


Fase 3O: francês A2 completo (8 unidades, 576 exercícios de lição, 256 questões de banco e prova de nível). Na trilha, o botão "Começar" passa para a linha de baixo em telas de 320 px.

Fase 3P: francês B1 completo (8 unidades, 576 exercícios de lição, 256 questões de banco e prova de nível).
Fase 3Q: francês B2 completo (8 unidades, 576 exercícios de lição, 256 questões de banco e prova de nível).
Fase 3R: francês C1 completo (8 unidades, 576 exercícios de lição, 256 questões de banco e prova de nível).
Fase 3S: francês C2 completo (8 unidades, 576 exercícios de lição, 256 questões de banco e prova de nível).
Fase 3T: italiano A1 completo (8 unidades, 576 exercícios de lição, 256 questões de banco e prova de nível).

Fase 3U: italiano A2 completo (8 unidades, 576 exercícios de lição, 256 questões de banco e prova de nível).
Fase 3V: italiano B1 completo (8 unidades, 576 exercícios de lição, 256 questões de banco e prova de nível).
Fase 3W: italiano B2 completo (8 unidades, 576 exercícios de lição, 256 questões de banco e prova de nível).
Fase 3X: italiano C1 completo (8 unidades, 576 exercícios de lição, 256 questões de banco e prova de nível).
Fase 3Y: italiano C2 completo (8 unidades, 576 exercícios de lição, 256 questões de banco e prova de nível). Curso de italiano A1 ao C2 fechado.
Fase 3Z: português do Brasil A1 completo, explicado em inglês e espanhol (8 unidades, 576 exercícios de lição, 256 questões de banco e prova de nível). Correção: na lacuna, tocar numa opção que só difere no acento agora conta como erro.
Fase 4A: português do Brasil A2 completo, explicado em inglês e espanhol (8 unidades, 48 lições, provas por unidade e prova de nível).
Fase 4B: português do Brasil B1 completo, explicado em inglês e espanhol (8 unidades, 48 lições com escrita livre, provas por unidade e prova de nível).
Fase 4B: português do Brasil B2 completo, explicado em inglês e espanhol (8 unidades, 48 lições com escrita livre, provas por unidade e prova de nível).
Fase 4B: português do Brasil C1 completo, 8 unidades com provas, explicações em inglês e espanhol.
Fase 4B: português do Brasil C2 completo, 8 unidades com provas, explicações em inglês e espanhol.
