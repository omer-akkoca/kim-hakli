import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { Session } from '@supabase/supabase-js';
import { IUser } from '@/src/types';

interface AuthState {
  session: Session | null;
  user: IUser | null;
  total_credits: number;
  profile_photo: string | null;
  loading: boolean;
}

const initialState: AuthState = {
  session: null,
  user: null,
  total_credits: 0,
  profile_photo: null,
  loading: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setAuthLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },
    setSession: (state, action: PayloadAction<Session | null>) => {
      const previousUserId = state.session?.user.id;
      state.session = action.payload;

      // Yeni bir kullanıcı oturumu geldiğinde profil yüklenene kadar yükleniyor say;
      // böylece yönlendirme profil bilgisi gelmeden yapılmaz.
      if (action.payload?.user && action.payload.user.id !== previousUserId) {
        state.loading = true;
      }
    },
    setUser: (state, action: PayloadAction<IUser>) => {
      state.user = action.payload;
    },
    setProfilePhoto: (state, action: PayloadAction<string>) => {
      state.profile_photo = action.payload;
    },
    setReferralSource: (state, action: PayloadAction<string>) => {
      if (state.user) {
        state.user.referral_source = action.payload;
      }
    },
    setTotalCredits: (state, action: PayloadAction<number>) => {
      state.total_credits = action.payload;
    },
    increaseCredit: (state, action: PayloadAction<number>) => {
      state.total_credits += action.payload;
    },
    resetAuth: (state) => {
      state.session = null;
      state.user = null;
      state.total_credits = 0;
      state.profile_photo = null;
      state.loading = false;
    },
  },
});

export const {
  setAuthLoading,
  setSession,
  setUser,
  resetAuth,
  setProfilePhoto,
  setReferralSource,
  increaseCredit,
  setTotalCredits,
} = authSlice.actions;
export const authReducer = authSlice.reducer;
