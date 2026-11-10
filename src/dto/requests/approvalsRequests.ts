import { PassStatus } from '../../models/parking_passes';

export interface approvalsRequests {
  status?: PassStatus;
  valid_from?: string;
  valid_until?: string;
}
