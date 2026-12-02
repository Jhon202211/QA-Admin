import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import { execFile } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import dotenv from 'dotenv';
import { Server } from 'socket.io';
import http from 'http';
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, addDoc, query, where, getDocs, updateDoc, doc, Timestamp } from 'firebase/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();
dotenv.config({ path: path.resolve(__dirname, '.env.automation'), override: true });

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
};

const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp);

let adminDb = null;
let adminFieldValue = null;
const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
if (serviceAccountJson) {
  try {
    const { default: admin } = await import('firebase-admin');
    if (!admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.cert(JSON.parse(serviceAccountJson)),
      });
    }
    adminDb = admin.firestore();
    adminFieldValue = admin.firestore.FieldValue;
    console.log('[automation-server] Firestore Admin SDK activo para escrituras.');
  } catch (error) {
    console.error('[automation-server] No se pudo inicializar firebase-admin:', error);
  }
} else {
  console.warn(
    '[automation-server] FIREBASE_SERVICE_ACCOUNT_JSON no configurado; las escrituras usan SDK web y pueden fallar con reglas estrictas.'
  );
}

async function saveTestResult(data) {
  if (adminDb) {
    await adminDb.collection('test_results').add(data);
    return;
  }
  await addDoc(collection(db, 'test_results'), data);
}

async function updateAutomationCase(docId, data) {
  if (adminDb) {
    await adminDb.collection('automation').doc(docId).update(data);
    return;
  }
  await updateDoc(doc(db, 'automation', docId), data);
}

async function findAutomationByTestFile(testFile) {
  if (adminDb) {
    const snap = await adminDb.collection('automation').where('test_file', '==', testFile).get();
    return snap.docs.map((d) => d.id);
  }
  const q = query(collection(db, 'automation'), where('test_file', '==', testFile));
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map((d) => d.id);
}

const TEST_FILE_PATTERN = /^[a-zA-Z0-9._-]+\.spec\.ts$/;
const TESTS_DIR = path.join(__dirname, 'automation', 'tests');

function resolveSafeTestFile(testFile) {
  if (typeof testFile !== 'string' || !TEST_FILE_PATTERN.test(testFile)) {
    return null;
  }
  const resolved = path.resolve(TESTS_DIR, testFile);
  const testsRoot = path.resolve(TESTS_DIR);
  if (resolved !== path.join(testsRoot, testFile) && !resolved.startsWith(`${testsRoot}${path.sep}`)) {
    return null;
  }
  if (!fs.existsSync(resolved)) {
    return null;
  }
  return testFile;
}

function requireAutomationAuth(req, res, next) {
  const expected = process.env.AUTOMATION_SERVER_TOKEN?.trim();
  if (!expected) {
    return res.status(503).json({
      error: 'AUTOMATION_SERVER_TOKEN no configurado en el servidor de automatización',
    });
  }
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (token !== expected) {
    return res.status(401).json({ error: 'No autorizado' });
  }
  return next();
}

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
    methods: ['GET', 'POST'],
  },
});

const PORT = Number(process.env.AUTOMATION_PORT || 9000);
const HOST = process.env.AUTOMATION_BIND_HOST?.trim() || '127.0.0.1';

app.use(cors({ origin: ['http://localhost:3000', 'http://127.0.0.1:3000'] }));
app.use(bodyParser.json());
app.use('/api/tests', requireAutomationAuth);

app.get('/api/tests/files', (req, res) => {
  if (!fs.existsSync(TESTS_DIR)) {
    return res.status(404).json({ error: 'La carpeta de tests no existe' });
  }

  try {
    const files = fs
      .readdirSync(TESTS_DIR)
      .filter((file) => file.endsWith('.spec.ts'))
      .map((file) => ({ id: file, name: file }));
    return res.json(files);
  } catch (error) {
    console.error('Error al listar archivos de test:', error);
    return res.status(500).json({ error: 'Error al listar archivos de test' });
  }
});

