import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut as firebaseSignOut } from 'firebase/auth';
import { ActionsView } from './components/ActionsView';
import { AuthOnboarding } from './components/AuthOnboarding';
import { CitiesView } from './components/CitiesView';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HealthView } from './components/HealthView';
import { PlannerView } from './components/PlannerView';
import { ProfileModal } from './components/ProfileModal';
import { TopBar } from './components/TopBar';
import {
  createDemoPlans,
  createDemoProfile,
  PRESET_CITIES,
} from './data/catalog';
import {
  fetchAirQuality,
  localAddActionLog,
  localDeleteAccount,
  localDeletePlan,
  localRemoveCity,
  localSaveCity,
  localSavePlan,
  localSignIn,
  localSignUp,
  localUpdateProfile,
} from './lib/apiClient';
import { auth, googleProvider } from './lib/firebase';
import {
  addFirestoreActionLog,
  deleteAllFirestoreUserData,
  deleteFirestorePlan,
  loadOrCreateFirestoreProfile,
  removeFirestoreCity,
  saveFirestoreCity,
  saveFirestorePlan,
  subscribeUserCollections,
  updateFirestoreProfile,
} from './lib/firestoreStore';
import type {
  AgeRange,
  AirQualityData,
  CityLocation,
  NavTab,
  PlanItem,
  ReductionActionDef,
  ReductionActionLog,
  SensitivityTag,
  UserProfile,
} from './types/air';

