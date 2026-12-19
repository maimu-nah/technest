'use client';
import { useSession, signIn, signOut, getSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import api from '@/lib/axios';
import toast from 'react-hot-toast';

type AuthUser = {
  id: string;
  name: string;
  email: string;
  photoURL?: string;
  role: 'customer' | 'admin';
};

export function useAuth() {
  const { data: session, status } = useSession();

  const user: AuthUser | null = session?.user
    ? {
        id: (session.user as any).id || '',
        name: session.user.name || '',
        email: session.user.email || '',
        photoURL: (session.user as any).photoURL,
        role: ((session.user as any).role as 'customer' | 'admin') || 'customer',
      }
    : null;

  const accessToken = (session as any)?.accessToken ?? null;
  const isLoading = status === 'loading';

  const login = async (email: string, password: string) => {
    const res = await signIn('credentials', {
      email,
      password,
      redirect: false,
    });

    if (!res || res.error) {
      const message =
        (res as any)?.code ||
        (res?.error === 'CredentialsSignin' ? 'Invalid email or password' : res?.error) ||
        'Login failed';
      const err: any = new Error(message);
      err.response = { data: { message } };
      throw err;
    }

    // Ensure session is updated before caller navigates.
    const fresh = await getSession();
    const freshUser = fresh?.user as any;
    toast.success(`Welcome back, ${freshUser?.name || 'there'}!`);
    return {
      id: freshUser?.id || '',
      name: freshUser?.name || '',
      email: freshUser?.email || '',
      role: freshUser?.role || 'customer',
      photoURL: freshUser?.photoURL,
    } as AuthUser;
  };

  const register = async (name: string, email: string, password: string) => {
    const { data } = await api.post('/auth/register', { name, email, password });
    if (!data?.data?.emailVerificationSkipped) {
      toast.success(data?.message || 'Account created! Check your email to verify.');
    }
    return data;
  };

  const logout = async () => {
    try {
      await signOut({ redirect: false });
    } finally {
      toast.success('Logged out successfully');
    }
  };

  return {
    user,
    accessToken,
    isLoading,
    isLoggedIn: !!user,
    isAdmin: user?.role === 'admin',
    login,
    register,
    logout,
  };
}

export function useRequireAuth(redirectTo = '/auth/login') {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !user) {
      router.push(redirectTo);
    }
  }, [user, isLoading, router, redirectTo]);

  return { user, isLoading };
}

export function useRequireAdmin() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !user) router.push('/auth/login');
    else if (!isLoading && user?.role !== 'admin') router.push('/');
  }, [user, isLoading, router]);

  return { user, isLoading };
}
