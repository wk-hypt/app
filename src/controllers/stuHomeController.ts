import { api } from '../services/api';
import { Notification } from '../types/notifications';
import { Pass } from '../types/parking_passes';
import { Student } from '../types/user';
import { Car } from '../types/vehicles';

export interface HomeDashboardData {
  student: Student | null;
  activePass: Pass | null;
  cars: Car[];
  announcements: Notification[];
}

function pickCurrentPass(userPasses: Pass[]): Pass | null {
  if (!userPasses.length) {
    return null;
  }

  return userPasses.find((pass) => pass.status === 'Active') ?? userPasses[0];
}

export const homeController = {
  async getDashboardData(studentId: string): Promise<HomeDashboardData> {
    const [studentData, userPasses, userCars, activeNotices] = await Promise.all([
      api.students.checkExists(studentId),
      api.passes.getByUser(studentId),
      api.cars.getByUserId(studentId),
      api.notifications.getAllActive(),
    ]);

    return {
      student: studentData,
      activePass: pickCurrentPass(userPasses || []),
      cars: userCars || [],
      announcements: activeNotices || [],
    };
  },
};