function AppInner() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [localToken, setLocalToken] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [profileOpen, setProfileOpen] = useState(false);

  const [savedCities, setSavedCities] = useState<CityLocation[]>([PRESET_CITIES[0], PRESET_CITIES[4]]);
  const [selectedCity, setSelectedCity] = useState<CityLocation>(PRESET_CITIES[0]);
  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [actionLogs, setActionLogs] = useState<ReductionActionLog[]>([]);

  const [airData, setAirData] = useState<AirQualityData | null>(null);
  const [loadingAir, setLoadingAir] = useState(false);
  const [airError, setAirError] = useState<string | null>(null);

  const unsubFirestoreRef = useRef<(() => void) | null>(null);

  const enterDemoMode = useCallback(() => {
    const demoProf = createDemoProfile();
    setProfile(demoProf);
    setLocalToken(null);
    setSelectedCity(demoProf.homeLocation);
    setSavedCities([PRESET_CITIES[0], PRESET_CITIES[1], PRESET_CITIES[4]]);
    setPlans(createDemoPlans());
    setActionLogs([]);
    setAuthError(null);
  }, []);

  // Handle ?autostart=1 and Firebase Auth listener
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      enterDemoMode();
      setAuthReady(true);
      return;
    }

    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      if (unsubFirestoreRef.current) {
        unsubFirestoreRef.current();
        unsubFirestoreRef.current = null;
      }

      if (fbUser) {
        try {
          const baseDemo = createDemoProfile();
          const hydrated = await loadOrCreateFirestoreProfile(fbUser.uid, {
            ...baseDemo,
            uid: fbUser.uid,
            authMode: 'firebase',
            displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Member',
            email: fbUser.email || undefined,
          });
          setProfile(hydrated);
          setSelectedCity(hydrated.homeLocation);
          setLocalToken(null);

          unsubFirestoreRef.current = subscribeUserCollections(fbUser.uid, {
            onCities: (cities) => {
              setSavedCities(cities.length > 0 ? cities : [hydrated.homeLocation]);
            },
            onPlans: (loadedPlans) => setPlans(loadedPlans),
            onActions: (loadedActions) => setActionLogs(loadedActions),
          });
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : 'Unable to load cloud profile.');
        }
      }
      setAuthReady(true);
    });

    return () => {
      unsubAuth();
      if (unsubFirestoreRef.current) {
        unsubFirestoreRef.current();
      }
    };
  }, [enterDemoMode]);

  // Apply reduced-motion class cleanly
  useEffect(() => {
    if (profile?.preferences.reducedMotion) {
      document.documentElement.classList.add('reduced-motion');
    } else {
      document.documentElement.classList.remove('reduced-motion');
    }
  }, [profile?.preferences.reducedMotion]);

  const loadAir = useCallback(async (city: CityLocation) => {
    setLoadingAir(true);
    setAirError(null);
    try {
      const data = await fetchAirQuality(city);
      setAirData(data);
    } catch (err) {
      setAirError(err instanceof Error ? err.message : 'Could not fetch air quality data.');
    } finally {
      setLoadingAir(false);
    }
  }, []);

  useEffect(() => {
    if (profile) {
      void loadAir(selectedCity);
    }
  }, [profile?.uid, selectedCity.id, loadAir]);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Google sign-in popup was closed or blocked. You can also use Email Sign Up or Demo Mode.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLocalSignUp = async (params: {
    email: string;
    password: string;
    displayName: string;
    ageRange: AgeRange;
    guardianMode: boolean;
    homeLocation: CityLocation;
    sensitivities: SensitivityTag[];
  }) => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const base: UserProfile = {
        uid: 'pending',
        authMode: 'local',
        displayName: params.displayName,
        email: params.email,
        ageRange: params.ageRange,
        guardianMode: params.guardianMode,
        sensitivities: params.sensitivities,
        homeLocation: params.homeLocation,
        workLocation: null,
        preferences: {
          aqiScale: 'us',
          tempUnit: 'c',
          language: 'en',
          notificationsEnabled: true,
          reducedMotion: false,
        },
      };
      const res = await localSignUp(params.email, params.password, base);
      setLocalToken(res.token);
      setProfile(res.profile);
      setSelectedCity(res.profile.homeLocation);
      setSavedCities(res.savedCities.length ? res.savedCities : [res.profile.homeLocation]);
      setPlans(res.plans);
      setActionLogs(res.actionLogs);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-up failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLocalSignIn = async (email: string, password: string) => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const res = await localSignIn(email, password);
      setLocalToken(res.token);
      if (res.profile) {
        setProfile(res.profile);
        setSelectedCity(res.profile.homeLocation);
        setSavedCities(res.savedCities.length ? res.savedCities : [res.profile.homeLocation]);
      }
      setPlans(res.plans);
      setActionLogs(res.actionLogs);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSaveProfile = async (updated: UserProfile) => {
    setProfile(updated);
    if (updated.authMode === 'firebase') {
      await updateFirestoreProfile(updated.uid, updated);
    } else if (updated.authMode === 'local' && localToken) {
      await localUpdateProfile(localToken, updated);
    }
  };

  const handleToggleSaveCity = async (city: CityLocation) => {
    if (!profile) return;
    const exists = savedCities.some((c) => c.id === city.id);
    if (exists) {
      setSavedCities((prev) => prev.filter((c) => c.id !== city.id));
      if (profile.authMode === 'firebase') {
        await removeFirestoreCity(profile.uid, city.id);
      } else if (profile.authMode === 'local' && localToken) {
        await localRemoveCity(localToken, city.id);
      }
    } else {
      setSavedCities((prev) => [...prev, city]);
      if (profile.authMode === 'firebase') {
        await saveFirestoreCity(profile.uid, city);
      } else if (profile.authMode === 'local' && localToken) {
        await localSaveCity(localToken, city);
      }
    }
  };

  const handleSavePlan = async (plan: PlanItem, isNew: boolean) => {
    if (!profile) return;
    setPlans((prev) =>
      isNew ? [plan, ...prev] : prev.map((p) => (p.id === plan.id ? plan : p))
    );
    if (profile.authMode === 'firebase') {
      await saveFirestorePlan(profile.uid, plan, isNew);
    } else if (profile.authMode === 'local' && localToken) {
      await localSavePlan(localToken, plan);
    }
  };

  const handleDeletePlan = async (planId: string) => {
    if (!profile) return;
    setPlans((prev) => prev.filter((p) => p.id !== planId));
    if (profile.authMode === 'firebase') {
      await deleteFirestorePlan(profile.uid, planId);
    } else if (profile.authMode === 'local' && localToken) {
      await localDeletePlan(localToken, planId);
    }
  };

  const handleLogAction = async (action: ReductionActionDef) => {
    if (!profile) return;
    const now = new Date();
    const log: ReductionActionLog = {
      id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      actionId: action.id,
      title: action.title,
      category: action.category,
      dateKey: now.toISOString().slice(0, 10),
      createdAt: now.toISOString(),
    };
    setActionLogs((prev) => [log, ...prev]);
    if (profile.authMode === 'firebase') {
      await addFirestoreActionLog(profile.uid, log);
    } else if (profile.authMode === 'local' && localToken) {
      await localAddActionLog(localToken, log);
    }
  };

  const handleSignOut = async () => {
    if (profile?.authMode === 'firebase') {
      await firebaseSignOut(auth);
    }
    setProfile(null);
    setLocalToken(null);
    setPlans([]);
    setActionLogs([]);
    setProfileOpen(false);
  };

  const handleDeleteAccountData = async () => {
    if (!profile) return;
    if (profile.authMode === 'firebase') {
      await deleteAllFirestoreUserData(profile.uid);
      await firebaseSignOut(auth);
    } else if (profile.authMode === 'local' && localToken) {
      await localDeleteAccount(localToken);
    }
    setProfile(null);
    setLocalToken(null);
    setPlans([]);
    setActionLogs([]);
    setProfileOpen(false);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#f6f9f8] flex items-center justify-center p-6">
        <p className="text-sm font-medium text-slate-600">Loading BreatheRight.ai...</p>
      </div>
    );
  }

  if (!profile) {
    return (
      <AuthOnboarding
        onGoogleSignIn={handleGoogleSignIn}
        onLocalSignUp={handleLocalSignUp}
        onLocalSignIn={handleLocalSignIn}
        onDemoEnter={enterDemoMode}
        authError={authError}
        authBusy={authBusy}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#f6f9f8] text-slate-900 flex flex-col pb-20 md:pb-8">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        profile={profile}
        onOpenProfile={() => setProfileOpen(true)}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {activeTab === 'dashboard' && (
          <DashboardView
            profile={profile}
            selectedCity={selectedCity}
            savedCities={savedCities}
            airData={airData}
            loadingAir={loadingAir}
            airError={airError}
            plans={plans}
            onSelectCity={setSelectedCity}
            onRefreshAir={() => void loadAir(selectedCity)}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === 'planner' && (
          <PlannerView
            profile={profile}
            selectedCity={selectedCity}
            airData={airData}
            plans={plans}
            onSavePlan={handleSavePlan}
            onDeletePlan={handleDeletePlan}
          />
        )}

        {activeTab === 'cities' && (
          <CitiesView
            profile={profile}
            savedCities={savedCities}
            selectedCity={selectedCity}
            onSelectCity={(city) => {
              setSelectedCity(city);
              setActiveTab('dashboard');
            }}
            onToggleSaveCity={handleToggleSaveCity}
          />
        )}

        {activeTab === 'health' && <HealthView profile={profile} />}

        {activeTab === 'actions' && (
          <ActionsView actionLogs={actionLogs} onLogAction={handleLogAction} />
        )}
      </main>

      <footer className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 border-t border-slate-200 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-4">
        <span>BreatheRight.ai · Air-quality intelligence & daily planner</span>
        <span>
          Air data via Open-Meteo Copernicus CAMS · Personalization settings remain private to your account
        </span>
      </footer>

      {profileOpen && (
        <ProfileModal
          profile={profile}
          onClose={() => setProfileOpen(false)}
          onSaveProfile={handleSaveProfile}
          onDeleteAccountData={handleDeleteAccountData}
          onSignOut={handleSignOut}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppInner />
    </ErrorBoundary>
  );
}
