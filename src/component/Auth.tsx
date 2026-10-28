// src/component/Auth.tsx
import { Ionicons } from '@expo/vector-icons'
import { BlurView } from 'expo-blur'
import { useState } from 'react'
import { Image, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { AuthController } from '../controllers/AuthController'

interface AuthProps {
  onLoginSuccess?: (user: any, role: 'student' | 'staff') => void;
}

export default function Auth({ onLoginSuccess }: AuthProps) {
  const [identifier, setIdentifier] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [role, setRole] = useState<'student' | 'staff'>('student')
  const [isSignUp, setIsSignUp] = useState(false)

  async function onSubmit() {
    setLoading(true)

    if (isSignUp) {
      await AuthController.handleSignUp(identifier, name, password, (user) => {
        setIsSignUp(false)
        setName('')
        setPassword('')
      })
    } else if (role === 'staff') {
      await AuthController.handleStaffAuthAction(identifier, password, (staffUser) => {
        if (onLoginSuccess) {
          onLoginSuccess(staffUser, 'staff')
        }
      })
    } else {
      await AuthController.handleStudentAuthAction(identifier, password, (studentUser) => {
        if (onLoginSuccess) {
          onLoginSuccess(studentUser, 'student')
        }
      })
    }

    setLoading(false)
  }

  return (
    <View style={localStyles.screenContainer}>
      <View style={[localStyles.glowCircle, { top: 60, left: 30, backgroundColor: '#3b82f6' }]} />
      <View style={[localStyles.glowCircle, { bottom: 80, right: 30, backgroundColor: '#8b5cf6' }]} />

      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={localStyles.keyboardView}
      >
        <View style={localStyles.topBox}> 
          <Image
            source={require("@/assets/images/logo.png")} 
            style={localStyles.logo} 
            resizeMode="contain" 
          />
        </View>

        <BlurView intensity={50} tint="light" style={localStyles.loginCard}>
          
          {/* Role Toggle Tabs */}
          <View style={localStyles.roleContainer}>
            <TouchableOpacity 
              style={[localStyles.roleTab, role === 'student' && localStyles.activeRoleTab]}
              onPress={() => { setRole('student'); setIsSignUp(false); }}
            >
              <Text style={[localStyles.roleText, role === 'student' && localStyles.activeRoleText]}>Student</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[localStyles.roleTab, role === 'staff' && localStyles.activeRoleTab]}
              onPress={() => { setRole('staff'); setIsSignUp(false); }}
            >
              <Text style={[localStyles.roleText, role === 'staff' && localStyles.activeRoleText]}>Staff</Text>
            </TouchableOpacity>
          </View>

          {/* Full Name Input (Register Only) */}
          {isSignUp && (
            <View style={localStyles.inputGroup}>
              <Text style={localStyles.label}>Full Name</Text>
              <TextInput
                onChangeText={(text) => setName(text)}
                value={name}
                placeholder="e.g. Tam Wai Kin"
                placeholderTextColor="#94A3B8"
                style={localStyles.input}
              />
            </View>
          )}
          
          {/* Identifier Input */}
          <View style={localStyles.inputGroup}>
            <Text style={localStyles.label}>{role === 'student' ? 'Student ID' : 'Staff ID'}</Text>
            <TextInput
              onChangeText={(text) => setIdentifier(text)}
              value={identifier}
              placeholder={role === 'student' ? "e.g. 2312345" : "e.g. ADMIN001"}
              placeholderTextColor="#94A3B8"
              autoCapitalize="none"
              style={localStyles.input}
            />
          </View>
          
          {/* Password Input */}
          <View style={localStyles.inputGroup}>
            <Text style={localStyles.label}>Password</Text>
            <View style={localStyles.passwordContainer}>
              <TextInput
                onChangeText={(text) => setPassword(text)}
                value={password}
                secureTextEntry={!showPassword}
                placeholder="Password"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                style={localStyles.passwordInput}
              />
              <TouchableOpacity 
                onPress={() => setShowPassword(!showPassword)}
                style={localStyles.eyeIconContainer}
              >
                <Ionicons 
                  name={showPassword ? "eye-off" : "eye"} 
                  size={22} 
                  color="#64748B" 
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* Action Button */}
          <TouchableOpacity
            style={[localStyles.button, loading && localStyles.buttonDisabled]}
            onPress={onSubmit}
            disabled={loading}
          >
            <Text style={localStyles.buttonText}>
              {loading ? 'Processing...' : (isSignUp ? 'Register Account' : 'Sign In')}
            </Text>
          </TouchableOpacity>

          {/* Toggle Register Mode */}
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

        </BlurView>
      </KeyboardAvoidingView>
    </View>
  )
}

const localStyles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: '#FFF',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  glowCircle: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    opacity: 0.35,
  },
  keyboardView: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    zIndex: 2,
  },
  topBox: {
    alignItems: 'center',
    marginBottom: 10,
  },
  logo: {
    width: 300,
    height: 100,
  },
  loginCard: {
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.9)',
    overflow: 'hidden',
    padding: 22,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
  },
  roleContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(226, 232, 240, 0.6)',
    borderRadius: 10,
    padding: 4,
    marginBottom: 16,
  },
  roleTab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  activeRoleTab: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  roleText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
  },
  activeRoleText: {
    color: '#1E293B',
    fontWeight: '700',
  },
  inputGroup: {
    marginBottom: 14,
    width: '100%',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },
  input: {
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#1E293B',
    width: '100%',
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    width: '100%',
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#1E293B',
  },
  eyeIconContainer: {
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  button: {
    backgroundColor: '#2563EB',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 10,
    width: '100%',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  switchModeContainer: {
    marginTop: 18,
    alignItems: 'center',
    width: '100%',
  },
  switchModeText: {
    color: '#2563EB',
    fontSize: 14,
    fontWeight: '500',
  },
})