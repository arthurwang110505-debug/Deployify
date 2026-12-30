import { useState, useEffect } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { auth, handleFirebaseRedirect } from '../lib/firebase'

function normalizeUser(firebaseUser) {
  if (!firebaseUser) return null
  const providerId = firebaseUser.providerData?.[0]?.providerId
  const provider = providerId === 'google.com'
    ? 'google'
    : providerId === 'github.com'
      ? 'github'
      : 'password'

  return {
    id: firebaseUser.uid,
    uid: firebaseUser.uid,
    email: firebaseUser.email,
    displayName: firebaseUser.displayName,
    photoURL: firebaseUser.photoURL,
    emailVerified: firebaseUser.emailVerified,
    providerData: firebaseUser.providerData,
    app_metadata: { provider },
    getIdToken: () => firebaseUser.getIdToken(),
    firebaseUser,
  }
}

export function useAuth() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (!active) return
      setUser(normalizeUser(firebaseUser))
      setLoading(false)
    }, (error) => {
      console.error('Firebase auth state error:', error)
      if (!active) return
      setUser(null)
      setLoading(false)
    })

    const completeRedirect = async () => {
      const result = await handleFirebaseRedirect()
      if (!active || !result?.user) return
      setUser(normalizeUser(result.user))
      setLoading(false)
    }
    completeRedirect().catch((error) => {
      console.error('Firebase redirect completion failed:', error)
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  return { user, loading }
}
