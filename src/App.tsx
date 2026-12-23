import { Suspense, lazy, useEffect, type ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { Navigate, RouterProvider, createBrowserRouter, isRouteErrorResponse, useParams, useRouteError } from 'react-router'
import { AuthDialog } from './components/Account'
import { PageLoader } from './components/Checkout'
import { RootLayout } from './components/Layout'
import { ButtonLink, Section } from './components/ui'
import { queryClient } from './data/tmdb'
import Home from './pages/Home'
import MovieDetailsPage from './pages/MovieDetailsPage'
import { usePlatform } from './store/platform'

const SeatsPage = lazy(() => import('./pages/SeatsPage'))
const SnacksPage = lazy(() => import('./pages/SnacksPage'))
const PaymentPage = lazy(() => import('./pages/PaymentPage'))
const ConfirmedPage = lazy(() => import('./pages/ConfirmedPage'))
const MyTickets = lazy(() => import('./pages/MyTickets'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
const AdminPage = lazy(() => import('./pages/AdminPage'))

function NotFound() {
  return (
    <Section className="flex min-h-[70vh] flex-col items-start justify-center gap-6 pt-24">
      <p className="eyebrow">404</p>
      <h1 className="headline text-5xl">Essa sala está vazia.</h1>
      <ButtonLink to="/" variant="accent">
        Voltar ao início
      </ButtonLink>
    </Section>
  )
}

function LegacyTickets() {
  const { sessionId } = useParams()
  return <Navigate to={`/compra/${sessionId}/bomboniere`} replace />
}

function RouteError() {
  const error = useRouteError()
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFound />
  const offline = error instanceof TypeError || /dynamically imported module|Failed to fetch|Importing a module/i.test(String(error))
  if (import.meta.env.DEV) console.error(error)
  return (
    <div className="flex min-h-dvh flex-col items-start justify-center gap-6 bg-ink px-8 sm:px-[12vw]">
      <p className="eyebrow">{offline ? 'Sem conexão' : 'Algo deu errado'}</p>
      <h1 className="headline max-w-xl text-4xl sm:text-5xl">
        {offline ? 'Não conseguimos falar com o servidor.' : 'Essa tela não carregou.'}
      </h1>
      <p className="max-w-md text-muted">Sua reserva continua salva. Tente novamente em alguns segundos.</p>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => location.reload()}
          className="h-11 rounded-full bg-accent px-6 font-semibold text-ink transition hover:brightness-110"
        >
          Tentar de novo
        </button>
        <a
          href={import.meta.env.BASE_URL}
          className="flex h-11 items-center rounded-full border border-white/15 px-6 text-fg transition hover:border-white/40"
        >
          Voltar ao início
        </a>
      </div>
    </div>
  )
}

const page = (el: ReactNode) => <Suspense fallback={<PageLoader />}>{el}</Suspense>

const routerBasename = import.meta.env.BASE_URL.replace(/\/+$/, '') || '/'

const router = createBrowserRouter(
  [
    {
      errorElement: <RouteError />,
      children: [
        {
          element: <RootLayout />,
          children: [
            { path: '/', element: <Home /> },
            { path: '/filme/:id', element: <MovieDetailsPage /> },
            { path: '/meus-ingressos', element: page(<MyTickets />) },
            { path: '/perfil', element: page(<ProfilePage />) },
            { path: '/admin', element: page(<AdminPage />) },
            { path: '*', element: <NotFound /> },
          ],
        },
        { path: '/compra/:sessionId/assentos', element: page(<SeatsPage />) },
        { path: '/compra/:sessionId/ingressos', element: <LegacyTickets /> },
        { path: '/compra/:sessionId/bomboniere', element: page(<SnacksPage />) },
        { path: '/compra/:sessionId/pagamento', element: page(<PaymentPage />) },
        { path: '/compra/:sessionId/confirmado', element: page(<ConfirmedPage />) },
      ],
    },
  ],
  {
    basename: routerBasename,
  },
)

export default function App() {
  useEffect(() => {
    void usePlatform.getState().syncCatalog()
  }, [])

  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <AuthDialog />
    </QueryClientProvider>
  )
}
