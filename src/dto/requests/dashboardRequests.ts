import { PenaltyStatus } from '../../models/penalties';

export interface dashboardPenaltyRequests {
  status: PenaltyStatus;
}

export interface dashboardNoticeRequests {
  title?: string;
  body?: string;
  is_read?: boolean;
}

export interface dashboardBroadcastRequests {
  title?: string;
  message?: string;
}
