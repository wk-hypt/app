import { Redirect } from 'expo-router';
import Auth from '../component/Auth';
import { showToast } from '../component/Toast';
import { useAuth } from '../context/AuthContext';
import { registerBiometric } from '../services/biometric';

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
      onLoginSuccess={async (user, role) => {
        if (role === 'student' && user.user_type === 'student') {
          const status = await registerBiometric(user.student_id);
          if (status === 'cancelled' || status === 'missing') return;
        }
        setSession(user, role);
        showToast('Signed in.');
      }}
    />
  );
}
