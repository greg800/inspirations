import { createContext, useContext, useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from './api.js'

// Pages utilisables sans session : on y nettoie la session expirée sans rediriger
const PUBLIC_PATHS = ['/login', '/register', '/forgot-password', '/reset-password']

export const AuthContext = createContext(null)

export function useAuth() {
  return useContext(AuthContext)
}

export function AuthProvider({ children }) {
  const navigate = useNavigate()
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('user')) } catch { return null }
  })
  const [unreadNotifications, setUnreadNotifications] = useState(0)

  // Session expirée : déconnecter et renvoyer vers la connexion.
  // Déclaré avant les chargements pour ne manquer aucun signal.
  useEffect(() => {
    function onExpired() {
      logout()
      if (PUBLIC_PATHS.includes(window.location.pathname)) return
      navigate('/login', { replace: true, state: { message: 'Votre session a expiré. Reconnectez-vous pour retrouver vos contenus.' } })
    }
    window.addEventListener('session-expired', onExpired)
    return () => window.removeEventListener('session-expired', onExpired)
  }, [navigate])

  // Charger le compteur quand l'utilisateur est connecté
  useEffect(() => {
    if (!user) { setUnreadNotifications(0); return }
    api.notifications.get()
      .then(data => setUnreadNotifications(data.unread))
      .catch(() => {})
  }, [user?.id])

  function login(token, userData) {
    localStorage.setItem('token', token)
    localStorage.setItem('user', JSON.stringify(userData))
    setUser(userData)
  }

  function logout() {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setUser(null)
    setUnreadNotifications(0)
  }

  function updateUser(data) {
    const updated = { ...user, ...data }
    localStorage.setItem('user', JSON.stringify(updated))
    setUser(updated)
  }

  return (
    <AuthContext.Provider value={{ user, login, logout, updateUser, unreadNotifications, setUnreadNotifications }}>
      {children}
    </AuthContext.Provider>
  )
}
