# Asignar claim `admin` en Firebase Auth

Los agentes de sistema (`ai_agents` con `system: true`) y documentos de conocimiento sensibles requieren el custom claim `admin: true`.

## Requisitos

- Proyecto Firebase con **Authentication** habilitado.
- Cuenta de servicio con rol **Firebase Authentication Admin** (o usar Firebase Admin SDK local).

## Script Node (una vez por usuario)

Crea un archivo fuera del repo con la ruta a tu JSON de cuenta de servicio y ejecuta:

```bash
npm install firebase-admin --no-save
```

```javascript
// set-admin-claim.mjs
import { readFileSync } from 'fs';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const serviceAccount = JSON.parse(readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS, 'utf8'));
initializeApp({ credential: cert(serviceAccount) });

const uid = process.argv[2];
if (!uid) {
  console.error('Uso: node set-admin-claim.mjs <UID>');
  process.exit(1);
}

await getAuth().setCustomUserClaims(uid, { admin: true });
console.log(`Claim admin asignado a ${uid}. El usuario debe cerrar sesión y volver a entrar.`);
```

```bash
export GOOGLE_APPLICATION_CREDENTIALS=/ruta/segura/service-account.json
node set-admin-claim.mjs <UID_DEL_USUARIO>
```

## Verificación en QAScope

1. Cierra sesión y vuelve a iniciar sesión.
2. En consola del navegador: `(await firebase.auth().currentUser.getIdTokenResult()).claims.admin` debe ser `true`.
3. En la app, `authProvider.getPermissions` debe devolver `{ role: 'admin' }` y permitir editar agentes de sistema.