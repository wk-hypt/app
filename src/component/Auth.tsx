import { Ionicons } from '@expo/vector-icons'
import { BlurView } from 'expo-blur'
import { useState } from 'react'
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { AuthController } from '../controllers/AuthController'
import { AuthUser, UserRole } from '../models/user'
import { clip, fieldMax } from '../rules/fields'

interface AuthProps {
  onLoginSuccess?: (user: AuthUser, role: UserRole) => void | Promise<void>;
}

export default function Auth({ onLoginSuccess }: AuthProps) {
  const [identifier, setIdentifier] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [role, setRole] = useState<'student' | 'staff'>('student')
  const [isSignUp, setIsSignUp] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [resetEmail, setResetEmail] = useState('')
  const [resetCode, setResetCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [codeSent, setCodeSent] = useState(false)

  const idKind = role === 'staff' ? 'staffId' : 'studentId'
  const idLabel = role === 'staff' ? 'Staff ID' : 'Student ID'
  const idPlaceholder = role === 'staff' ? 'Staff ID' : 'Student ID'

  function selectRole(next: 'student' | 'staff') {
    setRole(next)
    setIsSignUp(false)
    setResetting(false)
    setCodeSent(false)
    setIdentifier('')
  }

  async function onSubmit() {
    setLoading(true)

    if (isSignUp) {
      await AuthController.handleSignUp(identifier, email, password, () => {
        setIsSignUp(false)
        setEmail('')
        setPassword('')
      })
    } else {
      await AuthController.handleLogin(identifier, password, role, async (user, signedInRole) => {
        if (onLoginSuccess) {
          await onLoginSuccess(user, signedInRole)
        }
      })
    }

    setLoading(false)
  }

  return (
    <View style={styles.screenContainer}>
      <View style={[styles.glowCircle, { top: 60, left: 30, backgroundColor: '#7EC8F5' }]} />
      <View style={[styles.glowCircle, { bottom: 80, right: 30, backgroundColor: '#C4B5FD' }]} />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} bounces={false}>
        <View style={styles.topBox}>
          <Image
            source={
              role === 'staff'
                ? require("@/assets/images/logo(horizontal)_staff.png")
                : require("@/assets/images/logo(horizontal).png")
            }
            style={styles.logo}
            resizeMode="contain"
          />
        </View>

        <BlurView intensity={50} tint="light" style={styles.loginCard}>
          
          <View style={styles.roleContainer}>
            <Pressable 
              style={({ pressed }) => [[styles.roleTab, role === 'student' && styles.activeRoleTab], pressed ? { opacity: 0.7 } : null]}
              onPress={() => selectRole('student')}
            >
              <Text style={[styles.roleText, role === 'student' && styles.activeRoleText, role === 'student' && { color: '#1D74B8' }]}>Student</Text>
            </Pressable>

            <Pressable 
              style={({ pressed }) => [[styles.roleTab, role === 'staff' && styles.activeRoleTab], pressed ? { opacity: 0.7 } : null]}
              onPress={() => selectRole('staff')}
            >
              <Text style={[styles.roleText, role === 'staff' && styles.activeRoleText, role === 'staff' && { color: '#7C3AED' }]}>Staff</Text>
            </Pressable>
          </View>

          {!resetting && isSignUp && (
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                onChangeText={(text) => setEmail(clip('email', text))}
                value={email}
                maxLength={fieldMax('email')}
                placeholder="e.g. name@student.tarc.edu.my"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                keyboardType="email-address"
                style={styles.input}
              />
            </View>
          )}

          {!resetting && (
            <>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>{idLabel}</Text>
                <TextInput
                  key={`${role}-${isSignUp ? 'up' : 'in'}`}
                  onChangeText={(text) => setIdentifier(clip(idKind, text))}
                  value={identifier}
                  maxLength={fieldMax(idKind)}
                  placeholder={idPlaceholder}
                  keyboardType={role === 'staff' ? 'default' : 'number-pad'}
                  placeholderTextColor="#94A3B8"
                  autoCapitalize={role === 'staff' ? 'characters' : 'none'}
                  style={styles.input}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Password</Text>
                <View style={styles.passwordContainer}>
                  <TextInput
                    onChangeText={(text) => setPassword(clip('password', text))}
                    value={password}
                    maxLength={fieldMax('password')}
                    secureTextEntry={!showPassword}
                    placeholder="Password"
                    placeholderTextColor="#94A3B8"
                    autoCapitalize="none"
                    style={styles.passwordInput}
                  />
                  <Pressable
                    onPress={() => setShowPassword(!showPassword)}
                    style={({ pressed }) => [styles.eyeIconContainer, pressed ? { opacity: 0.7 } : null]}
                  >
                    <Ionicons
                      name={showPassword ? "eye-off" : "eye"}
                      size={22}
                      color="#64748B"
                    />
                  </Pressable>
                </View>
                {role === 'student' && !isSignUp ? (
                  <Pressable
                    style={({ pressed }) => [styles.forgotWrap, pressed ? { opacity: 0.7 } : null]}
                    onPress={() => {
                      setIdentifier('')
                      setPassword('')
                      setCodeSent(false)
                      setResetCode('')
                      setNewPassword('')
                      setShowNewPassword(false)
                      setResetting(true)
                    }}
                  >
                    <Text style={styles.forgotText}>Forgot password?</Text>
                  </Pressable>
                ) : null}
              </View>

              <Pressable
                style={({ pressed }) => [[styles.button, role === 'staff' && { backgroundColor: '#7C3AED', boxShadow: '0 6px 14px rgba(124, 58, 237, 0.28)' }, loading && styles.buttonDisabled], pressed ? { opacity: 0.7 } : null]}
                onPress={onSubmit}
                disabled={loading}
              >
                <Text style={styles.buttonText}>
                  {loading ? 'Processing...' : isSignUp ? 'Register Account' : 'Sign in'}
                </Text>
              </Pressable>
            </>
          )}

          {role === 'student' && !resetting && (
            <Pressable 
              onPress={() => setIsSignUp(!isSignUp)} 
              style={({ pressed }) => [styles.switchModeContainer, pressed ? { opacity: 0.7 } : null]}
            >
              <Text style={styles.switchModeText}>
                {isSignUp ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
              </Text>
            </Pressable>
          )}

          {resetting && role === 'student' && (
            <>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Email</Text>
                <TextInput value={resetEmail} onChangeText={(text) => setResetEmail(clip('email', text))} maxLength={fieldMax('email')} placeholder="Account email" placeholderTextColor="#94A3B8" autoCapitalize="none" keyboardType="email-address" style={styles.input} />
              </View>
              {codeSent ? (
                <>
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>OTP code</Text>
                    <TextInput value={resetCode} onChangeText={(text) => setResetCode(clip('otp', text))} maxLength={fieldMax('otp')} placeholder="Code from your email" placeholderTextColor="#94A3B8" keyboardType="number-pad" style={styles.input} />
                  </View>
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>New password</Text>
                    <View style={styles.passwordContainer}>
                      <TextInput
                        value={newPassword}
                        onChangeText={(text) => setNewPassword(clip('password', text))}
                        maxLength={fieldMax('password')}
                        placeholder="New password"
                        placeholderTextColor="#94A3B8"
                        secureTextEntry={!showNewPassword}
                        autoCapitalize="none"
                        style={styles.passwordInput}
                      />
                      <Pressable
                        onPress={() => setShowNewPassword((shown) => !shown)}
                        accessibilityLabel={showNewPassword ? 'Hide password' : 'Show password'}
                        style={({ pressed }) => [styles.eyeIconContainer, pressed ? { opacity: 0.7 } : null]}
                      >
                        <Ionicons name={showNewPassword ? 'eye-off' : 'eye'} size={22} color="#64748B" />
                      </Pressable>
                    </View>
                  </View>
                </>
              ) : null}
              <Pressable
                style={({ pressed }) => [styles.button, pressed ? { opacity: 0.7 } : null]}
                onPress={async () => {
                  if (!codeSent) {
                    const sent = await AuthController.requestPasswordReset(resetEmail)
                    if (sent) setCodeSent(true)
                    return
                  }
                  const done = await AuthController.confirmPasswordReset(resetEmail, resetCode, newPassword)
                  if (done) {
                    setResetting(false)
                    setCodeSent(false)
                    setResetCode('')
                    setNewPassword('')
                    setShowNewPassword(false)
                  }
                }}
              >
                <Text style={styles.buttonText}>{codeSent ? 'Reset password' : 'Send code'}</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setResetting(false)
                  setCodeSent(false)
                  setResetCode('')
                  setNewPassword('')
                  setShowNewPassword(false)
                }}
                style={({ pressed }) => [styles.switchModeContainer, pressed ? { opacity: 0.7 } : null]}
              >
                <Text style={styles.forgotText}>Back to sign in</Text>
              </Pressable>
            </>
          )}

        </BlurView>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  )
}

