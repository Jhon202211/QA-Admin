import { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { Link as RouterLink } from 'react-router-dom';
import { useNotify } from 'react-admin';
import {
  createCustomAiAgent,
  listAiAgents,
  type AiAgentRecord,
  type AiAgentType,
} from '../../services/aiAgentsService';

const TYPE_LABELS: Record<AiAgentType, string> = {
  conversational: 'Conversacional',
  test_case_generator: 'Casos de prueba',
  custom: 'Personalizado',
};

export const AgentsPage = () => {
  const notify = useNotify();
  const [agents, setAgents] = useState<AiAgentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newId, setNewId] = useState('');
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newType, setNewType] = useState<AiAgentType>('custom');
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setAgents(await listAiAgents());
    } catch {
      notify('No se pudo cargar la lista de agentes', { type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async () => {
    const id = newId.trim().toLowerCase().replace(/\s+/g, '-');
    if (!id || !newName.trim()) {
      notify('Identificador y nombre son obligatorios', { type: 'warning' });
      return;
    }
    setCreating(true);
    try {
      await createCustomAiAgent({
        id,
        displayName: newName.trim(),
        description: newDescription.trim(),
        type: newType,
      });
      setDialogOpen(false);
      setNewId('');
      setNewName('');
      setNewDescription('');
      await load();
      notify('Agente creado', { type: 'success' });
    } catch (e) {
      notify(e instanceof Error ? e.message : 'No se pudo crear el agente', { type: 'error' });
    } finally {
      setCreating(false);
    }
  };

  return (
    <Box sx={{ pt: { xs: 1.5, sm: 3 }, pr: { xs: 1.5, sm: 3 }, pb: { xs: 1.5, sm: 3 }, pl: 0 }}>
      <Box sx={{ mb: 2, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, fontFamily: "'Ubuntu Sans', sans-serif" }}>
            Agentes
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mt: 1 }}>
            Plantillas de comportamiento para chat, generación de casos y otros flujos de IA. Todos usan la misma base de
            conocimiento y la configuración en <strong>Integración LLM</strong>.
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setDialogOpen(true)} sx={{ bgcolor: '#FF6B35', '&:hover': { bgcolor: '#e55a28' } }}>
          Nuevo agente
        </Button>
      </Box>

      {loading ? (
        <Box sx={{ py: 6, display: 'flex', justifyContent: 'center' }}>
          <CircularProgress />
        </Box>
      ) : (
        <Grid container spacing={2}>
          {agents.map((agent) => (
            <Grid key={agent.id} size={{ xs: 12, md: 6, lg: 4 }}>
              <Card variant="outlined">
                <CardActionArea component={RouterLink} to={`/ia/agentes/${agent.id}`}>
                  <CardContent>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                      <Typography variant="h6" sx={{ fontWeight: 600 }}>
                        {agent.displayName || agent.id}
                      </Typography>
                      {agent.system && <Chip size="small" label="Sistema" color="default" />}
                      {!agent.enabled && <Chip size="small" label="Inactivo" color="warning" />}
                    </Stack>
                    <Chip size="small" label={TYPE_LABELS[agent.type]} sx={{ mb: 1 }} />
                    <Typography variant="body2" color="text.secondary">
                      {agent.description || 'Sin descripción'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                      RAG topK: {agent.ragTopK}
                    </Typography>
                  </CardContent>
                </CardActionArea>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      <Dialog open={dialogOpen} onClose={() => !creating && setDialogOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Nuevo agente</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Identificador"
              value={newId}
              onChange={(e) => setNewId(e.target.value)}
              helperText="Kebab-case, único (ej: soporte-visitantes)"
              fullWidth
            />
            <TextField label="Nombre visible" value={newName} onChange={(e) => setNewName(e.target.value)} fullWidth />
            <TextField
              label="Descripción"
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              fullWidth
              multiline
              minRows={2}
            />
            <TextField
              label="Tipo"
              select
              value={newType}
              onChange={(e) => setNewType(e.target.value as AiAgentType)}
              fullWidth
              SelectProps={{ native: true }}
            >
              <option value="custom">Personalizado</option>
              <option value="conversational">Conversacional</option>
              <option value="test_case_generator">Generador de casos</option>
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)} disabled={creating}>
            Cancelar
          </Button>
          <Button variant="contained" onClick={() => void handleCreate()} disabled={creating}>
            Crear
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};