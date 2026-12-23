import React from 'react'
import { Navigate } from 'react-router'
import { useSession } from '../Session'
export default function AuthRequired({ children }) {
  return useSession().logged ? children : <Navigate to="/login" replace />
}
