import { 
  setDoc, 
  doc, 
  getDoc, 
  serverTimestamp 
} from 'firebase/firestore';
import { 
  signInWithPopup, 
  GoogleAuthProvider,
  onAuthStateChanged,
  User as FirebaseUser,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword
} from 'firebase/auth';
import { db, auth } from '../lib/firebase';
import { UserProfile, UserRole } from '../types';

const googleProvider = new GoogleAuthProvider();

export async function loginWithGoogle(): Promise<FirebaseUser> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

const formatPhoneEmail = (phone: string) => `${phone.replace(/[^0-9]/g, '')}@korlyn.internal`;

export async function registerWithPhone(phone: string, pass: string): Promise<FirebaseUser> {
  const email = formatPhoneEmail(phone);
  const credential = await createUserWithEmailAndPassword(auth, email, pass);
  return credential.user;
}

export async function loginWithPhone(phone: string, pass: string): Promise<FirebaseUser> {
  const email = formatPhoneEmail(phone);
  const credential = await signInWithEmailAndPassword(auth, email, pass);
  return credential.user;
}

export async function createUserProfile(
  profile: Omit<UserProfile, 'createdAt'>, 
  skill?: string, 
  description?: string, 
  keywords?: string[], 
  imageUrl?: string
) {
  const userDoc = doc(db, 'users', profile.uid);
  const fullProfile = {
    ...profile,
    description,
    keywords,
    skill: skill || (keywords && keywords.length > 0 ? keywords[0] : ''),
    skills: skill ? [skill] : keywords || [],
    createdAt: serverTimestamp(),
  };
  await setDoc(userDoc, fullProfile);

  // If worker, also create a record in the workers collection for discovery
  if (profile.role === 'worker') {
    const workerDoc = doc(db, 'workers', profile.uid);
    await setDoc(workerDoc, {
      name: profile.name,
      phone: profile.phone || '',
      skill: (skill || 'general').toLowerCase(),
      description: description || '',
      keywords: keywords || [],
      image: imageUrl || 'https://images.unsplash.com/photo-1521791136064-7986c29596ba?w=400&h=400&fit=crop',
      location: profile.location,
      locationName: profile.locationName || '',
      rating: 4.5,
      available: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      ownerId: profile.uid
    });
  }

  return fullProfile;
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const userDoc = doc(db, 'users', uid);
  const snapshot = await getDoc(userDoc);
  if (snapshot.exists()) {
    return snapshot.data() as UserProfile;
  }
  return null;
}

export async function updateProfile(uid: string, data: Partial<UserProfile>) {
  const userDoc = doc(db, 'users', uid);
  const updateData: any = { ...data, updatedAt: serverTimestamp() };
  if (data.skills && data.skills.length > 0) {
    updateData.skill = data.skills[0];
  }
  await setDoc(userDoc, updateData, { merge: true });
  
  if (data.role === 'worker') {
    const workerDoc = doc(db, 'workers', uid);
    const workerSnapshot = await getDoc(workerDoc);
    
    if (!workerSnapshot.exists()) {
      // Need to create a full worker record because it's a new worker
      await setDoc(workerDoc, {
        name: data.name || '',
        phone: data.phone || '',
        skill: (data.skills && data.skills.length > 0) ? data.skills[0].toLowerCase() : 'general',
        description: data.description || '',
        keywords: data.skills || [],
        image: 'https://images.unsplash.com/photo-1521791136064-7986c29596ba?w=400&h=400&fit=crop',
        rating: 4.5,
        totalRatings: 0,
        available: true,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    } else {
      // Just update changed fields
      const workerUpdate: any = {
        updatedAt: serverTimestamp()
      };
      if (data.name) workerUpdate.name = data.name;
      if (data.phone) workerUpdate.phone = data.phone;
      if (data.skills && data.skills.length > 0) {
        workerUpdate.skill = data.skills[0].toLowerCase();
        workerUpdate.keywords = data.skills;
      }
      if (data.locationName) workerUpdate.locationName = data.locationName;
      if (data.location) workerUpdate.location = data.location;
      
      await setDoc(workerDoc, workerUpdate, { merge: true });
    }
  }
}

export function subscribeToAuth(callback: (user: FirebaseUser | null) => void) {
  return onAuthStateChanged(auth, callback);
}
