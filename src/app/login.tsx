import { Redirect } from 'expo-router';
import { Alert } from 'react-native';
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
          if (status === 'cancelled') {
            Alert.alert('Fingerprint', 'Sign-in stays here until you confirm your fingerprint. It is used to approve payments.');
            return;
          }
          if (status === 'missing') {
            Alert.alert('Fingerprint', 'Add a fingerprint in your phone settings, then sign in again.');
            return;
          }
        }
        setSession(user, role);
        showToast('Signed in.');
      }}
    />
  );
}
