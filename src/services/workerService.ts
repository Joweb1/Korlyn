import { 
  collection, query, where, getDocs, setDoc, doc, 
  serverTimestamp, onSnapshot, addDoc, runTransaction,
  limit, orderBy 
} from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { Worker, Rating } from '../types';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function subscribeToWorker(workerId: string, callback: (worker: Worker | null) => void) {
  const docRef = doc(db, 'workers', workerId);
  return onSnapshot(docRef, (doc) => {
    if (doc.exists()) {
      callback({ id: doc.id, ...doc.data() } as Worker);
    } else {
      callback(null);
    }
  }, (error) => {
    console.error("Error subscribing to worker:", error);
    callback(null);
  });
}

export function subscribeToRatings(workerId: string, callback: (ratings: Rating[]) => void) {
  const q = query(
    collection(db, 'ratings'),
    where('workerId', '==', workerId),
    limit(50)
  );
  
  return onSnapshot(q, (snapshot) => {
    const ratings = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as Rating));
    
    ratings.sort((a, b) => {
      const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.createdAt || 0);
      const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.createdAt || 0);
      return timeB - timeA;
    });

    callback(ratings);
  }, (error) => {
    console.error("Error subscribing to ratings:", error);
    callback([]);
  });
}

export async function submitRating(ratingData: Omit<Rating, 'id' | 'createdAt'>) {
  try {
    const workerRef = doc(db, 'workers', ratingData.workerId);
    
    await runTransaction(db, async (transaction) => {
      const workerDoc = await transaction.get(workerRef);
      if (!workerDoc.exists()) throw new Error("Worker not found");
      
      const worker = workerDoc.data();
      const currentRating = worker.rating || 0;
      const currentCount = worker.totalRatings || 0;
      
      const newCount = currentCount + 1;
      const newRating = ((currentRating * currentCount) + ratingData.score) / newCount;
      
      transaction.update(workerRef, {
        rating: Number(newRating.toFixed(1)),
        totalRatings: newCount,
        updatedAt: serverTimestamp()
      });
      
      const ratingRef = doc(collection(db, 'ratings'));
      const sanitizedData = Object.fromEntries(
        Object.entries(ratingData).filter(([_, v]) => v !== undefined)
      );

      transaction.set(ratingRef, {
        ...sanitizedData,
        createdAt: serverTimestamp()
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'ratings');
  }
}

export async function searchWorkers(searchCriteria: string | string[], userLocation?: { lat: number, lng: number }): Promise<Worker[]> {
  const path = 'workers';
  const criteria = Array.isArray(searchCriteria) ? searchCriteria : [searchCriteria];
  
  try {
    const workersMap = new Map<string, Worker>();
    
    if (criteria.length === 0 || (criteria.length === 1 && !criteria[0])) {
      const qAll = query(collection(db, path), limit(50));
      const allSnap = await getDocs(qAll);
      allSnap.forEach(doc => {
        const data = doc.data();
        workersMap.set(doc.id, { id: doc.id, ...data } as Worker);
      });
    } else {
      const normalizedKeywords = criteria
        .map(k => k.toLowerCase().trim())
        .filter(k => k.length > 0);

      const promises: Promise<any>[] = [];
      normalizedKeywords.forEach(keyword => {
        promises.push(getDocs(query(collection(db, path), where('skill', '==', keyword))));
        promises.push(getDocs(query(collection(db, path), where('keywords', 'array-contains', keyword))));
      });

      const snapshots = await Promise.all(promises);
      snapshots.forEach(snapshot => {
        snapshot.forEach((doc: any) => {
          if (!workersMap.has(doc.id)) {
            const data = doc.data();
            workersMap.set(doc.id, { id: doc.id, ...data } as Worker);
          }
        });
      });
    }

    let workersResult = Array.from(workersMap.values());

    workersResult = workersResult.map(worker => {
      // Robust location check
      const hasUserLoc = userLocation && typeof userLocation.lat === 'number' && typeof userLocation.lng === 'number';
      const hasWorkerLoc = worker.location && typeof worker.location.lat === 'number' && typeof worker.location.lng === 'number';

      if (hasUserLoc && hasWorkerLoc) {
        const distKm = getDistanceKm(
          userLocation!.lat,
          userLocation!.lng,
          worker.location.lat,
          worker.location.lng
        );
        return {
          ...worker,
          distance: distKm < 1 ? `${(distKm * 1000).toFixed(0)}m away` : `${distKm.toFixed(1)}km away`,
          distanceValue: distKm
        };
      }
      
      console.warn(`Distance unknown for worker ${worker.name}. HasUserLoc: ${hasUserLoc}, HasWorkerLoc: ${hasWorkerLoc}`);
      return { ...worker, distance: 'Near you' }; // Friendlier than "Distance unknown"
    });

    if (userLocation) {
      return workersResult.sort((a, b) => (a.distanceValue || 999) - (b.distanceValue || 999));
    }
    return workersResult.sort((a, b) => b.rating - a.rating);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

export async function getReverseGeocoding(lat: number, lng: number): Promise<string> {
  const apiKey = (import.meta as any).env.VITE_GOOGLE_MAPS_API_KEY;
  if (!apiKey) return "Unknown Area";
  
  try {
    const response = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${apiKey}`);
    const data = await response.json();
    
    if (data.status === 'OK' && data.results.length > 0) {
      // Find the best result that has administrative areas
      const bestResult = data.results.find((r: any) => 
        r.address_components.some((c: any) => c.types.includes('administrative_area_level_1'))
      ) || data.results[0];

      const components = bestResult.address_components;
      const subLocality = components.find((c: any) => c.types.includes('sublocality_level_1'));
      const locality = components.find((c: any) => c.types.includes('locality'));
      const lga = components.find((c: any) => c.types.includes('administrative_area_level_2'));
      const state = components.find((c: any) => c.types.includes('administrative_area_level_1'));
      
      const localArea = subLocality?.long_name || locality?.long_name || lga?.long_name;
      const region = state?.long_name;

      if (localArea && region) return `${localArea}, ${region}`;
      if (region) return region;
      return localArea || data.results[0].formatted_address?.split(',')[0] || "Unknown Area";
    }
    return "Unknown Area";
  } catch (error) {
    console.error("Geocoding error:", error);
    return "Unknown Area";
  }
}

export async function getUniqueSkills(): Promise<string[]> {
  try {
    const q = query(collection(db, 'workers'), limit(100));
    const snapshot = await getDocs(q);
    const skills = new Set<string>();
    snapshot.forEach(doc => {
      const data = doc.data();
      if (data.skill) skills.add(data.skill.toLowerCase());
    });
    return Array.from(skills);
  } catch (error) {
    console.error("Error fetching unique skills:", error);
    return [];
  }
}

function getDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function deg2rad(deg: number) {
  return deg * (Math.PI / 180);
}
