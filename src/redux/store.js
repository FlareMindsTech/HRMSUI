import { configureStore, combineReducers, createAction } from '@reduxjs/toolkit';
import authReducer, { clearAuth, login, logout } from './slices/authSlice';
import themeReducer from './slices/themeSlice';
import accessReducer from './slices/accessSlice';
import directoryReducer from './slices/directorySlice';
import organizationReducer from './slices/organizationSlice';
import assetsReducer from './slices/assetsSlice';
import onboardingReducer from './slices/onboardingSlice';
import tasksReducer from './slices/tasksSlice';

// Explicit reset action used by cross-tab logout and any caller that needs to
// purge tenant state without going through the logout thunk.
export const tenantSessionReset = createAction('session/resetTenant');

const appReducer = combineReducers({
  auth: authReducer,
  theme: themeReducer,
  access: accessReducer,
  directory: directoryReducer,
  organization: organizationReducer,
  assets: assetsReducer,
  onboarding: onboardingReducer,
  tasks: tasksReducer,
});

const isSessionReset = (action) =>
  tenantSessionReset.match(action) ||
  clearAuth.match(action) ||
  logout.pending.match(action) ||
  logout.fulfilled.match(action) ||
  login.pending.match(action) ||
  login.fulfilled.match(action);

export const rootReducer = (state, action) => {
  if (isSessionReset(action)) {
    // Preserve non-sensitive UI defaults (Light Mode / theme) only.
    state = state?.theme ? { theme: state.theme } : undefined;
  }
  return appReducer(state, action);
};

export const store = configureStore({ reducer: rootReducer });

export default store;
