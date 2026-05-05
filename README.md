# DrWell — frontend de teste (console de API)

Interface estática (`index.html` + `app.js`) para chamar a API Laravel com base URL e token Sanctum configuráveis no próprio navegador. Opcionalmente usa um **Trace API** em Node.js + PostgreSQL para gravar histórico local de requisições.

## Requisitos

- **Node.js 18+** (para o Trace API em `server/`)
- **Docker** (opcional, só se quiser PostgreSQL via `docker-compose`)
- Navegador moderno
- API DrWell acessível pela rede (local ou remota), com CORS permitindo a origem de onde você servir esta pasta

## Estrutura

| Caminho | Função |
|---------|--------|
| `index.html`, `app.js`, `styles.css` | Console web (estático) |
| `server/` | Serviço Express que persiste traces em PostgreSQL |

## 1. Trace API + PostgreSQL (opcional)

O histórico “Trace” só funciona com Postgres rodando e `DATABASE_URL` definida.

### Subir o banco com Docker

Na raiz **deste** projeto (`test-frontend`):

```bash
cd server
docker compose up -d
```

Isso sobe Postgres na porta **5433** (host), usuário/senha/db conforme `server/docker-compose.yml` (`drwell` / `drwell_traces`).

### Configurar variáveis do servidor

```bash
cd server
cp .env.example .env
npm install
npm start
```

Valores padrão em `.env.example`:

- `DATABASE_URL=postgresql://drwell:drwell@127.0.0.1:5433/drwell_traces`
- `PORT=3751`

Desenvolvimento com reload automático:

```bash
npm run dev
```

Verifique: `GET http://127.0.0.1:3751/health` deve retornar JSON com `"ok": true`.

Se não usar o Trace API, você pode pular esta seção e deixar o campo **Trace API** vazio no console (apenas o histórico em Postgres fica desabilitado).

## 2. Servir o console estático

O HTML precisa ser aberto **via HTTP(S)** (não `file://`), para `fetch` funcionar sem bloqueios estranhos de CORS/contexto.

Na pasta **`test-frontend`** (pai de `server/`):

```bash
npx --yes serve .
```

Ou, por exemplo:

```bash
python3 -m http.server 5500
```

Abra no navegador a URL que o comando indicar (ex.: `http://127.0.0.1:3000` com `serve`, ou `http://127.0.0.1:5500`).

### Configuração na interface

1. **Base** — URL da API Laravel até `/api`, por exemplo `http://127.0.0.1:8080/api` (nginx local) ou `https://seu-dominio/api`.
2. **Trace API** — se estiver usando o Node: `http://127.0.0.1:3751` (sem barra no final).
3. Use **POST /api/login** ou cole o token Bearer manualmente.
4. **Gravar** salva base URL, token e Trace API no `localStorage` do navegador.

Atalho: **⌘/Ctrl + Enter** envia o pedido montado no editor.

## 3. CORS na API Laravel

A origem do console é a URL do servidor estático (ex.: `http://127.0.0.1:3000`). Em `api-doctor-well-desenv`, ajuste `.env`:

- Em **local/testing**, `APP_ENV=local` já cobre várias origens locais.
- Em produção ou IP fixo, use `CORS_ALLOWED_ORIGINS` com a origem exata (inclua porta se não for 80/443).

Depois: `php artisan config:clear` ou `config:cache`, conforme seu fluxo.

## 4. API remota × localhost

Se você abrir o console em um **host público** (ex.: IP do droplet) e colocar **Base** como `http://127.0.0.1:8000`, o navegador aponta para a máquina **do usuário**, não para o servidor. Use sempre a URL **pública ou rede local correta** da API.

## Resumo rápido

```bash
# Terminal 1 — Postgres (opcional)
cd test-frontend/server && docker compose up -d

# Terminal 2 — Trace API (opcional)
cd test-frontend/server && cp -n .env.example .env && npm install && npm start

# Terminal 3 — Console estático
cd test-frontend && npx --yes serve .
```

Abra o navegador, configure **Base** e **Trace API**, teste login e endpoints.
