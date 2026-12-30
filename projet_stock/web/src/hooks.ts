import { useEffect, useState } from 'react';
import { useDashboard } from './context';

export interface RemoteState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
}

export function useRemote<T>(key: string, loader: () => Promise<T>): RemoteState<T> {
  const { refreshToken } = useDashboard();
  const [state, setState] = useState<RemoteState<T>>({ data: null, error: null, loading: true });

  useEffect(() => {
    let active = true;
    setState((current) => ({ ...current, loading: true, error: null }));
    loader().then((data) => {
      if (active) setState({ data, error: null, loading: false });
    }).catch((error: unknown) => {
      if (active) setState({
        data: null,
        error: error instanceof Error ? error.message : 'Une erreur inattendue est survenue.',
        loading: false,
      });
    });
    return () => { active = false; };
  }, [key, refreshToken]);

  return state;
}
