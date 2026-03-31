import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

const SettingsDraftContext = createContext(null);

export function SettingsDraftProvider({ children }) {
  const [pendingConfiguration, setPendingConfigurationState] = useState(null);

  const setPendingConfiguration = useCallback(value => {
    setPendingConfigurationState(value);
  }, []);

  const clearPendingConfiguration = useCallback(() => {
    setPendingConfigurationState(null);
  }, []);

  const value = useMemo(
    () => ({
      pendingConfiguration,
      setPendingConfiguration,
      clearPendingConfiguration
    }),
    [pendingConfiguration, setPendingConfiguration, clearPendingConfiguration]
  );

  return <SettingsDraftContext.Provider value={value}>{children}</SettingsDraftContext.Provider>;
}

export function useSettingsDraft() {
  const ctx = useContext(SettingsDraftContext);
  if (!ctx) throw new Error('useSettingsDraft debe usarse dentro de SettingsDraftProvider');
  return ctx;
}
