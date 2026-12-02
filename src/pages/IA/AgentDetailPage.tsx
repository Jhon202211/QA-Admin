import { useCallback, useEffect, useState } from 'react';
import { useParams, Link as RouterLink } from 'react-router-dom';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControlLabel,
  Paper,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import RefreshIcon from '@mui/icons-material/Refresh';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import Alert from '@mui/material/Alert';
import { useNotify, usePermissions } from 'react-admin';
import {
  BUILTIN_CHAT_AGENT_ID,
  BUILTIN_TEST_CASE_AGENT_ID,
  getAiAgent,
  invalidateAgentCache,
  saveAiAgent,
  type AiAgentRecord,
} from '../../services/aiAgentsService';
import { invalidateLailaInstructionsCache } from '../../services/lailaChatService';
import { TEST_CASE_JSON_OUTPUT_CONTRACT } from '../../constants/testCaseAgentPrompt';

export const AgentDetailPage = () => {
  const { agentId = '' } = useParams();
  const notify = useNotify();
  const { permissions } = usePermissions();
  const isAdmin = (permissions as { role?: string } | undefined)?.role === 'admin';
  const [agent, setAgent] = useState<AiAgentRecord | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [welcomeMessage, setWelcomeMessage] = useState('');
  const [ragTopK, setRagTopK] = useState(5);
  const [enabled, setEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const load = useCallback(async () => {
    if (!agentId) return;
    setLoading(true);
    try {
      const record = await getAiAgent(agentId);
      setAgent(record);
      setDisplayName(record.displayName);
      setDescription(record.description);
      setInstructions(record.instructions);
      setWelcomeMessage(record.welcomeMessage);
      setRagTopK(record.ragTopK);
      setEnabled(record.enabled);
      setDirty(false);
    } catch {
      notify('No se pudo cargar el agente', { type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [agentId, notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const systemReadOnly = Boolean(agent?.system) && !isAdmin;

  const handleSave = async () => {
    if (!agentId || systemReadOnly) {
      if (systemReadOnly) {
        notify('Solo un administrador puede modificar agentes de sistema', { type: 'warning' });
      }
      return;
    }
    setSaving(true);
    try {
      await saveAiAgent(agentId, {
        displayName,
        description,
        instructions,
        welcomeMessage,
        ragTopK,
        enabled,
      });
      invalidateAgentCache(agentId);
      if (agentId === BUILTIN_CHAT_AGENT_ID) {
        invalidateLailaInstructionsCache();
      }
      await load();
      notify('Agente guardado', { type: 'success' });
    } catch {
      notify('Error al guardar', { type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const markDirty = () => setDirty(true);

  return (
    <Box sx={{ pt: { xs: 1.5, sm: 3 }, pr: { xs: 1.5, sm: 3 }, pb: { xs: 1.5, sm: 3 }, pl: 0 }}>
      <Button component={RouterLink} to="/ia/agentes" startIcon={<ArrowBackIcon />} sx={{ mb: 2 }}>
        Volver a agentes
      </Button>

      <Box sx={{ mb: 2, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, fontFamily: "'Ubuntu Sans', sans-serif" }}>
            {agent?.displayName || agentId}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            ID: {agentId}
            {agent?.system && (
              <Chip size="small" label="Agente de sistema" sx={{ ml: 1 }} />
            )}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Button startIcon={<RefreshIcon />} onClick={() => void load()} disabled={loading || saving}>
            Recargar
          </Button>
          <Button
            variant="contained"
            startIcon={<SaveIcon />}
            onClick={() => void handleSave()}
            disabled={loading || saving || !dirty || systemReadOnly}
            sx={{ bgcolor: '#FF6B35', '&:hover': { bgcolor: '#e55a28' } }}
          >
            Guardar
          </Button>
        </Stack>
      </Box>

      {systemReadOnly && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Este agente es de sistema: solo un administrador puede editarlo. Consulta <code>docs/firebase-admin-claim.md</code>.
        </Alert>
      )}

      <Paper variant="outlined" sx={{ p: 2 }}>
        {loading ? (
          <Box sx={{ py: 6, display: 'flex', justifyContent: 'center' }}>
            <CircularProgress />
          </Box>
        ) : (
          <Stack spacing={2}>
            <FormControlLabel
              control={
                <Switch
                  checked={enabled}
                  disabled={systemReadOnly}
                  onChange={(e) => { setEnabled(e.target.checked); markDirty(); }}
                />
              }
              label="Agente activo"
            />
            <TextField label="Nombre visible" value={displayName} disabled={systemReadOnly} onChange={(e) => { setDisplayName(e.target.value); markDirty(); }} fullWidth />
            <TextField label="Descripción" value={description} disabled={systemReadOnly} onChange={(e) => { setDescription(e.target.value); markDirty(); }} fullWidth multiline minRows={2} />
            <TextField
              label="Fragmentos RAG (topK)"
              type="number"
              value={ragTopK}
              disabled={systemReadOnly}
              onChange={(e) => { setRagTopK(Math.max(1, Number(e.target.value) || 5)); markDirty(); }}
              inputProps={{ min: 1, max: 20 }}
              sx={{ maxWidth: 200 }}
            />
            {agent?.type === 'conversational' && (
              <TextField
                label="Mensaje de bienvenida"
                value={welcomeMessage}
                disabled={systemReadOnly}
                onChange={(e) => { setWelcomeMessage(e.target.value); markDirty(); }}
                fullWidth
                multiline
                minRows={3}
                helperText="Soporta markdown. Usa {displayName} para el nombre configurado. Placeholder {user_rol} solo en instrucciones."
              />
            )}
            <TextField
              label="Instrucciones del sistema"
              value={instructions}
              disabled={systemReadOnly}
              onChange={(e) => { setInstructions(e.target.value); markDirty(); }}
              fullWidth
              multiline
              minRows={agentId === BUILTIN_TEST_CASE_AGENT_ID ? 22 : 18}
              helperText={
                agentId === BUILTIN_CHAT_AGENT_ID
                  ? 'Usa {user_rol} para inyectar el rol simulado del chat.'
                  : agentId === BUILTIN_TEST_CASE_AGENT_ID
                    ? 'Taxonomía y reglas de QA. El contrato de salida JSON no es editable (fijo en código).'
                    : undefined
              }
              sx={{
                '& .MuiInputBase-input': {
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                  fontSize: 13,
                  lineHeight: 1.5,
                },
              }}
            />
            {agentId === BUILTIN_TEST_CASE_AGENT_ID && (
              <Box sx={{ p: 2, bgcolor: 'action.hover', borderRadius: 1 }}>
                <Typography variant="subtitle2" gutterBottom>
                  Contrato de salida JSON (solo lectura)
                </Typography>
                <Typography
                  component="pre"
                  variant="caption"
                  sx={{ whiteSpace: 'pre-wrap', fontFamily: 'monospace', m: 0, maxHeight: 200, overflow: 'auto' }}
                >
                  {TEST_CASE_JSON_OUTPUT_CONTRACT.trim()}
                </Typography>
              </Box>
            )}
          </Stack>
        )}
      </Paper>
    </Box>
  );
};