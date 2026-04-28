export type Role = 'user' | 'system';
export type UserRole = 'user' | 'worker';
export type OnboardingStep = 'name' | 'role' | 'phone' | 'description' | 'skill' | 'image' | 'location' | 'completed';
export type OnboardingMode = 'form' | 'chat';

export interface OnboardingData {
  name: string;
  role: UserRole | null;
  phone: string;
  skill: string;
  description: string;
  keywords: string[];
  imageUrl: string;
  location: {
    lat: number;
    lng: number;
  } | null;
  locationName?: string;
}

export type AvailabilityStatus = 'available' | 'busy' | 'offline';

export interface UserProfile {
  uid: string;
  name: string;
  phone?: string;
  role: UserRole;
  description?: string;
  skills?: string[];
  keywords?: string[];
  availability?: AvailabilityStatus;
  location?: {
    lat: number;
    lng: number;
  };
  locationName?: string;
  createdAt: any;
}

export interface Worker {
  id: string;
  name: string;
  skill: string;
  description?: string;
  keywords?: string[];
  image: string;
  gallery?: string[];
  jobsCompleted?: number;
  totalRatings?: number;
  responseTime?: string;
  isVerified?: boolean;
  distance?: string; // Calculated at runtime
  distanceValue?: number; // Distance in km for sorting/filtering
  location: {
    lat: number;
    lng: number;
  };
  rating: number;
  phone: string;
  availability?: AvailabilityStatus;
}

export interface Rating {
  id: string;
  workerId: string;
  userId: string;
  userName: string;
  score: number;
  comment?: string;
  aiNotes?: string;
  createdAt: any;
}

export interface Message {
  id: string;
  text: string;
  sender: Role;
  timestamp: Date;
  workers?: Worker[];
  suggestion?: string;
}
