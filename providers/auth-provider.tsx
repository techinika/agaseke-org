'use client';

import { useEffect, ReactNode } from 'react';
import { onAuthChange, getUserDocument } from '@/lib/firebase/auth';
import { isFirebaseConfigured } from '@/lib/firebase/client';
import { useAuthStore } from '@/store/auth-store';

export function AuthProvider({ children }: { children: ReactNode }) {
  const { setUser, setProfile, setLoading, reset } = useAuthStore();

  useEffect(() => {
    if (!isFirebaseConfigured()) {
      reset();
      return;
    }

    const unsubscribe = onAuthChange(async (firebaseUser) => {
      if (firebaseUser) {
        setUser(firebaseUser);
        try {
          const profile = await getUserDocument(firebaseUser.uid);
          setProfile(profile ?? null);
        } catch (error) {
          console.error('Failed to load user profile:', error);
          setProfile(null);
        } finally {
          setLoading(false);
        }
      } else {
        reset();
      }
    });

    return () => {
      unsubscribe();
    };
  }, [setUser, setProfile, setLoading, reset]);

  return <>{children}</>;
}
