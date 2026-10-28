import { useEffect, useState } from 'react'
import { Text, TextInput, TouchableOpacity, View } from 'react-native'
import { supabase } from '../../../lib/supabase'
import { AccountController } from '../../controllers/AccountController'
import { appStyles } from '../../styles/style'

export default function Account({ userId, email }: { userId: string; email?: string }) {
  const [loading, setLoading] = useState(true)
  const [identifierId, setIdentifierId] = useState('')
  const [userRole, setUserRole] = useState<'student' | 'staff'>('student')
  const [password, setPassword] = useState('')
  const styles = appStyles

  useEffect(() => {
    async function loadProfile() {
      if (!userId) return
      setLoading(true)
      
      // Call the controller
      const data = await AccountController.fetchUserData(userId, password)
      if (data) {
        setIdentifierId(data.identifierId)
        setUserRole(data.userRole)
      }
      
      setLoading(false)
    }
    loadProfile()
  }, [userId, password])

  return (
    <View style={styles.container}>
      <View style={[styles.verticallySpaced, styles.mt20]}>
        <Text style={styles.label}>Email</Text>
        <TextInput
          value={email ?? ''}
          editable={false}
          style={[styles.input, styles.inputDisabled]}
        />
      </View>

      <View style={styles.verticallySpaced}>
        <Text style={styles.label}>Role</Text>
        <TextInput
          value={userRole.toUpperCase()}
          editable={false}
          style={[styles.input, styles.inputDisabled]}
        />
      </View>

      <View style={styles.verticallySpaced}>
        <Text style={styles.label}>{userRole === 'student' ? 'Student ID' : 'Staff ID'}</Text>
        <TextInput
          value={identifierId}
          editable={false}
          style={[styles.input, styles.inputDisabled]}
        />
      </View>

      <View style={styles.verticallySpaced}>
        <TouchableOpacity style={styles.button} onPress={() => supabase.auth.signOut()}>
          <Text style={styles.buttonText}>Sign Out</Text>
        </TouchableOpacity>
      </View>
    </View>
  )
}