import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppSettingsProvider } from './context/AppSettingsContext';
import { SettingsDraftProvider } from './context/SettingsDraftContext';
import { ToastProvider } from './context/ToastContext';
import Layout from './components/Layout';
import MySpace from './pages/MySpace';
import FolderView from './pages/FolderView';
import Cases from './pages/Cases';
import UseCaseForm from './pages/UseCaseForm';
import Trash from './pages/Trash';
import Settings from './pages/Settings';
import SettingsTemplates from './pages/SettingsTemplates';

export default function App() {
  return (
    <AppSettingsProvider>
    <SettingsDraftProvider>
    <ToastProvider>
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Navigate to="/carpetas" replace />} />
          <Route path="/carpetas" element={<MySpace />} />
          <Route path="/carpetas/:folderId" element={<FolderView />} />
          <Route path="/casos" element={<Cases />} />
          <Route path="/casos/nuevo" element={<UseCaseForm />} />
          <Route path="/casos/:id/editar" element={<UseCaseForm />} />
          <Route path="/papelera" element={<Trash />} />
          <Route path="/configuracion" element={<Settings />} />
          <Route path="/configuracion/plantillas" element={<SettingsTemplates />} />
          <Route path="/configuracion/plantillas/nueva" element={<SettingsTemplates />} />
          <Route path="/configuracion/plantillas/editar/:id" element={<SettingsTemplates />} />
          <Route path="/perfil" element={<Navigate to="/carpetas" replace />} />
        </Routes>
      </Layout>
    </BrowserRouter>
    </ToastProvider>
    </SettingsDraftProvider>
    </AppSettingsProvider>
  );
}