const styles = StyleSheet.create({
    screenContainer: { 
        flex: 1, 
        backgroundColor: '#F4F9FD', 
        justifyContent: 'center', 
        position: 'relative', 
        overflow: 'hidden' 
    },
    glowCircle: { 
        position: 'absolute', 
        width: 200, 
        height: 200, 
        borderRadius: 100, 
        opacity: 0.35 
    },
    keyboardView: {
        flex: 1,
        zIndex: 2 },
    scroll: {
        flexGrow: 1,
        justifyContent: 'center',
        padding: 20,
        alignItems: 'center',
    },
    topBox: { 
        alignItems: 'center', 
        marginBottom: 10 
    },
    logo: { 
        width: 300, 
        height: 100,
    },
    loginCard: {
      width: '100%',
      maxWidth: 480,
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
        marginBottom: 16 
    },
    roleTab: { 
        flex: 1, 
        paddingVertical: 10, 
        alignItems: 'center', 
        borderRadius: 8 
    },
    activeRoleTab: { 
        backgroundColor: '#ffffff', 
        shadowColor: '#000', 
        shadowOffset: { width: 0, height: 2 }, 
        shadowOpacity: 0.1, 
        shadowRadius: 4, 
        elevation: 2 
    },
    roleText: { 
        fontSize: 14, 
        color: '#64748B', 
        fontWeight: '600' },
    activeRoleText: { 
        color: '#1E293B', 
        fontWeight: '700' },
    inputGroup: { 
        marginBottom: 14, 
        width: '100%' },
    label: { 
        fontSize: 14, 
        fontWeight: '600', 
        color: '#334155', 
        marginBottom: 6 },
    input: { 
        backgroundColor: 'rgba(255, 255, 255, 0.85)',
        borderWidth: 1, 
        borderColor: '#CBD5E1', 
        borderRadius: 10, 
        paddingHorizontal: 14, 
        paddingVertical: 12, 
        fontSize: 16, 
        color: '#1E293B', 
        width: '100%' },
    passwordContainer: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, backgroundColor: 'rgba(255, 255, 255, 0.85)', width: '100%' },
    passwordInput: { flex: 1, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: '#1E293B' },
    eyeIconContainer: { paddingHorizontal: 12, justifyContent: 'center', alignItems: 'center' },
    button: { backgroundColor: '#2E8AD4', borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginTop: 10, width: '100%', boxShadow: '0 6px 14px rgba(46, 138, 212, 0.28)' },
    buttonDisabled: { opacity: 0.7 },
    buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
    switchModeContainer: { marginTop: 18, alignItems: 'center', width: '100%' },
    switchModeText: { color: '#2E8AD4', fontSize: 14, fontWeight: '600' },
    forgotWrap: { alignSelf: 'flex-end', marginTop: 6, paddingRight: 4 },
    forgotText: { color: '#2E8AD4', fontSize: 11, fontWeight: '600' },
  })