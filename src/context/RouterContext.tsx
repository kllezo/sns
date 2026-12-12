import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

export interface RouteMatch {
  path: string;
  params: Record<string, string>;
}

interface RouterContextType {
  path: string;
  search: string;
  query: Record<string, string>;
  fullPath: string;
  navigate: (newPath: string, options?: { replace?: boolean }) => void;
  isAdmin: boolean;
  activeSlug?: string;
}

const RouterContext = createContext<RouterContextType | undefined>(undefined);

export const useRouter = () => {
  const context = useContext(RouterContext);
  if (!context) {
    throw new Error('useRouter must be used within a RouterProvider');
  }
  return context;
};

function parseQuery(searchString: string): Record<string, string> {
  const params: Record<string, string> = {};
  if (!searchString) return params;
  const clean = searchString.startsWith('?') ? searchString.slice(1) : searchString;
  const pairs = clean.split('&');
  for (const pair of pairs) {
    const [k, v] = pair.split('=');
    if (k) {
      params[decodeURIComponent(k)] = decodeURIComponent(v || '');
    }
  }
  return params;
}

export const RouterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [fullPath, setFullPath] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return (window.location.pathname || '/') + (window.location.search || '');
    }
    return '/';
  });

  useEffect(() => {
    const handlePopState = () => {
      setFullPath((window.location.pathname || '/') + (window.location.search || ''));
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((newPath: string, options?: { replace?: boolean }) => {
    if (typeof window !== 'undefined') {
      if (options?.replace) {
        window.history.replaceState({}, '', newPath);
      } else {
        window.history.pushState({}, '', newPath);
      }
      setFullPath(newPath);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const [pathPart, searchPart] = fullPath.split('?');
  const path = pathPart || '/';
  const search = searchPart ? `?${searchPart}` : '';
  const query = parseQuery(search);

  const isAdmin = path.startsWith('/admin');

  // Extract slug if path matches /products/:slug
  let activeSlug: string | undefined = undefined;
  if (path.startsWith('/products/')) {
    activeSlug = path.replace('/products/', '').split('/')[0];
  }

  return (
    <RouterContext.Provider value={{ path, search, query, fullPath, navigate, isAdmin, activeSlug }}>
      {children}
    </RouterContext.Provider>
  );
};
