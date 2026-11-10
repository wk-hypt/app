import { Ionicons } from '@expo/vector-icons'
import { BlurView } from 'expo-blur'
import { useState } from 'react'
import { Image, KeyboardAvoidingView, Platform, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { AuthController } from '../controllers/AuthController'
import { localStyles } from '../styles/AuthStyle'
import { AuthUser, UserRole } from '../models/user'

interface AuthProps {
  onLoginSuccess?: (user: AuthUser, role: UserRole) => void;
}

export default function Auth({ onLoginSuccess }: AuthProps) {
  const [identifier, setIdentifier] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [role, setRole] = useState<'student' | 'staff'>('student')
  const [isSignUp, setIsSignUp] = useState(false)

  async function onSubmit() {
    setLoading(true)

    if (isSignUp) {
      await AuthController.handleSignUp(identifier, email, password, () => {
        setIsSignUp(false)
        setEmail('')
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
      <View style={[localStyles.glowCircle, { top: 60, left: 30, backgroundColor: '#7EC8F5' }]} />
      <View style={[localStyles.glowCircle, { bottom: 80, right: 30, backgroundColor: '#C4B5FD' }]} />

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
          
          <View style={localStyles.roleContainer}>
            <TouchableOpacity 
              style={[localStyles.roleTab, role === 'student' && localStyles.activeRoleTab]}
              onPress={() => { setRole('student'); setIsSignUp(false); }}
            >
              <Text style={[localStyles.roleText, role === 'student' && localStyles.activeRoleText, role === 'student' && { color: '#1D74B8' }]}>Student</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[localStyles.roleTab, role === 'staff' && localStyles.activeRoleTab]}
              onPress={() => { setRole('staff'); setIsSignUp(false); }}
            >
              <Text style={[localStyles.roleText, role === 'staff' && localStyles.activeRoleText, role === 'staff' && { color: '#7C3AED' }]}>Staff</Text>
            </TouchableOpacity>
          </View>

          {isSignUp && (
            <View style={localStyles.inputGroup}>
              <Text style={localStyles.label}>Email</Text>
              <TextInput
                onChangeText={(text) => setEmail(text)}
                value={email}
                placeholder="e.g. name@student.tarc.edu.my"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                keyboardType="email-address"
                style={localStyles.input}
              />
            </View>
          )}
          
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

          <TouchableOpacity
            style={[localStyles.button, role === 'staff' && { backgroundColor: '#7C3AED', boxShadow: '0 6px 14px rgba(124, 58, 237, 0.28)' }, loading && localStyles.buttonDisabled]}
            onPress={onSubmit}
            disabled={loading}
          >
            <Text style={localStyles.buttonText}>
              {loading ? 'Processing...' : (isSignUp ? 'Register Account' : 'Sign In')}
            </Text>
          </TouchableOpacity>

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