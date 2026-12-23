<div align="center">

# CineTeste

**Plataforma completa de cinema com catálogo TMDB, sala interativa 3D em Three.js, reserva transacional de assentos e painel administrativo.**

</div>

## Visão Geral

O **CineTeste** combina uma experiência cinematográfica em React 19 + Three.js com um backend transacional em Node.js + Express:

- **Catálogo em tempo real & busca avançada**: integração com API do TMDB (`pt-BR`), filtros por gênero, classificação indicativa, formato (Legendado/Dublado), busca textual e fallback automático para catálogo próprio.
- **Sala 3D interativa (`Three.js` / `@react-three/fiber`)**: 120 poltronas reclináveis instanciadas, projeção da arte do filme na tela, câmeras orbital/frontal/lateral, vista em primeira pessoa da poltrona (`Vista da tela`) e mapa 2D sincronizado.
- **Reserva transacional de assentos**: bloqueio temporário por sessão (`lock` com TTL e cronômetro regressivo), prevenção de conflitos entre usuários e cálculo de tarifas no servidor (Laser 4K, IMAX Laser, Sala VIP Dolby Atmos).
- **Bomboniere 3D**: visualização interativa de baldes e combos antes do pagamento.
- **Bilhete digital com QR Code**: emissão imediata após confirmação, impressão/PDF e histórico em *Meus ingressos*.
- **Painel Administrativo (`/admin`)**: KPIs de receita e vendas, CRUD de filmes, unidades, salas, sessões, bloqueio administrativo de poltronas (grade A1–J12), tabela de preços, bomboniere, check-in de pedidos e gestão de permissões RBAC.

## Estrutura do Projeto

```text
cineteste/
├── api/
│   └── tmdb.ts                     # Proxy Edge opcional para TMDB (Vercel)
├── public/
│   └── favicon.svg                 # Ícone oficial CineTeste
├── server/
│   ├── index.ts                    # Servidor Express, proxy TMDB, headers de segurança e rate limit
│   ├── db.ts                       # Camada de persistência atômica e seed inicial
│   ├── middleware/
│   │   ├── auth.ts                 # Assinatura/verificação HMAC-SHA256 e guards requireAuth/requireAdmin
│   │   ├── errorHandler.ts         # Tratamento padronizado de erros HTTP
│   │   └── security.ts             # Headers de segurança e rate limiting
│   ├── migrations/
│   │   ├── 001_initial_schema.sql  # Esquema relacional SQL
│   │   └── runMigrations.ts        # Verificação e inicialização do banco
│   └── routes/
│       ├── auth.ts                 # Registro, login, perfil e recuperação de senha
│       ├── bookings.ts             # Disponibilidade, lock de assentos e emissão de pedidos
│       ├── catalog.ts              # Visão geral de unidades, salas, preços e catálogo
│       └── admin.ts                # Operações administrativas protegidas por RBAC
├── src/
│   ├── components/                 # Layout, Checkout, Account, Ticket, Poster, RatingBadge, UI
│   ├── data/                       # Catálogo, regras de sessão e cliente TMDB (React Query)
│   ├── lib/                        # Formatação BRL/datas, RNG determinístico e animações GSAP
│   ├── pages/                      # Home, MovieDetails, Seats, Snacks, Payment, Confirmed, MyTickets, Profile, Admin
│   ├── services/                   # Cliente HTTP com fallback transacional offline
│   ├── store/                      # Estado global Zustand (account, booking, platform)
│   └── three/                      # Cena 3D completa (Theater, Room, Seats, SeatLabels, Screen, Lights, CameraRig, Popcorn)
└── tests/
    └── cineteste.test.mjs          # Suíte de testes automatizados (estrutura, auth, locks, preços e RBAC)
```

## Como Executar Localmente

### Requisitos
- **Node.js 20+** e **npm** (ou pnpm/yarn)

### 1. Instalar dependências e configurar ambiente
```bash
npm install
cp .env.example .env
```

### 2. Iniciar backend e frontend em desenvolvimento
Em dois terminais:
```bash
# Terminal 1 — API Express (porta 3001)
npm run dev:server

# Terminal 2 — Frontend Vite (porta 5173)
npm run dev
```

### 3. Build de produção e testes
```bash
npm run typecheck
npm run build
npm run build:server
npm test
```

## Credenciais de Demonstração (Ambiente de Desenvolvimento)

- **Administrador:** `admin@cineteste.com.br` / `admin123`
- **Cliente:** `cliente@cineteste.com.br` / `cliente123`

> Em produção (`NODE_ENV=production`), configure `AUTH_SECRET` (>= 32 caracteres), `ADMIN_EMAIL` e `ADMIN_PASSWORD` no ambiente antes de iniciar o servidor.
