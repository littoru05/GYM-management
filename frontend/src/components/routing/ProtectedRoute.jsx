import { useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'
import { FORBIDDEN_ACCESS_MESSAGE } from '../../utils/constants'
import { showErrorToast } from '../../utils/toastService'

const ROLE_HOME = {
  ADMIN: '/admin/dashboard',
  STAFF: '/staff',
}

function ProtectedRoute({ allowedRoles }) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const user = useAuthStore((state) => state.user)
  const location = useLocation()

  const userRole = user?.role ? String(user.role).toUpperCase() : ''
  const isUnauthorized =
    isAuthenticated &&
    Array.isArray(allowedRoles) &&
    allowedRoles.length > 0 &&
    !allowedRoles.includes(userRole)

  useEffect(() => {
    if (isUnauthorized) {
      showErrorToast(FORBIDDEN_ACCESS_MESSAGE, null, { id: 'auth-forbidden' })
    }
  }, [isUnauthorized, location.pathname])

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  if (isUnauthorized) {
    return <Navigate to={ROLE_HOME[userRole] || '/login'} replace />
  }

  return <Outlet />
}

export default ProtectedRoute
