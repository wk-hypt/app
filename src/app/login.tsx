import { Redirect } from 'expo-router';
import Auth from '../component/Auth';
import { useAuth } from '../context/AuthContext';

export default function LoginScreen() {
  const { currentUser, currentUserRole, setSession } = useAuth();

  if (currentUserRole === 'staff') {
    return <Redirect href="/(staff)/dashboard" />;
  }

  if (currentUserRole === 'student' && currentUser != null) {
    return <Redirect href="/(student)/home" />;
  }

  //means users havent login yet
  return (
    //login form page
    <Auth
      onLoginSuccess={(user, role) => {
        setSession(user, role);
      }}
    />
  );
}
