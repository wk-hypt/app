import { semesterPassFee } from '../constants/parkingFees';
import { supabase } from '../../lib/supabase';
import { api } from '../services/api';
import { ParkingPasses, PassType } from '../models/parking_passes';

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
      api.parking_passes.getByUser(studentId),
      api.vehicles.getByUserId(studentId),
    ]);
    const activePass = passes.find((pass) => pass.status === 'Approved & Active')
      ?? passes.find((pass) => pass.status === 'Pending')
      ?? null;
    return { passes, cars, activePass };
  },

  async applyPass(studentId: string, plateNumber: string, passType: string, semester?: { from: string; until: string }): Promise<ParkingPasses[]> {
    const car = await api.vehicles.getByPlate(plateNumber);
    if (!car || car.student_id !== studentId) throw new Error('Register this vehicle first.');
    const type = toPassType(passType);
    const now = new Date();
    let validFrom = now.toISOString();
    let validUntil = new Date(now);
    if (type === 'Semester') {
      if (!semester?.from || !semester.until) throw new Error('Enter the semester start and end dates.');
      semesterPassFee(semester.from, semester.until);
      validFrom = new Date(`${semester.from}T00:00:00`).toISOString();
      validUntil = new Date(`${semester.until}T00:00:00`);
    } else {
      validUntil.setDate(validUntil.getDate() + durationForType(type));
    }
    return api.parking_passes.create({
      student_id: studentId,
      vehicle_id: car.id,
      pass_type: type,
      status: 'Pending',
      valid_from: validFrom,
      valid_until: validUntil.toISOString(),
    });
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
    return api.vehicles.register({
      student_id: studentId,
      plate_number: plateNumber.trim().toUpperCase(),
      car_model: carModel.trim(),
      color: color.trim(),
      road_tax_url: roadTaxUrl,
    });
  },

  async updateVehicle(carId: string, plateNumber: string, carModel: string, color: string, roadTaxUrl?: string) {
    return api.vehicles.update(carId, {
      plate_number: plateNumber.trim().toUpperCase(),
      car_model: carModel.trim(),
      color: color.trim(),
      ...(roadTaxUrl ? { road_tax_url: roadTaxUrl } : {}),
    });
  },

  async deleteVehicle(carId: string) {
    return api.vehicles.delete(carId);
  },

  async cancelPass(passId: string) {
    return api.parking_passes.remove(passId);
  },

  remainingTime(endDate: string) {
    const end = endDate.includes('T') ? new Date(endDate) : new Date(`${endDate}T23:59:59`);
    const diff = end.getTime() - Date.now();
    if (diff <= 0) {
      return 'Expired';
    }
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    return `${days}d ${hours}h remaining`;
  },
};
