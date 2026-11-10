import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: '#F4F9FD',
    },
    container: {
      flex: 1,
      backgroundColor: '#F4F9FD',
    },
    contentContainer: {
      paddingHorizontal: 20,
      paddingTop: 12,
      paddingBottom: 120,
    },
    loaderContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: '#F4F9FD',
    },
    loaderText: {
      marginTop: 12,
      fontSize: 14,
      color: '#666',
      fontWeight: '500',
    },
  
    /* Header */
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 20,
    },
    headerLeft: {
      flex: 1,
    },
    welcomeSubtitle: {
      fontSize: 13,
      color: '#888',
      fontWeight: '500',
    },
    welcomeTitle: {
      fontSize: 22,
      fontWeight: '700',
      color: '#1A1A1A',
      marginTop: 2,
    },
    programText: {
      fontSize: 12,
      color: '#2E8AD4',
      fontWeight: '600',
      marginTop: 4,
    },
    profileBadge: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: '#2E8AD4',
      justifyContent: 'center',
      alignItems: 'center',
      marginLeft: 12,
      shadowColor: '#2E8AD4',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 6,
      elevation: 4,
    },
    profileBadgeText: {
      color: '#FFFFFF',
      fontWeight: '700',
      fontSize: 12,
    },
  
    /* Announcement Card */
    bannerCard: {
      backgroundColor: '#FFFFFF',
      borderRadius: 16,
      overflow: 'hidden',
      marginBottom: 24,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
      elevation: 2,
    },
    bannerImage: {
      width: '100%',
      height: 130,
    },
    bannerPlaceholder: {
      width: '100%',
      height: 100,
      backgroundColor: '#E7F4FC',
      justifyContent: 'center',
      alignItems: 'center',
    },
    bannerPlaceholderIcon: {
      fontSize: 32,
    },
    bannerContent: {
      padding: 16,
    },
    tagBadge: {
      alignSelf: 'flex-start',
      backgroundColor: '#E7F4FC',
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
      marginBottom: 8,
    },
    tagBadgeText: {
      fontSize: 10,
      fontWeight: '700',
      color: '#2E8AD4',
      letterSpacing: 0.5,
    },
    bannerTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: '#222',
      marginBottom: 4,
    },
    bannerMessage: {
      fontSize: 13,
      color: '#666',
      lineHeight: 18,
    },
  
    /* Section Header */
    sectionHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    sectionTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: '#222',
    },
    linkText: {
      fontSize: 13,
      color: '#2E8AD4',
      fontWeight: '600',
    },
  
    /* Pass Card */
    passCard: {
      backgroundColor: '#FFFFFF',
      borderRadius: 16,
      padding: 16,
      marginBottom: 24,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 6,
      elevation: 2,
      borderLeftWidth: 5,
    },
    passActiveBorder: {
      borderLeftColor: '#2E7D32',
    },
    passPendingBorder: {
      borderLeftColor: '#E65100',
    },
    passHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
    },
    passType: {
      fontSize: 17,
      fontWeight: '700',
      color: '#1A1A1A',
    },
    passPlate: {
      fontSize: 13,
      color: '#666',
      marginTop: 4,
    },
    boldText: {
      fontWeight: '700',
      color: '#222',
    },
    statusBadge: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 8,
    },
    statusText: {
      fontSize: 12,
      fontWeight: '700',
    },
    passDivider: {
      height: 1,
      backgroundColor: '#F0F0F0',
      marginVertical: 12,
    },
    passFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    passDateLabel: {
      fontSize: 12,
      color: '#888',
    },
    passDateValue: {
      fontSize: 12,
      fontWeight: '600',
      color: '#444',
    },
  
    /* Vehicle Card */
    carCard: {
      backgroundColor: '#FFFFFF',
      borderRadius: 14,
      padding: 14,
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 10,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 4,
      elevation: 1,
    },
    carIconContainer: {
      width: 42,
      height: 42,
      borderRadius: 12,
      backgroundColor: '#E7F4FC',
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 12,
    },
    carIcon: {
      fontSize: 20,
    },
    carInfo: {
      flex: 1,
    },
    carPlate: {
      fontSize: 15,
      fontWeight: '700',
      color: '#222',
    },
    carModel: {
      fontSize: 12,
      color: '#777',
      marginTop: 2,
    },
    carBadge: {
      backgroundColor: '#E8F5E9',
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
    },
    carBadgeText: {
      fontSize: 11,
      fontWeight: '600',
      color: '#2E7D32',
    },
  
    /* Empty State Card */
    emptyCard: {
      backgroundColor: '#FFFFFF',
      borderRadius: 16,
      padding: 24,
      alignItems: 'center',
      marginBottom: 24,
      borderWidth: 1,
      borderColor: '#EFEFEF',
      borderStyle: 'dashed',
    },
    emptyIcon: {
      fontSize: 32,
      marginBottom: 8,
    },
    emptyTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: '#333',
      marginBottom: 4,
    },
    emptySubtitle: {
      fontSize: 12,
      color: '#888',
      textAlign: 'center',
      lineHeight: 16,
      marginBottom: 14,
    },
    actionButton: {
      backgroundColor: '#2E8AD4',
      paddingHorizontal: 18,
      paddingVertical: 9,
      borderRadius: 8,
    },
    actionButtonText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '600',
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(15, 23, 42, 0.45)',
      justifyContent: 'flex-end',
    },
    modalCard: {
      backgroundColor: '#FFFFFF',
      padding: 24,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      gap: 12,
      alignItems: 'center',
    },
    modalInput: {
      width: '100%',
      borderWidth: 1,
      borderColor: '#E2E8F0',
      borderRadius: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 15,
      color: '#1E293B',
    },
  });