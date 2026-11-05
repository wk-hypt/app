import { StyleSheet } from "react-native";

export const localStyles = StyleSheet.create({
    screenContainer: { 
        flex: 1, 
        backgroundColor: '#FFF', 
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
        justifyContent: 'center', 
        padding: 20, 
        zIndex: 2 },
    topBox: { 
        alignItems: 'center', 
        marginBottom: 10 
    },
    logo: { 
        width: 300, 
        height: 100 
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
    button: { backgroundColor: '#2563EB', borderRadius: 10, paddingVertical: 14, alignItems: 'center', marginTop: 10, width: '100%', shadowColor: '#2563EB', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
    buttonDisabled: { opacity: 0.7 },
    buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
    switchModeContainer: { marginTop: 18, alignItems: 'center', width: '100%' },
    switchModeText: { color: '#2563EB', fontSize: 14, fontWeight: '500' },
  })