app.post('/api/tests/execute', (req, res) => {
  const { test_file: rawTestFile, planId, planName, caseId } = req.body ?? {};
  const test_file = resolveSafeTestFile(rawTestFile);

  if (!test_file) {
    return res.status(400).json({
      error: 'test_file inválido. Solo se permiten nombres como login.spec.ts',
    });
  }

  console.log(`Ejecutando test: ${test_file} (Plan: ${planName || 'Ninguno'})`);

  execFile(
    'npx',
    ['playwright', 'install', '--with-deps', 'chromium', '--dry-run'],
    { cwd: __dirname },
  (installErr) => {
    if (installErr) {
      console.error('Chromium no está instalado o faltan dependencias');
      return res.status(400).json({
        status: 'error',
        error_type: 'browser_missing',
        message: 'Chromium no está instalado. Por favor, ejecuta: npx playwright install chromium',
        suggestion: 'npx playwright install chromium',
      });
    }

    res.json({ status: 'started', message: `Ejecución de ${test_file} iniciada` });

    const startTime = Date.now();
    const child = execFile(
      'npx',
      ['playwright', 'test', `automation/tests/${test_file}`, '--project=chromium', '-c', 'playwright.config.ts'],
      { cwd: __dirname },
    );

    child.stdout?.on('data', (data) => {
      io.emit('test-log', { type: 'stdout', data: data.toString() });
    });

    child.stderr?.on('data', (data) => {
      io.emit('test-log', { type: 'stderr', data: data.toString() });
    });

    child.on('close', async (code) => {
      const duration = Math.round((Date.now() - startTime) / 1000);
      const status = code === 0 ? 'passed' : 'failed';
      const testNameClean = test_file.replace('.spec.ts', '').replace(/_/g, ' ');

      console.log(`Test ${test_file} finalizado con estado: ${status} en ${duration}s`);

      io.emit('test-finished', {
        status,
        duration,
        test_file,
        name: testNameClean,
        planId: planId || null,
        caseId: caseId || null,
      });

      let screenshotUrl = null;
      if (status === 'failed') {
        const testName = test_file.replace('.spec.ts', '');
        const screenshotsDir = path.join(__dirname, 'test-results', `${testName}-chromium`, 'test-failed-1.png');
        try {
          if (fs.existsSync(screenshotsDir)) {
            const screenshotBuffer = fs.readFileSync(screenshotsDir);
            screenshotUrl = `data:image/png;base64,${screenshotBuffer.toString('base64')}`;
          }
        } catch (e) {
          console.error('Error al leer screenshot:', e);
        }
      }

      try {
        const resultData = {
          name: testNameClean,
          test_file,
          status,
          duration,
          date: new Date().toISOString(),
          executionType: 'automated',
          planId: planId || '-',
          planName: planName || (planId ? 'Cargando...' : 'Sin plan de pruebas'),
          createdAt: adminFieldValue ? adminFieldValue.serverTimestamp() : Timestamp.now(),
          screenshotUrl,
          error: status === 'failed' ? 'Fallo en la ejecución de Playwright. Revisa los logs.' : null,
        };

        await saveTestResult(resultData);
        console.log(`Resultado guardado en test_results para el plan: ${planName || 'Ninguno'}`);
      } catch (e) {
        console.error('Error al guardar en test_results:', e);
      }

      try {
        const docIds = await findAutomationByTestFile(test_file);
        for (const automationId of docIds) {
          await updateAutomationCase(automationId, {
            last_status: status,
            last_duration: duration,
            updatedAt: adminFieldValue ? adminFieldValue.serverTimestamp() : Timestamp.now(),
          });
        }
        console.log('Caso de automatización actualizado');
      } catch (e) {
        console.error('Error al actualizar caso en automation:', e);
      }
    });
  });
});

server.listen(PORT, HOST, () => {
  if (HOST === '0.0.0.0') {
    console.warn('[automation-server] ADVERTENCIA: escuchando en todas las interfaces (0.0.0.0)');
  }
  console.log(`Servidor de ejecución local con WebSockets en http://${HOST}:${PORT}`);
});