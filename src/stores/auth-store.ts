import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

// Session lives in sessionStorage so each browser tab can hold a different simulated login.
export const useAuth = create<{ userId: string | null; login: (id: string) => void; logout: () => void }>()(
  persist((set) => ({ userId: null, login: (userId) => set({ userId }), logout: () => set({ userId: null }) }),
    { name: 'pam-session', skipHydration: true, storage: createJSONStorage(() => sessionStorage) }),
);
