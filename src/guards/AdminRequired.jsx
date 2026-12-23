import React from 'react'
import { Navigate } from 'react-router'
import { useSession } from '../Session'
export default function AdminRequired({ children }) {
  const { logged, data } = useSession()
  if (!logged) return <Navigate to="/login" replace />
  return data.me.isAdmin ? children : <Navigate to="/403" replace />
}
