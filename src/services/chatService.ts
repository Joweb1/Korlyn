import { 
  collection, 
  query, 
  where, 
  orderBy, 
  getDocs, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  serverTimestamp,
  getDoc,
  limit,
  onSnapshot,
  or,
  and
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { OperationType, handleFirestoreError } from './workerService';

export interface ChatMessage {
  id: string;
  text: string;
  sender: 'user' | 'system';
  timestamp: any; // Using timestamp from Firestore or Date
  workers?: any[];
  suggestion?: string;
}

export interface ChatSession {
  id: string;
  userId: string;
  workerId?: string;
  title: string;
  messages: ChatMessage[];
  createdAt: any;
  updatedAt: any;
}

const COLLECTION_PATH = 'chats';

export async function hasPreviousInteraction(userId: string, workerId: string): Promise<boolean> {
  try {
    const q = query(
      collection(db, COLLECTION_PATH),
      or(
        and(where('userId', '==', userId), where('workerId', '==', workerId)),
        and(where('userId', '==', workerId), where('workerId', '==', userId))
      ),
      limit(1)
    );
    const snapshot = await getDocs(q);
    return !snapshot.empty;
  } catch (error) {
    console.error("Error checking interaction:", error);
    return false;
  }
}

export async function createDirectChat(userId: string, worker: any): Promise<string> {
  try {
    // Check if exists in either direction
    const q = query(
      collection(db, COLLECTION_PATH),
      or(
        and(where('userId', '==', userId), where('workerId', '==', worker.id)),
        and(where('userId', '==', worker.id), where('workerId', '==', userId))
      ),
      limit(1)
    );
    const existing = await getDocs(q);
    if (!existing.empty) return existing.docs[0].id;

    const docRef = await addDoc(collection(db, COLLECTION_PATH), {
      userId,
      workerId: worker.id,
      title: `Chat with ${worker.name}`,
      messages: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, COLLECTION_PATH);
    throw error;
  }
}

export async function getUserChats(userId: string): Promise<ChatSession[]> {
  try {
    const q = query(
      collection(db, COLLECTION_PATH),
      where('userId', '==', userId)
    );
    const snapshot = await getDocs(q);
    const chats = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as ChatSession));
    return chats.sort((a, b) => {
      const timeA = a.updatedAt?.toMillis ? a.updatedAt.toMillis() : (a.updatedAt || 0);
      const timeB = b.updatedAt?.toMillis ? b.updatedAt.toMillis() : (b.updatedAt || 0);
      return timeB - timeA;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COLLECTION_PATH);
    return [];
  }
}

export async function getDirectConversations(userId: string): Promise<any[]> {
  try {
    const q = query(
      collection(db, COLLECTION_PATH),
      or(where('userId', '==', userId), where('workerId', '==', userId))
    );
    const snapshot = await getDocs(q);
    const conversations = [];
    const chats = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));
    // Sort in memory
    chats.sort((a: any, b: any) => {
      const timeA = a.updatedAt?.toMillis ? a.updatedAt.toMillis() : (a.updatedAt || 0);
      const timeB = b.updatedAt?.toMillis ? b.updatedAt.toMillis() : (b.updatedAt || 0);
      return timeB - timeA;
    });

    for (const chatData of chats) {
      // If the current user is the worker, we want to show the customer's data
      // If the current user is the customer, we want to show the worker's data
      
      const otherPartyId = chatData.userId === userId ? chatData.workerId : chatData.userId;
      
      if (otherPartyId) {
        // Find if other party is a worker or just a user
        let otherPartyData = null;
        const workerDoc = await getDoc(doc(db, 'workers', otherPartyId));
        if (workerDoc.exists()) {
          otherPartyData = { id: workerDoc.id, ...workerDoc.data() };
        } else {
          // It might be a user who is not a worker
          const userDoc = await getDoc(doc(db, 'users', otherPartyId));
          if (userDoc.exists()) {
            otherPartyData = { id: userDoc.id, ...userDoc.data(), name: userDoc.data().name || 'User' };
          }
        }

        conversations.push({
          ...chatData,
          worker: otherPartyData // using 'worker' key for consistency with UI
        });
      }
    }
    return conversations;
  } catch (error) {
    console.error("Error getting direct conversations:", error);
    return [];
  }
}

