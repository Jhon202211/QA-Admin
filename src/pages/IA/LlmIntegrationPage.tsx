import { useEffect, useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import { useNotify } from 'react-admin';
import { LlmProviderSettingsCard } from '../../components/IA/LlmProviderSettingsCard';
import {
  loadLlmConfigFromStorage,
  saveLlmConfigToStorage,
  type QaScopeLlmConfig,
} from '../../utils/qaScopeConfigStorage';

export const LlmIntegrationPage = () => {
  const notify = useNotify();
  const [config, setConfig] = useState<QaScopeLlmConfig>(() => loadLlmConfigFromStorage());
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setConfig(loadLlmConfigFromStorage());
  }, []);

  const handleChange = (field: keyof QaScopeLlmConfig, value: string | boolean) => {
    setConfig((prev) => ({ ...prev, [field]: value }));
    setDirty(true);
  };

  const handleSave = () => {
    saveLlmConfigToStorage(config);
    setDirty(false);
    notify('Configuración de IA guardada', { type: 'success' });
  };

  return (
    <Box sx={{ pt: { xs: 1.5, sm: 3 }, pr: { xs: 1.5, sm: 3 }, pb: { xs: 1.5, sm: 3 }, pl: 0 }}>
      <Box sx={{ mb: 2, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
        <Box>
          <Typography variant="h4" sx={{ color: 'text.primary', fontWeight: 700, fontFamily: "'Ubuntu Sans', sans-serif" }}>
            Integración LLM
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mt: 1 }}>
            Proveedor, API keys y modelo compartidos por los agentes de IA. Las instrucciones y el nombre visible de cada
            agente se configuran aparte.
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<SaveIcon />}
          onClick={handleSave}
          disabled={!dirty}
          sx={{ backgroundColor: '#FF6B35', '&:hover': { backgroundColor: '#e55a28' } }}
        >
          Guardar
        </Button>
      </Box>

      <LlmProviderSettingsCard config={config} onChange={handleChange} />
    </Box>
  );
};