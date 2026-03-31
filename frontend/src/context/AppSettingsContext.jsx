import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../api';

const AppSettingsContext = createContext(null);

function applyTheme(theme) {
  const t = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', t);
}

export function AppSettingsProvider({ children }) {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const refreshSettings = useCallback(async () => {
    setError(null);
    try {
      const { data } = await api.get('/settings');
      setSettings(data);
      applyTheme(data.theme);
      return data;
    } catch (e) {
      setError(e?.message || 'Error');
      applyTheme('light');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  const updateSettings = useCallback(async patch => {
    const { data } = await api.put('/settings', patch);
    setSettings(data);
    applyTheme(data.theme);
    return data;
  }, []);

  const value = useMemo(
    () => ({
      settings,
      loading,
      error,
      refreshSettings,
      updateSettings
    }),
    [settings, loading, error, refreshSettings, updateSettings]
  );

  return <AppSettingsContext.Provider value={value}>{children}</AppSettingsContext.Provider>;
}

export function useAppSettings() {
  const ctx = useContext(AppSettingsContext);
  if (!ctx) throw new Error('useAppSettings debe usarse dentro de AppSettingsProvider');
  return ctx;
}
