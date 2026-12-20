# Especificação da Tarefa: Módulo de Autenticação Front-end (`feat-autenticacao-frontend`)

**Classificação:** `Bounded`
**Branch:** `feat/Autenticação-JWT-Workspace-Individual`
**Repositório:** `D:\Projects\forjasprint-web`
**Referência Visual:** HTML e captura enviados pelo desenvolvedor (`ForjaSprint Design System` — Carvão Neutro + Menta Elétrica)

---

## 1. Objetivo e Escopo

Implementar o módulo front-end `src/autenticacao/{assets/css,components,pages}` conectado aos endpoints reais da API (`forjasprint-api`), com telas de **Login** e **Cadastro**, **contexto de sessão JWT** e **rota protegida (`RotaPrivada`)**, permitindo que o criador cadastre sua conta, autentique-se e acesse seu workspace isolado.

### Dentro do Escopo
- Layout responsivo *Mobile First* fiel ao protótipo enviado (painel de marca à esquerda em `#111315` com logo SVG, headline, badges `BYOK Multi-IA`, `Modo Zero-API`, `MCP Ready` e rodapé; painel direito em `#090B0B` com card `#16191C` e borda `#23272B`).
- `LoginPage.jsx` (`/login`) e `CadastroPage.jsx` (`/cadastro`) usando CSS puro modular (`@charset "UTF-8";`) e variáveis de `src/infrastructure/styles/global.css`.
- Ícones inline em SVG (sem dependência de CDN externa de Material Symbols e sem Tailwind).
- Validação inline client-side alinhada às constraints do back-end (`CadastroUsuarioRequestDTO` e `LoginRequestDTO`) e mapeamento de erros estruturados da API (`400` com `campos`, `401` credenciais inválidas, `409` e-mail duplicado e falha de rede).
- `SessaoProvider.jsx` + `contextoSessao.js` (`useSessao`) gerenciando persistência do token via `clienteHttp.js` (`sessionStorage`), hidratação automática via `GET /api/v1/autenticacao/eu`, `entrar`, `cadastrar` e `sair`.
- `RotaPrivada.jsx` protegendo rotas privadas, exibindo carregamento durante validação inicial do token e redirecionando usuários não autenticados para `/login` preservando a rota de origem.
- Atualização de `src/App.jsx` com `SessaoProvider`, rotas `/login`, `/cadastro`, rota privada `/` (painel mínimo exibindo nome, e-mail de `/eu` e botão `Sair`) e fallback `*` redirecionando para `/`.

### Fora do Escopo
- Fluxo de recuperação de senha ("Esqueceu a senha?"): o link presente no protótipo HTML será **omitido** porque não existe endpoint nem requisito de recuperação de senha no MVP.
- Alterações no repositório back-end (`forjasprint-api`).
- Alterações em `src/infrastructure/api/clienteHttp.js`, `src/infrastructure/styles/global.css`, `index.html` ou arquivos da tríade `spec/{constitution,prd,tech-spec}.md`.
- Telas dos módulos `projetos` e `configuracao-ia`.
- Testes E2E ou adição de novas dependências npm (Tailwind, bibliotecas de ícones, etc.).

---

## 2. Decisões do Alinhamento (`grill-me`)

1. **Persistência de sessão:** manter `sessionStorage` através das funções já existentes em `src/infrastructure/api/clienteHttp.js` (`obterTokenSessao`, `salvarTokenSessao`, `limparTokenSessao`).
2. **Fluxo pós-cadastro (201):** redirecionar para `/login` exibindo banner de sucesso e o e-mail recém-cadastrado pré-preenchido (via `location.state`), sem disparar chamada implícita extra para `/login`.
3. **Sessão já autenticada em rotas públicas:** acessar `/login` ou `/cadastro` estando autenticado redireciona automaticamente para `/`.
4. **Rota privada inicial (`/`):** exibir card mínimo autenticado no estilo do Design System com nome, e-mail retornados por `GET /api/v1/autenticacao/eu`, aviso de próximas entregas (`PB-02` e `PB-03`) e botão `Sair`.
5. **Adaptação do protótipo HTML:**
   - Converter classes Tailwind do protótipo para CSS puro modular em `src/autenticacao/assets/css/autenticacao.css`.
   - Remover valores fixos de demonstração (`lucas@forjasprint.dev` e senha preenchida).
   - Omitir o link `"Esqueceu a senha?"` por não existir contrato correspondente.
   - Adicionar toggle acessível de mostrar/ocultar senha (`aria-label` e `aria-pressed`) nos campos de senha.
