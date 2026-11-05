import { supabase } from '../../lib/supabase';
import { parkingController } from './parkingController';
import { api } from '../services/api';
import { Pass, PassType } from '../types/parking_passes';

function durationForType(passType: string) {
  if (passType.startsWith('Semester')) return 120;
  if (passType.startsWith('Yearly')) return 365;
  return 30;
}

function toPassType(passType: string): PassType {
  if (passType.startsWith('Yearly')) return 'Yearly';
  if (passType.startsWith('Semester')) return 'Semester';
  return 'Monthly';
}

export const passController = {
  async getStudentPasses(studentId: string) {
    const [passes, cars] = await Promise.all([
      api.passes.getByUser(studentId),
      api.cars.getByUserId(studentId),
    ]);
    const activePass = passes.find((pass) => pass.status === 'Approved & Active') ?? passes[0] ?? null;
    return { passes, cars, activePass };
  },

  async applyPass(studentId: string, plateNumber: string, passType: string): Promise<Pass[]> {
    const car = await api.cars.getByPlate(plateNumber);
    if (!car) throw new Error('Register this vehicle first.');
    const balance = await parkingController.walletBalance(studentId);
    if (balance < parkingController.fees.pass) {
      throw new Error(`Not enough wallet balance. A pass costs RM ${parkingController.fees.pass.toFixed(2)}.`);
    }
    const now = new Date();
    const until = new Date(now);
    until.setDate(until.getDate() + durationForType(passType));
    const created = await api.passes.create({
      student_id: studentId,
      vehicle_id: car.id,
      pass_type: toPassType(passType),
      status: 'Approved & Active',
      valid_from: now.toISOString(),
      valid_until: until.toISOString(),
    });
    try {
      await parkingController.payForPass(studentId);
    } catch (error) {
      if (created[0]) await api.passes.remove(created[0].id);
      throw error;
    }
    return created;
  },

  async uploadRoadTax(studentId: string, localUri: string, mimeType?: string) {
    const ext = localUri.split('.').pop()?.toLowerCase() || 'jpg';
    const path = `road-tax/${studentId}/${Date.now()}.${ext}`;
    const arrayBuffer = await fetch(localUri).then((res) => res.arrayBuffer());
    const { error } = await supabase.storage.from('avatars').upload(path, arrayBuffer, {
      contentType: mimeType ?? 'image/jpeg',
      upsert: true,
    });
    if (error) throw error;
    const { data } = supabase.storage.from('avatars').getPublicUrl(path);
    return data.publicUrl || path;
  },

  async registerVehicle(studentId: string, plateNumber: string, carModel: string, color: string, roadTaxUrl?: string) {
    return api.cars.register({
      student_id: studentId,
      plate_number: plateNumber.trim().toUpperCase(),
      car_model: carModel.trim(),
      color: color.trim(),
      road_tax_url: roadTaxUrl,
    });
  },

  async updateVehicle(carId: string, plateNumber: string, carModel: string, color: string, roadTaxUrl?: string) {
    return api.cars.update(carId, {
      plate_number: plateNumber.trim().toUpperCase(),
      car_model: carModel.trim(),
      color: color.trim(),
      ...(roadTaxUrl ? { road_tax_url: roadTaxUrl } : {}),
    });
  },

  async deleteVehicle(carId: string) {
    return api.cars.delete(carId);
  },

  async cancelPass(passId: string) {
    return api.passes.remove(passId);
  },

  remainingTime(endDate: string) {
    const end = new Date(`${endDate}T23:59:59`);
    const diff = end.getTime() - Date.now();
    if (diff <= 0) {
      return 'Expired';
    }
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    return `${days}d ${hours}h remaining`;
  },
};
