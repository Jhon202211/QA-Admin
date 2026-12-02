import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import type { LailaMessage, LailaMessageRole, LailaConversation } from '../types/openLaila';

const MESSAGES_COLLECTION = 'ia_chat_messages';
const CONVERSATIONS_COLLECTION = 'ia_chat_conversations';
const LEGACY_MESSAGES_COLLECTION = 'openlaila_messages';
const LEGACY_CONVERSATIONS_COLLECTION = 'openlaila_conversations';

const migrationStorageKey = (userId: string) => `ia_chat_firestore_migrated_${userId}`;

const assertConversationOwner = async (conversationId: string, userId: string): Promise<void> => {
  const snap = await getDoc(doc(db, CONVERSATIONS_COLLECTION, conversationId));
  if (!snap.exists() || snap.data().userId !== userId) {
    throw new Error('No tienes permiso para acceder a esta conversación');
  }
};

/**
 * Copia conversaciones y mensajes del usuario desde colecciones legadas (una vez).
 */
export const ensureIaChatFirestoreMigrated = async (userId: string): Promise<void> => {
  if (typeof localStorage !== 'undefined' && localStorage.getItem(migrationStorageKey(userId)) === 'done') {
    return;
  }

  const newConvs = await getDocs(
    query(collection(db, CONVERSATIONS_COLLECTION), where('userId', '==', userId))
  );
  if (!newConvs.empty) {
    localStorage.setItem(migrationStorageKey(userId), 'done');
    return;
  }

  const legacyConvs = await getDocs(
    query(collection(db, LEGACY_CONVERSATIONS_COLLECTION), where('userId', '==', userId))
  );
  if (legacyConvs.empty) {
    localStorage.setItem(migrationStorageKey(userId), 'done');
    return;
  }

  for (const convDoc of legacyConvs.docs) {
    await setDoc(doc(db, CONVERSATIONS_COLLECTION, convDoc.id), convDoc.data());
  }

  const legacyMsgs = await getDocs(
    query(collection(db, LEGACY_MESSAGES_COLLECTION), where('userId', '==', userId))
  );
  for (let offset = 0; offset < legacyMsgs.docs.length; offset += 400) {
    const batch = writeBatch(db);
    legacyMsgs.docs.slice(offset, offset + 400).forEach((msgDoc) => {
      batch.set(doc(db, MESSAGES_COLLECTION, msgDoc.id), msgDoc.data());
    });
    await batch.commit();
  }

  localStorage.setItem(migrationStorageKey(userId), 'done');
};

/**
 * Escucha las conversaciones de un usuario (activas o archivadas).
 */
export const subscribeToLailaConversations = (
  userId: string,
  archived: boolean,
  onChange: (conversations: LailaConversation[]) => void,
  onError?: (error: unknown) => void
): (() => void) => {
  // Eliminamos orderBy para evitar la necesidad de índices compuestos
  const q = query(collection(db, CONVERSATIONS_COLLECTION), where('userId', '==', userId));

  return onSnapshot(
    q,
    (snapshot) => {
      const conversations = snapshot.docs
        .filter((d) => Boolean(d.data().archived) === archived)
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: data.userId,
            title: data.title,
            createdAt: (data.createdAt as Timestamp)?.toDate() || new Date(),
            archived: data.archived,
            lastMessageAt: (data.lastMessageAt as Timestamp)?.toDate() || new Date(),
          } as LailaConversation;
        })
        .sort((a, b) => b.lastMessageAt.getTime() - a.lastMessageAt.getTime());
      onChange(conversations);
    },
    (error) => {
      console.error('[IaChatConversationService] Error escuchando conversaciones:', error);
      onError?.(error);
    }
  );
};

/**
 * Escucha los mensajes de una conversación real.
 */
export const subscribeToLailaMessages = (
  userId: string,
  conversationId: string,
  onChange: (messages: LailaMessage[]) => void,
  onError?: (error: unknown) => void
): (() => void) => {
  let messagesUnsub: (() => void) | undefined;
  let cancelled = false;

  const convUnsub = onSnapshot(
    doc(db, CONVERSATIONS_COLLECTION, conversationId),
    (convSnap) => {
      if (cancelled) return;
      if (!convSnap.exists() || convSnap.data().userId !== userId) {
        messagesUnsub?.();
        messagesUnsub = undefined;
        onChange([]);
        onError?.(new Error('No tienes permiso para ver esta conversación'));
        return;
      }

      if (messagesUnsub) return;

      const q = query(
        collection(db, MESSAGES_COLLECTION),
        where('conversationId', '==', conversationId)
      );

      messagesUnsub = onSnapshot(
        q,
        (snapshot) => {
          const messages = snapshot.docs
            .map((d) => {
              const data = d.data();
              if (data.userId !== userId) return null;

              return {
                id: d.id,
                userId: data.userId,
                conversationId: data.conversationId,
                role: data.role as LailaMessageRole,
                content: data.content as string,
                createdAt: (data.createdAt as Timestamp)?.toDate() || new Date(),
                sources: data.sources as string[] | undefined,
              } as LailaMessage;
            })
            .filter((m): m is LailaMessage => m !== null)
            .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
          onChange(messages);
        },
        (error) => {
          console.error('[IaChatConversationService] Error escuchando mensajes:', error);
          onError?.(error);
        }
      );
    },
    (error) => {
      console.error('[IaChatConversationService] Error validando conversación:', error);
      onError?.(error);
    }
  );

  return () => {
    cancelled = true;
    convUnsub();
    messagesUnsub?.();
  };
};

