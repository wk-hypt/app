import { Redirect } from 'expo-router';
import { useAuth } from '../context/AuthContext';

export default function Index() {
  const { currentUser, currentUserRole } = useAuth();

  if (!currentUser) {
    return <Redirect href="/login" />;
  }

  if (currentUserRole === 'staff') {
    return <Redirect href="/(staff)/dashboard" />;
  }

  return <Redirect href="/(student)/home" />;
}