6. **Compatibilidade com Oxlint (`react/only-export-components`):** separar `ContextoSessao` e `useSessao` em `src/autenticacao/components/contextoSessao.js` para que arquivos `.jsx` exportem exclusivamente componentes React (0 warnings).
7. **Sem dependência externa de ícones:** usar SVGs inline minimalistas (`aria-hidden="true"`) em `PainelMarca.jsx` e nos formulários.

---

## 3. Aderência a `spec/constitution.md`

- **Leis 1–2 (SDD e Git):** aprovação explícita antes de codificar; nenhum `git commit` ou `git push` automático.
- **Lei 3 (Contratos Imutáveis):** uso estrito de `/autenticacao/cadastrar`, `/autenticacao/login` e `/autenticacao/eu` com os exatos campos definidos nos DTOs.
- **Lei 4 (Português Ubíquo):** módulos, componentes, props, funções, variáveis CSS e mensagens ao usuário 100% em Português.
- **Lei 8 (Segredos fora do Git):** nenhum token ou credencial hardcoded.
- **Lei 10 (Zero Trust / Isolamento):** sessão hidratada via `GET /api/v1/autenticacao/eu` com token `Bearer`; em `401` (token expirado/inválido), o token é imediatamente removido do `sessionStorage`.
- **Lei 19 (Arquitetura Front-end):** *Package by Feature* em `src/autenticacao/{assets/css,components,pages}`, CSS em `lowercase` com `@charset "UTF-8";` na linha 1, componentes `.jsx` em `PascalCase` e layout *Mobile First*.
- **Lei 20 (Usabilidade):** feedback claro inline, estados de carregamento/desabilitado contra duplo clique, contraste `#050707` sobre `#00F6AC` e foco visível em todos os campos/botões.

---

## 4. Arquivos, Contratos e Interfaces Impactados

### Arquivos a Criar / Editar
- **Criar:** `src/autenticacao/assets/css/autenticacao.css`
- **Criar:** `src/autenticacao/components/contextoSessao.js`
- **Criar:** `src/autenticacao/components/validacaoAutenticacao.js`
- **Criar:** `src/autenticacao/components/PainelMarca.jsx`
- **Criar:** `src/autenticacao/components/SessaoProvider.jsx`
- **Criar:** `src/autenticacao/components/RotaPrivada.jsx`
- **Criar:** `src/autenticacao/pages/LoginPage.jsx`
- **Criar:** `src/autenticacao/pages/CadastroPage.jsx`
- **Editar:** `src/App.jsx`

### Contratos REST Consumidos (via `requisitarApi` em `src/infrastructure/api/clienteHttp.js`)

| Ação | Método e Caminho | `autenticado` | Request Body | Response Esperada | Erros Tratados |
| :--- | :--- | :---: | :--- | :--- | :--- |
| Cadastrar | `POST /autenticacao/cadastrar` | `false` | `{ nome, email, senha }` | `201`: `{ id, nome, email, criadoEm }` | `400` (`campos`), `409` (`mensagem` de e-mail duplicado), erro de rede |
| Login | `POST /autenticacao/login` | `false` | `{ email, senha }` | `200`: `{ token, tipo, expiraEmSegundos, usuario: { id, nome, email } }` | `400` (`campos`), `401` (`"E-mail ou senha inválidos"`), erro de rede |
| Perfil | `GET /autenticacao/eu` | `true` | — | `200`: `{ id, nome, email, criadoEm }` | `401` (limpa token e encerra sessão) |

