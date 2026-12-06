import { useCallback } from 'react';
import useApiResource from './useApiResource';
import {
  fetchProfile,
  updateProfileName,
  requestPasswordChange,
} from '../services/profile';
import { useAuth } from '../context/auth-context';

export default function useProfile() {
  const { updateUser } = useAuth();
  const { loading, error, data, retry, setData } = useApiResource(fetchProfile);

  const saveName = useCallback(
    async (name) => {
      const updatedUser = await updateProfileName(name);
      setData(updatedUser);
      updateUser(updatedUser);
      return updatedUser;
    },
    [setData, updateUser]
  );

  const changePassword = useCallback(
    async ({ currentPassword, newPassword }) => {
      const result = await requestPasswordChange({ currentPassword, newPassword });
      return result;
    },
    []
  );

  return {
    loading,
    error,
    profile: data,
    retry,
    saveName,
    changePassword,
  };
}
