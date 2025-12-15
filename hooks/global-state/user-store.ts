// userStore.ts
import { create } from "zustand";

type UserStore = {
  userId: string | null;
  brgyId: string | null;
  userType: string | null;
  setUser: (
    userId: string | null,
    brgyId: string | null,
    userType: string | null
  ) => void;
};

export const useUserStore = create<UserStore>((set) => ({
  userId: null,
  brgyId: null,
  userType: null,
  setUser: (userId, brgyId, userType) => set({ userId, brgyId, userType }),
}));
