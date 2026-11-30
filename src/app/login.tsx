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
        let biometricNote = '';
        if (role === 'student' && user.user_type === 'student') {
          try {
            await registerBiometric(user.student_id);
          } catch (error: unknown) {
            biometricNote = error instanceof Error ? error.message : 'Face ID could not be registered.';
          }
        }
        setSession(user, role);
        showToast(biometricNote ? `${biometricNote} You are signed in.` : 'Signed in.', biometricNote ? 'info' : 'success');
      }}
    />
  );
}
