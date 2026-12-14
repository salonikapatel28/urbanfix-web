import { Navigate } from 'react-router-dom'
import { isAuthenticated, getUser } from '../services/authService'

export default function PrivateRoute({ children, roles }) {
  if (!isAuthenticated()) return <Navigate to="/login" replace />
  const user = getUser()
  if (roles && !roles.includes(user?.role)) return <Navigate to="/login" replace />
  return children
}
