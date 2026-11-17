import { useState } from 'react'
import { Alert, Image, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { supabase } from '../../lib/supabase'
import { appStyles } from '../styles/style'

export default function Auth() {
  const [id, setId] = useState('') // Student ID or Staff ID
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [role, setRole] = useState<'student' | 'staff'>('student') // Role toggle
  const [isSignUp, setIsSignUp] = useState(false) // Mode toggle (Sign In vs Sign Up)
  const styles = appStyles

  // Format ID into a fake email for Supabase based on the role
  const formatEmailFromId = (id: string, currentRole: string) => {
    const cleanId = id.trim().toLowerCase()
    return currentRole === 'student' ? `${cleanId}@student.parking.local` : `${cleanId}@staff.parking.local`
  }

  async function handleAuthAction() {
    if (!id || !password) {
      Alert.alert('Error', `Please enter your ${role === 'student' ? 'Student ID' : 'Staff ID'} and password.`)
      return
    }

    setLoading(true)
    const formattedEmail = formatEmailFromId(id, role)

    if (isSignUp) {
      // --- SIGN UP LOGIC (Students only or general) ---
      const { data, error } = await supabase.auth.signUp({
        email: formattedEmail,
        password: password,
        options: {
          data: { role: role, user_id: id.trim() }
        }
      })

      if (error) {
        Alert.alert('Sign Up Failed', error.message)
      } else {
        // If it's a student, insert into the 'students' table
        if (role === 'student' && data?.user) {
          const { error: dbError } = await supabase.from('students').insert([
            { id: data.user.id, student_id: id.trim() }
          ])
          if (dbError) console.error("Database insert error:", dbError.message)
        }
        Alert.alert('Success', 'Account created successfully! You can now sign in.')
        setIsSignUp(false) // Switch back to sign in view
      }
    } else {
      // --- SIGN IN LOGIC ---
      const { error } = await supabase.auth.signInWithPassword({
        email: formattedEmail,
        password: password,
      })

      if (error) {
        Alert.alert('Sign In Failed', error.message)
      }
    }
    setLoading(false)
  }

  return (
    <View style={styles.container}>
      <View style={appStyles.topBox}> 
        <Image 
          source={require("@/assets/images/logo.png")} 
          style={appStyles.logo} 
          resizeMode="contain" 
        />
      </View>

      <View style={styles.loginForm}>

        {/* Role Toggle Tabs (Student / Staff) */}
        <View style={localStyles.roleContainer}>
          <TouchableOpacity 
            style={[localStyles.roleTab, role === 'student' && localStyles.activeRoleTab]}
            onPress={() => { setRole('student'); setIsSignUp(false); }}
          >
            <Text style={[localStyles.roleText, role === 'student' && localStyles.activeRoleText]}>Student</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[localStyles.roleTab, role === 'staff' && localStyles.activeRoleTab]}
            onPress={() => { setRole('staff'); setIsSignUp(false); }} // Staff usually don't self-signup
          >
            <Text style={[localStyles.roleText, role === 'staff' && localStyles.activeRoleText]}>Staff</Text>
          </TouchableOpacity>
        </View>

        {/* Identifier Input (Student ID or Staff ID) */}
        <View style={[styles.verticallySpaced, styles.mt20]}>
          <Text style={styles.label}>{role === 'student' ? 'Student ID' : 'Staff ID'}</Text>
          <TextInput
            onChangeText={(text) => setId(text)}
            value={id}
            placeholder={role === 'student' ? "e.g. 2312345" : "e.g. ADMIN123"}
            autoCapitalize="none"
            style={styles.input}
          />
        </View>
        
        <View style={styles.verticallySpaced}>
          <Text style={styles.label}>Password</Text>
          <TextInput
            onChangeText={(text) => setPassword(text)}
            value={password}
            secureTextEntry={true}
            placeholder="Password"
            autoCapitalize="none"
            style={styles.input}
          />
        </View>

        {/* Action Button (Sign In / Sign Up) */}
        <View style={[styles.verticallySpaced, styles.mt20]}>
          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleAuthAction}
            disabled={loading}
          >
            <Text style={styles.buttonText}>{isSignUp ? 'Register Account' : 'Log In'}</Text>
          </TouchableOpacity>
        </View>

        {/* Toggle between Sign In and Sign Up (Only shown for Students) */}
        {role === 'student' && (
          <TouchableOpacity 
            onPress={() => setIsSignUp(!isSignUp)} 
            style={localStyles.switchModeContainer}
          >
            <Text style={localStyles.switchModeText}>
              {isSignUp ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  )
}

// Local auxiliary styles for the toggle elements
const localStyles = StyleSheet.create({
  roleContainer: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    padding: 4,
    marginBottom: 10,
  },
  roleTab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 6,
  },
  activeRoleTab: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    elevation: 2,
  },
  roleText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
  },
  activeRoleText: {
    color: '#1E293B',
  },
  switchModeContainer: {
    marginTop: 15,
    alignItems: 'center',
  },
  switchModeText: {
    color: '#2563EB',
    fontSize: 14,
    fontWeight: '500',
  },
})