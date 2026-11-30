import { Navigate, Outlet } from 'react-router-dom'
import { useStore } from '../context/StoreContext'

/**
 * Route protégée — redirige vers /connexion si non authentifié.
 * Usage dans routes/index.jsx :
 *   { element: <RequireAuth />, children: [...] }
 */
export function RequireAuth() {
  const { isAuthenticated, authLoading } = useStore()
  if (authLoading) return <div className="container-x py-32 text-center">Chargement…</div>
  return isAuthenticated ? <Outlet /> : <Navigate to="/connexion" replace />
}

/**
 * Route admin — redirige vers /compte si non admin.
 * Usage dans routes/index.jsx :
 *   { element: <RequireAdmin />, children: [...] }
 */
export function RequireAdmin() {
  const { isAuthenticated, isAdmin, authLoading } = useStore()
  if (authLoading) return <div className="container-x py-32 text-center">Chargement…</div>
  if (!isAuthenticated) return <Navigate to="/connexion" replace />
  if (!isAdmin) return <Navigate to="/compte" replace />
  return <Outlet />
}
