import { PenaltyStatus } from '../../models/penalties';

export interface dashboardPenaltyRequests {
  status?: PenaltyStatus;
  plate_number?: string;
  reason?: string;
}

export interface dashboardBroadcastRequests {
  title?: string;
  message?: string;
}