### Regras de Validação Inline (espelhando DTOs do back-end)
- **Normalização antes de enviar:** `nome.trim()`, `email.trim().toLowerCase()`.
- **Cadastro:**
  - `nome`: obrigatório e máximo 120 caracteres.
  - `email`: obrigatório, formato de e-mail válido e máximo 255 caracteres.
  - `senha`: obrigatória, mínimo 8 e máximo 72 caracteres.
- **Login:**
  - `email`: obrigatório e formato de e-mail válido.
  - `senha`: obrigatória.
- **Submissão:** usar `noValidate` nos formulários para garantir mensagens inline consistentes em Português em vez de tooltips nativos do navegador.
- **Erros de API (`400 VALIDACAO_INVALIDA`):** mapear `erro.campos` (`[{ campo, mensagem }]`) diretamente nos respectivos campos (`nome`, `email`, `senha`), mantendo mensagem geral caso haja erro sem campo específico.
- **Erro de rede (`fetch` rejeitado):** exibir mensagem clara informando falha de comunicação com o servidor.

### Interface do Contexto de Sessão (`useSessao()`)
```js
{
  usuario,           // { id, nome, email, criadoEm? } | null
  autenticado,       // boolean
  carregandoSessao,  // boolean (true enquanto valida token inicial em /autenticacao/eu)
  entrar,            // async ({ email, senha }) => usuario
  cadastrar,         // async ({ nome, email, senha }) => UsuarioResponseDTO
  sair,              // () => void (limpa token e reseta usuario)
}
```

---

## 5. Impacto na Tríade SDD

Nenhum impacto na tríade base (`spec/constitution.md`, `spec/prd.md`, `spec/tech-spec.md`): a entrega implementa exatamente o RF-01 e os contratos já definidos na tríade e nos DTOs do back-end.

---

## 6. Critérios de Aceite e Validação

1. **Cadastro (`CadastroPage.jsx`):**
   - Valida `nome`, `email` e `senha` inline antes de enviar; impede envio inválido.
   - Normaliza `email` em lowercase + trim e envia `POST /api/v1/autenticacao/cadastrar`.
   - Em `201`, redireciona para `/login` com banner de sucesso e e-mail pré-preenchido.
   - Em `409`, exibe mensagem de erro de conflito inline no campo/banner sem perder os dados digitados.
   - Em `400`, exibe erros de `campos` retornados pelo servidor nos respectivos inputs.
2. **Login (`LoginPage.jsx`):**
   - Valida `email` e `senha` inline antes de enviar.
   - Em `200`, salva o token JWT via `salvarTokenSessao`, atualiza `usuario` no contexto e redireciona para a rota de origem (ou `/`).
   - Em `401`, exibe a mensagem retornada pela API (ex.: `"E-mail ou senha inválidos"`).
3. **Sessão e Rota Protegida (`SessaoProvider.jsx` + `RotaPrivada.jsx`):**
   - Ao recarregar a página com token válido em `sessionStorage`, consulta `GET /api/v1/autenticacao/eu` e mantém o usuário autenticado.
   - Com token ausente ou inválido (`401` em `/eu`), limpa `sessionStorage` e redireciona rotas privadas para `/login`.
   - Ao clicar em `Sair`, limpa `sessionStorage`, zera `usuario` e redireciona para `/login`.
   - Usuário autenticado acessando `/login` ou `/cadastro` é redirecionado para `/`.
4. **Fidelidade Visual e Responsividade:**
   - Desktop (`>= 1024px`): split screen 2 colunas (`#111315` à esquerda, `#090B0B` à direita com card `#16191C`).
   - Mobile (`< 1024px`): coluna única empilhada, sem overflow horizontal.
5. **Verificação Técnica Obrigatória:**
   - `npm run lint` com **0 erros e 0 warnings**.
   - `npm run build` concluído com sucesso e **0 warnings**.
   - Checagem de `git status` confirmando que apenas os arquivos planejados foram criados/modificados (sem tocar em `spec/` base, `global.css`, `index.html` ou `clienteHttp.js`).