/**
 * Asigna los mensajes del formato antiguo a una conversación real.
 * Si el usuario ya archivó un "Chat recuperado", se reutiliza ese documento
 * para que el historial no vuelva a aparecer como conversación activa.
 */
export const migrateLegacyLailaMessages = async (
  userId: string
): Promise<{ id: string; archived: boolean } | null> => {
  const messagesSnapshot = await getDocs(
    query(collection(db, MESSAGES_COLLECTION), where('userId', '==', userId))
  );
  const legacyMessages = messagesSnapshot.docs.filter((messageDoc) => {
    const conversationId = messageDoc.data().conversationId;
    return !conversationId || conversationId === 'legacy';
  });

  if (legacyMessages.length === 0) return null;

  const conversationsSnapshot = await getDocs(
    query(collection(db, CONVERSATIONS_COLLECTION), where('userId', '==', userId))
  );
  const recoveredConversation = conversationsSnapshot.docs.find((conversationDoc) => {
    const data = conversationDoc.data();
    return data.legacyMigrated === true || (data.title === 'Chat recuperado' && data.archived === true);
  });

  let conversationId: string;
  let archived: boolean;

  if (recoveredConversation) {
    conversationId = recoveredConversation.id;
    archived = Boolean(recoveredConversation.data().archived);
  } else {
    conversationId = await createLailaConversation(userId, 'Chat recuperado');
    archived = false;
  }

  // Firestore admite como máximo 500 operaciones por lote.
  for (let index = 0; index < legacyMessages.length; index += 450) {
    const batch = writeBatch(db);
    legacyMessages.slice(index, index + 450).forEach((messageDoc) => {
      batch.update(messageDoc.ref, { conversationId });
    });
    await batch.commit();
  }

  await updateDoc(doc(db, CONVERSATIONS_COLLECTION, conversationId), {
    legacyMigrated: true,
    lastMessageAt: serverTimestamp(),
  });

  return { id: conversationId, archived };
};

/**
 * Crea una nueva conversación para un usuario.
 */
export const createLailaConversation = async (
  userId: string,
  title: string = 'Nueva conversación'
): Promise<string> => {
  const docRef = await addDoc(collection(db, CONVERSATIONS_COLLECTION), {
    userId,
    title,
    archived: false,
    createdAt: serverTimestamp(),
    lastMessageAt: serverTimestamp(),
  });
  return docRef.id;
};

/**
 * Archiva o desarchiva una conversación.
 */
export const archiveLailaConversation = async (
  userId: string,
  conversationId: string,
  archived: boolean = true
): Promise<void> => {
  await assertConversationOwner(conversationId, userId);
  await updateDoc(doc(db, CONVERSATIONS_COLLECTION, conversationId), {
    archived,
    lastMessageAt: serverTimestamp(),
  });
};

/**
 * Agrega un mensaje a una conversación.
 */
export const addLailaMessage = async (
  userId: string,
  conversationId: string,
  role: LailaMessageRole,
  content: string,
  sources?: string[]
): Promise<void> => {
  const batch = writeBatch(db);
  const messageRef = doc(collection(db, MESSAGES_COLLECTION));

  batch.set(messageRef, {
    userId,
    conversationId,
    role,
    content,
    sources: sources ?? [],
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, CONVERSATIONS_COLLECTION, conversationId), {
    lastMessageAt: serverTimestamp(),
  });

  await batch.commit();
};

/** 
 * Actualiza el título de una conversación.
 */
export const updateLailaConversationTitle = async (
  userId: string,
  conversationId: string,
  title: string
): Promise<void> => {
  await assertConversationOwner(conversationId, userId);
  await updateDoc(doc(db, CONVERSATIONS_COLLECTION, conversationId), {
    title,
  });
};

/**
 * Elimina una conversación y todos sus mensajes asociados.
 */
export const deleteLailaConversation = async (userId: string, conversationId: string): Promise<void> => {
  await assertConversationOwner(conversationId, userId);
  const batch = writeBatch(db);

  // 1. Buscar y eliminar todos los mensajes de la conversación
  const messagesSnapshot = await getDocs(
    query(collection(db, MESSAGES_COLLECTION), where('conversationId', '==', conversationId))
  );
  messagesSnapshot.docs.forEach((messageDoc) => {
    batch.delete(messageDoc.ref);
  });

  // 2. Eliminar el documento de la conversación
  batch.delete(doc(db, CONVERSATIONS_COLLECTION, conversationId));

  await batch.commit();
};

/** 
 * Elimina (o limpia) mensajes. Nota: En este nuevo modelo, 
 * preferimos archivar o crear nuevos chats. 
 */
export const clearLailaConversation = async (_messages: LailaMessage[]): Promise<void> => {
  // Mantengo la función por compatibilidad, pero su uso cambiará
  // ... implementar si es necesario borrar realmente ...
};
