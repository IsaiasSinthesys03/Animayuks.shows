import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import './index.css'
import { StoreProvider } from './store'
import { Aviso, Cargando } from './components/ui'
import PublicLayout from './public/PublicLayout'
import Landing from './public/landing/Landing'
import Pagina from './public/Pagina'
const Historias = lazy(() => import('./public/historias/Historias'))

// /navidad sin diagonal final: la landing de Navidad es un archivo aparte (public/navidad/index.html)
function IrANavidad() {
  window.location.replace('/navidad/')
  return null
}

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>

        <StoreProvider>
          <BrowserRouter>
            <Suspense fallback={<Cargando />}>
              <Routes>
                <Route element={<PublicLayout />}>
                  <Route index element={<Landing />} />
                  <Route path="paginas/:slug" element={<Pagina />} />
                </Route>
                {/* /entrar, /login, /admin, /reservar… ya no existen en el sitio público */}
                <Route path="historias/:slug?" element={<Suspense fallback={null}><Historias /></Suspense>} />
                <Route path="navidad" element={<IrANavidad />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
            <Aviso />
          </BrowserRouter>
        </StoreProvider>

    </QueryClientProvider>
  </StrictMode>,
)
