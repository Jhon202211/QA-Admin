import {
  Box,
  Card,
  CardContent,
  Chip,
  Divider,
  FormControl,
  FormControlLabel,
  Grid,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Switch,
  TextField,
  Typography,
  useTheme,
} from '@mui/material';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import type { LlmProvider, QaScopeLlmConfig } from '../../utils/qaScopeConfigStorage';

type LlmProviderSettingsCardProps = {
  config: QaScopeLlmConfig;
  onChange: (field: keyof QaScopeLlmConfig, value: string | boolean) => void;
  title?: string;
  description?: string;
};

export const LlmProviderSettingsCard = ({
  config,
  onChange,
  title = 'Proveedor LLM',
  description = 'Credenciales y modelo usados por los agentes de IA (chat, generación de casos de prueba, etc.).',
}: LlmProviderSettingsCardProps) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const setProvider = (provider: LlmProvider) => {
    onChange('llmProvider', provider);
  };

  return (
    <Card sx={{ backgroundColor: isDark ? '#2B2D42' : '#FFFFFF' }}>
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <AutoAwesomeIcon sx={{ color: '#FF6B35' }} />
            <Typography variant="h6" sx={{ color: 'text.primary', fontWeight: 600 }}>
              {title}
            </Typography>
          </Box>
          <FormControlLabel
            control={
              <Switch
                checked={config.llmEnabled}
                onChange={(e) => {
                  onChange('llmEnabled', e.target.checked);
                  onChange('openaiEnabled', e.target.checked);
                }}
              />
            }
            label="Activar IA"
            labelPlacement="start"
          />
        </Box>
        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
          {description}
        </Typography>
        <Divider sx={{ mb: 3 }} />

        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 4 }}>
            <Stack spacing={1.5}>
              {(
                [
                  { value: 'openai', label: 'OpenAI', color: '#10A37F', desc: 'GPT-4o · GPT-4o Mini' },
                  { value: 'ollama_cloud', label: 'Ollama Cloud', color: '#FF6B35', desc: 'LLaMA · Qwen · Mistral' },
                  { value: 'deepseek', label: 'DeepSeek', color: '#4F94EF', desc: 'DeepSeek Chat · Reasoner' },
                  { value: 'groq', label: 'Groq', color: '#F55036', desc: 'Llama · GPT-OSS · Qwen (rápido)' },
                ] as const
              ).map((p) => (
                <Card
                  key={p.value}
                  onClick={() => config.llmEnabled && setProvider(p.value)}
                  sx={{
                    cursor: config.llmEnabled ? 'pointer' : 'default',
                    border: `2px solid ${config.llmProvider === p.value && config.llmEnabled ? p.color : 'transparent'}`,
                    backgroundColor:
                      config.llmProvider === p.value && config.llmEnabled
                        ? isDark
                          ? '#1A1C2E'
                          : '#F5F5F5'
                        : isDark
                          ? '#1A1C2E'
                          : '#FAFAFA',
                    opacity: config.llmEnabled ? 1 : 0.5,
                    transition: 'all 0.2s ease',
                    '&:hover': config.llmEnabled ? { borderColor: p.color, transform: 'translateY(-2px)' } : {},
                  }}
                >
                  <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700, color: 'text.primary' }}>
                        {p.label}
                      </Typography>
                      {config.llmProvider === p.value && config.llmEnabled && (
                        <Chip
                          label="activo"
                          size="small"
                          sx={{ backgroundColor: p.color, color: '#fff', height: 18, fontSize: '0.65rem' }}
                        />
                      )}
                    </Box>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                      {p.desc}
                    </Typography>
                  </CardContent>
                </Card>
              ))}
            </Stack>
          </Grid>

          <Grid size={{ xs: 12, md: 8 }}>
            {config.llmEnabled ? (
              <Box sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider', height: '100%' }}>
                <Stack spacing={2}>
                  {config.llmProvider === 'openai' && (
                    <>
                      <TextField
                        fullWidth
                        type="password"
                        label="API Key de OpenAI"
                        value={config.openaiApiKey}
                        onChange={(e) => onChange('openaiApiKey', e.target.value)}
                        placeholder="sk-..."
                        helperText="Obtén tu API key en platform.openai.com/api-keys"
                      />
                      <FormControl fullWidth>
                        <InputLabel>Modelo</InputLabel>
                        <Select
                          value={config.openaiModel}
                          onChange={(e) => onChange('openaiModel', e.target.value)}
                          label="Modelo"
                        >
                          <MenuItem value="gpt-4o-mini">GPT-4o Mini — rápido y económico</MenuItem>
                          <MenuItem value="gpt-4o">GPT-4o — máxima capacidad</MenuItem>
                          <MenuItem value="gpt-4-turbo">GPT-4 Turbo</MenuItem>
                        </Select>
                      </FormControl>
                    </>
                  )}

                  {config.llmProvider === 'ollama_cloud' && (
                    <>
                      <TextField
                        fullWidth
                        type="password"
                        label="API Key de Ollama"
                        value={config.ollamaApiKey}
                        onChange={(e) => onChange('ollamaApiKey', e.target.value)}
                        placeholder="ollama_..."
                      />
                      <TextField
                        fullWidth
                        label="Modelo"
                        value={config.ollamaModel}
                        onChange={(e) => onChange('ollamaModel', e.target.value)}
                        placeholder="llama3.2"
                      />
                      <TextField
                        fullWidth
                        label="URL base (opcional)"
                        value={config.ollamaBaseUrl}
                        onChange={(e) => onChange('ollamaBaseUrl', e.target.value)}
                      />
                    </>
                  )}

                  {config.llmProvider === 'deepseek' && (
                    <>
                      <TextField
                        fullWidth
                        type="password"
                        label="API Key de DeepSeek"
                        value={config.deepseekApiKey}
                        onChange={(e) => onChange('deepseekApiKey', e.target.value)}
                        placeholder="sk-..."
                      />
                      <FormControl fullWidth>
                        <InputLabel>Modelo</InputLabel>
                        <Select
                          value={config.deepseekModel}
                          onChange={(e) => onChange('deepseekModel', e.target.value)}
                          label="Modelo"
                        >
                          <MenuItem value="deepseek-chat">DeepSeek Chat</MenuItem>
                          <MenuItem value="deepseek-reasoner">DeepSeek Reasoner</MenuItem>
                        </Select>
                      </FormControl>
                    </>
                  )}

                  {config.llmProvider === 'groq' && (
                    <>
                      <TextField
                        fullWidth
                        type="password"
                        label="API Key de Groq"
                        value={config.groqApiKey}
                        onChange={(e) => onChange('groqApiKey', e.target.value)}
                        placeholder="gsk_..."
                        helperText="Obtén tu API key en console.groq.com/keys"
                      />
                      <FormControl fullWidth>
                        <InputLabel>Modelo</InputLabel>
                        <Select
                          value={config.groqModel}
                          onChange={(e) => onChange('groqModel', e.target.value)}
                          label="Modelo"
                        >
                          <MenuItem value="llama-3.3-70b-versatile">Llama 3.3 70B Versatile</MenuItem>
                          <MenuItem value="openai/gpt-oss-120b">GPT-OSS 120B</MenuItem>
                          <MenuItem value="openai/gpt-oss-20b">GPT-OSS 20B — rápido</MenuItem>
                          <MenuItem value="qwen/qwen3-32b">Qwen3 32B</MenuItem>
                          <MenuItem value="llama-3.1-8b-instant">Llama 3.1 8B Instant — más económico</MenuItem>
                        </Select>
                      </FormControl>
                    </>
                  )}
                </Stack>
              </Box>
            ) : (
              <Box
                sx={{
                  height: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '2px dashed',
                  borderColor: 'divider',
                  borderRadius: 2,
                  p: 4,
                }}
              >
                <Typography variant="body2" sx={{ color: 'text.secondary', textAlign: 'center' }}>
                  Activa la IA para configurar el proveedor de lenguaje.
                </Typography>
              </Box>
            )}
          </Grid>
        </Grid>
      </CardContent>
    </Card>
  );
};