export function subscribeToUserChats(userId: string, callback: (chats: ChatSession[]) => void) {
  const q = query(
    collection(db, COLLECTION_PATH),
    or(where('userId', '==', userId), where('workerId', '==', userId))
  );
  return onSnapshot(q, (snapshot) => {
    const chats = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as ChatSession));
    
    // Sort in memory
    chats.sort((a, b) => {
      const timeA = a.updatedAt?.toMillis ? a.updatedAt.toMillis() : (a.updatedAt || 0);
      const timeB = b.updatedAt?.toMillis ? b.updatedAt.toMillis() : (b.updatedAt || 0);
      return timeB - timeA;
    });

    callback(chats);
  }, (error) => {
    console.error("Error subscribing to user chats:", error);
  });
}

export async function createChat(userId: string, firstMessage?: string): Promise<string> {
  try {
    // Check if an AI assistant chat already exists for this user to prevent duplicates
    const q = query(
      collection(db, COLLECTION_PATH),
      where('userId', '==', userId),
      where('workerId', '==', null) // Firestore doesn't support '==' null easily in composite index usually, but let's try or filter in memory
    );
    
    // Better: check all user chats and filter in memory since user won't have thousands
    const existing = await getUserChats(userId);
    const aiChat = existing.find(c => !c.workerId);
    if (aiChat) return aiChat.id;

    const title = firstMessage 
      ? (firstMessage.length > 30 ? firstMessage.substring(0, 30) + '...' : firstMessage)
      : 'Korlyn AI Assistant';
      
    const docRef = await addDoc(collection(db, COLLECTION_PATH), {
      userId,
      workerId: null, // Explicitly set to null for AI chat
      title,
      messages: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, COLLECTION_PATH);
    throw error;
  }
}

function sanitizeData(data: any): any {
  if (data === undefined) return null;
  if (data === null) return null;
  
  // Handle Date objects
  if (data instanceof Date) return data;
  
  // Handle special Firestore objects like serverTimestamp()
  if (data && typeof data === 'object' && 'methodName' in data && data.methodName === 'serverTimestamp') {
    return data;
  }

  if (Array.isArray(data)) {
    return data.map(v => sanitizeData(v));
  }
  
  if (typeof data === 'object' && data.constructor === Object) {
    const clean: any = {};
    for (const key in data) {
      const val = sanitizeData(data[key]);
      if (val !== undefined && val !== null) {
        clean[key] = val;
      }
    }
    return clean;
  }
  
  return data;
}

export async function updateChatMessages(chatId: string, messages: ChatMessage[]) {
  try {
    const docRef = doc(db, COLLECTION_PATH, chatId);
    // Sanitize to remove undefined values which Firestore updateDoc does not support
    const sanitizedMessages = messages.map(msg => sanitizeData(msg));

    await updateDoc(docRef, {
      messages: sanitizedMessages,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, COLLECTION_PATH);
  }
}

export async function updateChatTitle(chatId: string, title: string) {
  try {
    const docRef = doc(db, COLLECTION_PATH, chatId);
    await updateDoc(docRef, {
      title,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, COLLECTION_PATH);
  }
}

export async function deleteChat(chatId: string) {
  try {
    const docRef = doc(db, COLLECTION_PATH, chatId);
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, COLLECTION_PATH);
  }
}

export function subscribeToChat(chatId: string, callback: (chat: ChatSession | null) => void) {
  const docRef = doc(db, COLLECTION_PATH, chatId);
  return onSnapshot(docRef, (doc) => {
    if (doc.exists()) {
      callback({ id: doc.id, ...doc.data() } as ChatSession);
    } else {
      callback(null);
    }
  }, (error) => {
    console.error("Error subscribing to chat:", error);
    callback(null);
  });
}
