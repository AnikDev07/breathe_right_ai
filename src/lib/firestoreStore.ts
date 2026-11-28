import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type {
  CityLocation,
  PlanItem,
  ReductionActionLog,
  UserProfile,
} from '../types/air';

function sanitizeId(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 120);
  return clean || 'item';
}

export async function loadOrCreateFirestoreProfile(
  uid: string,
  defaultProfile: UserProfile
): Promise<UserProfile> {
  const userPath = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid,
        authMode: 'firebase',
        displayName: String(data.displayName || defaultProfile.displayName),
        email: typeof data.email === 'string' ? data.email : auth.currentUser?.email || undefined,
        ageRange: data.ageRange || defaultProfile.ageRange,
        guardianMode: Boolean(data.guardianMode),
        sensitivities: Array.isArray(data.sensitivities) ? data.sensitivities.slice(0, 6) : [],
        homeLocation: data.homeLocation || defaultProfile.homeLocation,
        workLocation: data.workLocation ?? null,
        preferences: data.preferences || defaultProfile.preferences,
      };
    }

    const payload = {
      uid,
      displayName: defaultProfile.displayName.slice(0, 80),
      ...(defaultProfile.email ? { email: defaultProfile.email.slice(0, 120) } : {}),
      ageRange: defaultProfile.ageRange,
      guardianMode: defaultProfile.guardianMode,
      sensitivities: defaultProfile.sensitivities.slice(0, 6),
      homeLocation: {
        name: defaultProfile.homeLocation.name.slice(0, 80),
        country: defaultProfile.homeLocation.country.slice(0, 80),
        lat: defaultProfile.homeLocation.lat,
        lon: defaultProfile.homeLocation.lon,
      },
      workLocation: defaultProfile.workLocation
        ? {
            name: defaultProfile.workLocation.name.slice(0, 80),
            country: defaultProfile.workLocation.country.slice(0, 80),
            lat: defaultProfile.workLocation.lat,
            lon: defaultProfile.workLocation.lon,
          }
        : null,
      preferences: defaultProfile.preferences,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', uid), payload);
    return { ...defaultProfile, uid, authMode: 'firebase' };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function updateFirestoreProfile(uid: string, profile: UserProfile): Promise<void> {
  const userPath = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: profile.displayName.trim().slice(0, 80),
      ...(profile.email ? { email: profile.email.slice(0, 120) } : {}),
      ageRange: profile.ageRange,
      guardianMode: profile.guardianMode,
      sensitivities: profile.sensitivities.slice(0, 6),
      homeLocation: {
        name: profile.homeLocation.name.slice(0, 80),
        country: profile.homeLocation.country.slice(0, 80),
        lat: profile.homeLocation.lat,
        lon: profile.homeLocation.lon,
      },
      workLocation: profile.workLocation
        ? {
            name: profile.workLocation.name.slice(0, 80),
            country: profile.workLocation.country.slice(0, 80),
            lat: profile.workLocation.lat,
            lon: profile.workLocation.lon,
          }
        : null,
      preferences: profile.preferences,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function saveFirestoreCity(uid: string, city: CityLocation): Promise<void> {
  const cityId = sanitizeId(city.id);
  const path = `users/${uid}/savedCities/${cityId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'savedCities', cityId), {
      uid,
      cityId,
      name: city.name.slice(0, 80),
      country: (city.country || 'Global').slice(0, 80),
      lat: city.lat,
      lon: city.lon,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeFirestoreCity(uid: string, cityIdRaw: string): Promise<void> {
  const cityId = sanitizeId(cityIdRaw);
  const path = `users/${uid}/savedCities/${cityId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'savedCities', cityId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveFirestorePlan(uid: string, plan: PlanItem, isNew: boolean): Promise<void> {
  const planId = sanitizeId(plan.id);
  const path = `users/${uid}/plans/${planId}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'users', uid, 'plans', planId), {
        uid,
        title: plan.title.slice(0, 120),
        activityType: plan.activityType,
        travelMethod: plan.travelMethod,
        locationName: plan.locationName.slice(0, 100),
        lat: plan.lat,
        lon: plan.lon,
        scheduledTime: plan.scheduledTime.slice(0, 16),
        durationMinutes: Math.max(5, Math.min(720, plan.durationMinutes)),
        completed: Boolean(plan.completed),
        reminderEnabled: Boolean(plan.reminderEnabled),
        suggestionStatus: plan.suggestionStatus,
        suggestionSummary: plan.suggestionSummary.slice(0, 500),
        suggestionRationale: plan.suggestionRationale.slice(0, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'users', uid, 'plans', planId), {
        title: plan.title.slice(0, 120),
        activityType: plan.activityType,
        travelMethod: plan.travelMethod,
        locationName: plan.locationName.slice(0, 100),
        lat: plan.lat,
        lon: plan.lon,
        scheduledTime: plan.scheduledTime.slice(0, 16),
        durationMinutes: Math.max(5, Math.min(720, plan.durationMinutes)),
        completed: Boolean(plan.completed),
        reminderEnabled: Boolean(plan.reminderEnabled),
        suggestionStatus: plan.suggestionStatus,
        suggestionSummary: plan.suggestionSummary.slice(0, 500),
        suggestionRationale: plan.suggestionRationale.slice(0, 500),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteFirestorePlan(uid: string, planIdRaw: string): Promise<void> {
  const planId = sanitizeId(planIdRaw);
  const path = `users/${uid}/plans/${planId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'plans', planId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addFirestoreActionLog(uid: string, log: ReductionActionLog): Promise<void> {
  const logId = sanitizeId(log.id);
  const path = `users/${uid}/actionLogs/${logId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'actionLogs', logId), {
      uid,
      actionId: sanitizeId(log.actionId).slice(0, 64),
      title: log.title.slice(0, 120),
      category: log.category.slice(0, 40),
      dateKey: log.dateKey.slice(0, 16),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAllFirestoreUserData(uid: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const sub of ['savedCities', 'plans', 'actionLogs'] as const) {
      const q = query(collection(db, 'users', uid, sub), where('uid', '==', uid));
      const snap = await getDocs(q);
      snap.forEach((d) => batch.delete(d.ref));
    }
    batch.delete(doc(db, 'users', uid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}

export function subscribeUserCollections(
  uid: string,
  callbacks: {
    onCities: (cities: CityLocation[]) => void;
    onPlans: (plans: PlanItem[]) => void;
    onActions: (logs: ReductionActionLog[]) => void;
  }
): () => void {
  const citiesQ = query(collection(db, 'users', uid, 'savedCities'), where('uid', '==', uid));
  const plansQ = query(collection(db, 'users', uid, 'plans'), where('uid', '==', uid));
  const actionsQ = query(collection(db, 'users', uid, 'actionLogs'), where('uid', '==', uid));

  const unsubCities = onSnapshot(
    citiesQ,
    (snap) => {
      callbacks.onCities(
        snap.docs.map((d) => {
          const v = d.data();
          return {
            id: String(v.cityId || d.id),
            name: String(v.name),
            country: String(v.country),
            lat: Number(v.lat),
            lon: Number(v.lon),
          };
        })
      );
    },
    (error) => handleFirestoreError(error, OperationType.LIST, `users/${uid}/savedCities`)
  );

  const unsubPlans = onSnapshot(
    plansQ,
    (snap) => {
      callbacks.onPlans(
        snap.docs.map((d) => {
          const v = d.data();
          return {
            id: d.id,
            title: String(v.title),
            activityType: v.activityType,
            travelMethod: v.travelMethod,
            locationName: String(v.locationName),
            lat: Number(v.lat),
            lon: Number(v.lon),
            scheduledTime: String(v.scheduledTime),
            durationMinutes: Number(v.durationMinutes),
            completed: Boolean(v.completed),
            reminderEnabled: Boolean(v.reminderEnabled),
            suggestionStatus: v.suggestionStatus,
            suggestionSummary: String(v.suggestionSummary || ''),
            suggestionRationale: String(v.suggestionRationale || ''),
            createdAt: v.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
            updatedAt: v.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
          };
        })
      );
    },
    (error) => handleFirestoreError(error, OperationType.LIST, `users/${uid}/plans`)
  );

  const unsubActions = onSnapshot(
    actionsQ,
    (snap) => {
      callbacks.onActions(
        snap.docs.map((d) => {
          const v = d.data();
          return {
            id: d.id,
            actionId: String(v.actionId),
            title: String(v.title),
            category: String(v.category),
            dateKey: String(v.dateKey),
            createdAt: v.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
          };
        })
      );
    },
    (error) => handleFirestoreError(error, OperationType.LIST, `users/${uid}/actionLogs`)
  );

  return () => {
    unsubCities();
    unsubPlans();
    unsubActions();
  };
}
