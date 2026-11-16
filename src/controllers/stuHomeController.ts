import { remindExpiringPasses, settleExpiredPasses } from './passController';
import { ParkingPasses } from '../models/parking_passes';
import { Student } from '../models/user';
import { Vehicles } from '../models/vehicles';
import { api } from '../services/api';

export interface HomeNotice {
  id: string;
  title: string;
  body: string;
}

export interface HomeDashboardData {
  student: Student | null;
  activePass: ParkingPasses | null;
  cars: Vehicles[];
  announcements: HomeNotice[];
}

function pickCurrentPass(userPasses: ParkingPasses[]): ParkingPasses | null {
  const now = Date.now();
  return userPasses.find((pass) => pass.status === 'Approved & Active' && new Date(pass.valid_until).getTime() >= now)
    ?? userPasses.find((pass) => pass.status === 'Pending')
    ?? null;
}

export const homeController = {
  async getDashboardData(studentId: string): Promise<HomeDashboardData> {
    const [studentData, loadedPasses, userCars, broadcasts, notices] = await Promise.all([
      api.students.checkExists(studentId),
      api.parking_passes.getByUser(studentId),
      api.vehicles.getByUserId(studentId),
      api.broadcastAlerts.getAll(),
      api.notifications.getByStudent(studentId).catch(() => []),
    ]);
    const userPasses = await settleExpiredPasses(loadedPasses);
    await remindExpiringPasses(studentId, userPasses);

    const announcements: HomeNotice[] = [
      ...broadcasts.map((alert) => ({ id: alert.id, title: alert.title, body: alert.message })),
      ...notices.map((notice) => ({ id: notice.id, title: notice.title, body: notice.body })),
    ];

    return {
      student: studentData,
      activePass: pickCurrentPass(userPasses || []),
      cars: userCars || [],
      announcements,
    };
  },
};
